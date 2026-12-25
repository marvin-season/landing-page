import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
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
    // Avoid appending extra checksum query params that break browser direct PUTs to R2.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  globalForR2.__galleryR2Client = client;
  globalForR2.__galleryR2CacheKey = cacheKey;
  return { client, config };
}

export const DEFAULT_READ_URL_TTL_SECONDS = 15 * 60;
export const DEFAULT_UPLOAD_URL_TTL_SECONDS = 10 * 60;

export async function createR2ReadUrl(
  objectKey: string,
  expiresInSeconds = DEFAULT_READ_URL_TTL_SECONDS,
): Promise<string> {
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

export async function uploadR2Object(input: {
  objectKey: string;
  body: Buffer | Uint8Array;
  contentType: string;
}): Promise<void> {
  const { client, config } = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: input.objectKey,
      Body: input.body,
      ContentType: input.contentType,
    }),
  );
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
