/**
 * Cloudflare Worker: Private Backblaze B2 / S3 Edge Accelerator for Gallery.
 *
 * - Verifies short-lived HMAC-SHA256 signed URLs issued by the Next.js server
 *   (super_admin only) using constant-time Web Crypto verification.
 * - Normalizes edge cache keys (stripping ?exp=&sig=) so repeated authenticated
 *   visits hit Cloudflare's Edge Cache in APAC/global PoPs (~30-60ms).
 * - Signs origin GET/HEAD requests to private Backblaze B2 via AWS SigV4
 *   (Bandwidth Alliance: $0 B2 egress) and streams Range requests for video scrubbing.
 *
 * Required Worker Secrets / Env Vars:
 *   - SIGNING_SECRET      : Shared HMAC secret matching GALLERY_CDN_SIGNING_SECRET
 *   - B2_ENDPOINT         : e.g. https://s3.us-east-005.backblazeb2.com
 *   - B2_REGION           : e.g. us-east-005
 *   - B2_BUCKET_NAME      : e.g. pri-gallery
 *   - B2_ACCESS_KEY_ID    : Backblaze B2 Read keyID
 *   - B2_SECRET_ACCESS_KEY: Backblaze B2 applicationKey
 */

const EMPTY_PAYLOAD_HASH =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const textEncoder = new TextEncoder();

function toHex(buffer) {
  const bytes = new Uint8Array(buffer);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

function fromHex(hex) {
  if (typeof hex !== "string" || hex.length === 0 || hex.length % 2 !== 0) {
    return null;
  }
  if (!/^[0-9a-f]+$/i.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function encodeRfc3986(segment) {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function normalizeEndpoint(raw) {
  const trimmed = String(raw ?? "")
    .trim()
    .replace(/\/+$/, "");
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function inferRegion(endpoint, explicitRegion) {
  const cleaned = String(explicitRegion ?? "").trim();
  if (cleaned) return cleaned;
  const match = endpoint.match(
    /^https?:\/\/s3\.([a-z0-9-]+)\.backblazeb2\.com/i,
  );
  return match?.[1] ?? "auto";
}

function decodeObjectKey(pathname) {
  const stripped = pathname.replace(/^\/+/, "");
  if (!stripped) return null;
  const parts = stripped.split("/");
  const decodedParts = [];
  for (const part of parts) {
    if (!part) return null;
    let decoded;
    try {
      decoded = decodeURIComponent(part);
    } catch {
      return null;
    }
    if (!decoded || decoded === "." || decoded === ".." || decoded.includes("\\")) {
      return null;
    }
    decodedParts.push(decoded);
  }
  return decodedParts.join("/");
}

async function importHmacKey(secretBytes, usages) {
  return crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages,
  );
}

async function hmacSha256(keyBytes, message) {
  const key = await importHmacKey(keyBytes, ["sign"]);
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", key, textEncoder.encode(message)),
  );
}

async function sha256Hex(message) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    textEncoder.encode(message),
  );
  return toHex(digest);
}

export async function verifySignedToken({
  objectKey,
  expParam,
  sigParam,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  if (!secret || !objectKey || !expParam || !sigParam) return false;
  if (!/^\d+$/.test(expParam)) return false;

  const exp = Number.parseInt(expParam, 10);
  if (!Number.isFinite(exp) || exp < nowSeconds) return false;

  const sigBytes = fromHex(sigParam);
  if (!sigBytes || sigBytes.byteLength !== 32) return false;

  const key = await importHmacKey(textEncoder.encode(secret), ["verify"]);
  return crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    textEncoder.encode(`${objectKey}:${exp}`),
  );
}

export async function buildSignedS3Request({
  method,
  objectKey,
  endpoint,
  region,
  bucketName,
  accessKeyId,
  secretAccessKey,
  rangeHeader,
  ifRangeHeader,
  now = new Date(),
}) {
  const endpointUrl = new URL(normalizeEndpoint(endpoint));
  const encodedKey = objectKey
    .split("/")
    .map(encodeRfc3986)
    .join("/");
  const canonicalUri = `/${encodeRfc3986(bucketName)}/${encodedKey}`;
  const targetUrl = `${endpointUrl.origin}${canonicalUri}`;

  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const amzDate = iso.slice(0, 15) + "Z";
  const dateStamp = iso.slice(0, 8);

  const host = endpointUrl.host;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${EMPTY_PAYLOAD_HASH}\n` +
    `x-amz-date:${amzDate}\n`;

  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    EMPTY_PAYLOAD_HASH,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = await hmacSha256(
    textEncoder.encode(`AWS4${secretAccessKey}`),
    dateStamp,
  );
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, "s3");
  const kSigning = await hmacSha256(kService, "aws4_request");
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers = new Headers({
    "x-amz-content-sha256": EMPTY_PAYLOAD_HASH,
    "x-amz-date": amzDate,
    Authorization: authorization,
  });

  if (rangeHeader) headers.set("Range", rangeHeader);
  if (ifRangeHeader) headers.set("If-Range", ifRangeHeader);

  return new Request(targetUrl, { method, headers });
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, If-Range",
    "Access-Control-Expose-Headers":
      "Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag",
  };
}

function errorResponse(status, message) {
  return new Response(message, {
    status,
    headers: {
      ...corsHeaders(),
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

function buildClientHeaders(originHeaders, cacheStatus) {
  const headers = new Headers(corsHeaders());
  const passthrough = [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "last-modified",
  ];
  for (const name of passthrough) {
    const value = originHeaders.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Cache-Control", "private, max-age=900");
  headers.set("X-Gallery-Cache", cacheStatus);
  return headers;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return errorResponse(405, "Method Not Allowed");
    }

    const url = new URL(request.url);
    const objectKey = decodeObjectKey(url.pathname);
    if (!objectKey) {
      return errorResponse(400, "Invalid path");
    }

    const valid = await verifySignedToken({
      objectKey,
      expParam: url.searchParams.get("exp"),
      sigParam: url.searchParams.get("sig"),
      secret: env.SIGNING_SECRET,
    });
    if (!valid) {
      return errorResponse(403, "Forbidden");
    }

    const endpoint = normalizeEndpoint(env.B2_ENDPOINT);
    const region = inferRegion(endpoint, env.B2_REGION);
    if (
      !endpoint ||
      !env.B2_BUCKET_NAME ||
      !env.B2_ACCESS_KEY_ID ||
      !env.B2_SECRET_ACCESS_KEY
    ) {
      return errorResponse(503, "Origin not configured");
    }

    const rangeHeader = request.headers.get("Range");
    const ifRangeHeader = request.headers.get("If-Range");
    const cacheApi =
      typeof caches !== "undefined" && caches?.default ? caches.default : null;

    // Normalize edge cache key by stripping ?exp=&sig= so every valid signed
    // request for the same immutable object hits Cloudflare's Edge Cache.
    const encodedKey = objectKey.split("/").map(encodeRfc3986).join("/");
    const cacheKey = new Request(
      `https://gallery-edge-cache.internal/${encodedKey}`,
      { method: "GET" },
    );

    const canUseEdgeCache =
      Boolean(cacheApi) && request.method === "GET" && !rangeHeader;

    if (canUseEdgeCache) {
      const cached = await cacheApi.match(cacheKey);
      if (cached) {
        return new Response(cached.body, {
          status: cached.status,
          headers: buildClientHeaders(cached.headers, "HIT"),
        });
      }
    }

    const signedOriginReq = await buildSignedS3Request({
      method: request.method,
      objectKey,
      endpoint,
      region,
      bucketName: env.B2_BUCKET_NAME,
      accessKeyId: env.B2_ACCESS_KEY_ID,
      secretAccessKey: env.B2_SECRET_ACCESS_KEY,
      rangeHeader,
      ifRangeHeader,
    });

    const originRes = await fetch(signedOriginReq);
    if (!originRes.ok && originRes.status !== 206) {
      return errorResponse(originRes.status, "Origin error");
    }

    if (canUseEdgeCache && originRes.status === 200) {
      const cacheHeaders = new Headers(originRes.headers);
      cacheHeaders.set("Cache-Control", "public, max-age=31536000, immutable");
      const toCache = new Response(originRes.clone().body, {
        status: 200,
        headers: cacheHeaders,
      });
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(cacheApi.put(cacheKey, toCache));
      } else {
        await cacheApi.put(cacheKey, toCache);
      }
    }

    return new Response(request.method === "HEAD" ? null : originRes.body, {
      status: originRes.status,
      headers: buildClientHeaders(
        originRes.headers,
        rangeHeader ? "BYPASS-RANGE" : "MISS",
      ),
    });
  },
};
