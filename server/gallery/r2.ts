import { createHmac } from "node:crypto";
import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface R2Config {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

export class R2NotConfiguredError extends Error {
  constructor() {
    super("r2_not_configured");
    this.name = "R2NotConfiguredError";
  }
}

function normalizeEndpoint(raw?: string): string {
  const trimmed = raw?.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function inferRegionFromEndpoint(endpoint: string): string {
  const b2Match = endpoint.match(
    /^https?:\/\/s3\.([a-z0-9-]+)\.backblazeb2\.com/i,
  );
  if (b2Match?.[1]) return b2Match[1];
  return "auto";
}

export function getR2Config(
  env: Record<string, string | undefined> = process.env,
): R2Config | null {
  const explicitEndpoint = normalizeEndpoint(env.R2_ENDPOINT);
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = env.R2_BUCKET_NAME?.trim();

  const endpoint =
    explicitEndpoint ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  return {
    endpoint,
    region: env.R2_REGION?.trim() || inferRegionFromEndpoint(endpoint),
    accessKeyId,
    secretAccessKey,
    bucketName,
  };
}

export function isR2Configured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getR2Config(env) !== null;
}

const globalForR2 = globalThis as {
  __galleryR2Client?: S3Client;
  __galleryR2CacheKey?: string;
};

export function getR2Client(): { client: S3Client; config: R2Config } {
  const config = getR2Config();
  if (!config) throw new R2NotConfiguredError();

  const cacheKey = `${config.endpoint}:${config.region}:${config.accessKeyId}:${config.bucketName}`;
  if (
    globalForR2.__galleryR2Client &&
    globalForR2.__galleryR2CacheKey === cacheKey
  ) {
    return { client: globalForR2.__galleryR2Client, config };
  }

  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    // Avoid appending extra checksum query params that break browser direct PUTs.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  globalForR2.__galleryR2Client = client;
  globalForR2.__galleryR2CacheKey = cacheKey;
  return { client, config };
}

export const DEFAULT_READ_URL_TTL_SECONDS = 15 * 60;
export const DEFAULT_UPLOAD_URL_TTL_SECONDS = 10 * 60;
export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export interface GalleryCdnConfig {
  baseUrl: string;
  signingSecret: string;
}

export function getGalleryCdnConfig(
  env: Record<string, string | undefined> = process.env,
): GalleryCdnConfig | null {
  const baseUrl = normalizeEndpoint(env.GALLERY_CDN_BASE_URL);
  const signingSecret = env.GALLERY_CDN_SIGNING_SECRET?.trim();
  if (!baseUrl || !signingSecret) return null;
  return { baseUrl, signingSecret };
}

export function createGalleryCdnReadUrl(
  objectKey: string,
  config: GalleryCdnConfig,
  expiresInSeconds = DEFAULT_READ_URL_TTL_SECONDS,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const exp = nowSeconds + expiresInSeconds;
  const sig = createHmac("sha256", config.signingSecret)
    .update(`${objectKey}:${exp}`)
    .digest("hex");
  const encodedPath = objectKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${config.baseUrl}/${encodedPath}?exp=${exp}&sig=${sig}`;
}

const MULTIPART_THRESHOLD_BYTES = 20 * 1024 * 1024;
const DEFAULT_PART_SIZE_BYTES = 10 * 1024 * 1024;

export async function createR2ReadUrl(
  objectKey: string,
  expiresInSeconds = DEFAULT_READ_URL_TTL_SECONDS,
): Promise<string> {
  const cdnConfig = getGalleryCdnConfig();
  if (cdnConfig) {
    return createGalleryCdnReadUrl(objectKey, cdnConfig, expiresInSeconds);
  }

  const { client, config } = getR2Client();
  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: objectKey,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function createR2UploadUrl(
  objectKey: string,
  contentType: string,
  expiresInSeconds = DEFAULT_UPLOAD_URL_TTL_SECONDS,
): Promise<string> {
  const { client, config } = getR2Client();
  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: objectKey,
    ContentType: contentType,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function headR2Object(
  objectKey: string,
): Promise<{ contentLength: number } | null> {
  const { client, config } = getR2Client();
  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: config.bucketName,
        Key: objectKey,
      }),
    );
    return { contentLength: res.ContentLength ?? 0 };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })
      ?.$metadata?.httpStatusCode;
    const name = (error as { name?: string })?.name;
    if (status === 404 || name === "NotFound" || name === "NoSuchKey") {
      return null;
    }
    throw error;
  }
}

export async function uploadR2Object(input: {
  objectKey: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
}): Promise<void> {
  const { client, config } = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: input.objectKey,
      Body: input.body,
      ContentType: input.contentType,
      ...(input.cacheControl ? { CacheControl: input.cacheControl } : {}),
    }),
  );
}

/**
 * Uploads a local file to S3/B2/R2. Files larger than 20 MB automatically use
 * S3 Multipart Upload streamed in 10 MB parts to keep memory bounded and
 * reliably handle >100 MB video files.
 */
export async function uploadR2File(input: {
  objectKey: string;
  filePath: string;
  contentType: string;
  cacheControl?: string;
  partSizeBytes?: number;
}): Promise<{ sizeBytes: number; multipart: boolean }> {
  const sizeBytes = statSync(input.filePath).size;
  if (sizeBytes <= MULTIPART_THRESHOLD_BYTES) {
    const body = readFileSync(input.filePath);
    await uploadR2Object({
      objectKey: input.objectKey,
      body,
      contentType: input.contentType,
      cacheControl: input.cacheControl,
    });
    return { sizeBytes, multipart: false };
  }

  const { client, config } = getR2Client();
  const partSize = Math.max(
    5 * 1024 * 1024,
    input.partSizeBytes ?? DEFAULT_PART_SIZE_BYTES,
  );

  const created = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: config.bucketName,
      Key: input.objectKey,
      ContentType: input.contentType,
      ...(input.cacheControl ? { CacheControl: input.cacheControl } : {}),
    }),
  );

  const uploadId = created.UploadId;
  if (!uploadId) {
    throw new Error(
      `Failed to initiate multipart upload for ${input.objectKey}`,
    );
  }

  const fd = openSync(input.filePath, "r");
  const parts: Array<{ ETag: string; PartNumber: number }> = [];

  try {
    let offset = 0;
    let partNumber = 1;
    const buffer = Buffer.allocUnsafe(partSize);

    while (offset < sizeBytes) {
      const toRead = Math.min(partSize, sizeBytes - offset);
      const bytesRead = readSync(fd, buffer, 0, toRead, offset);
      if (bytesRead <= 0) break;

      const chunk = buffer.subarray(0, bytesRead);
      const uploadedPart = await client.send(
        new UploadPartCommand({
          Bucket: config.bucketName,
          Key: input.objectKey,
          UploadId: uploadId,
          PartNumber: partNumber,
          Body: chunk,
        }),
      );

      if (!uploadedPart.ETag) {
        throw new Error(
          `Missing ETag for part ${partNumber} of ${input.objectKey}`,
        );
      }

      parts.push({ ETag: uploadedPart.ETag, PartNumber: partNumber });
      offset += bytesRead;
      partNumber += 1;
    }

    await client.send(
      new CompleteMultipartUploadCommand({
        Bucket: config.bucketName,
        Key: input.objectKey,
        UploadId: uploadId,
        MultipartUpload: { Parts: parts },
      }),
    );

    return { sizeBytes, multipart: true };
  } catch (error) {
    try {
      await client.send(
        new AbortMultipartUploadCommand({
          Bucket: config.bucketName,
          Key: input.objectKey,
          UploadId: uploadId,
        }),
      );
    } catch {
      // Best-effort abort of failed multipart upload.
    }
    throw error;
  } finally {
    closeSync(fd);
  }
}

export async function deleteR2Object(objectKey: string): Promise<void> {
  const { client, config } = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: objectKey,
    }),
  );
}

function sanitizeKeySegment(value: string): string {
  return value
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildGalleryObjectKey(
  album: string,
  filename: string,
  uniqueId: string,
): string {
  const albumParts = album.split("/").map(sanitizeKeySegment).filter(Boolean);
  const albumPrefix = albumParts.length > 0 ? albumParts.join("/") : "default";

  const cleanFilename = sanitizeKeySegment(filename) || "media";
  return `gallery/${albumPrefix}/${uniqueId}-${cleanFilename}`;
}
