import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, posix, relative, resolve, sep } from "node:path";
import { galleryAssetStore } from "../server/db/gallery-assets";
import { getR2Config, uploadR2Object } from "../server/gallery/r2";
import {
  deriveTitleFromUrlOrFilename,
  detectMediaKindFromPath,
  formatFileSize,
  getExtensionFromPath,
  naturalCompare,
  parseImageDimensions,
} from "../src/lib/gallery/media-utils";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4",
  ".ogv": "video/ogg",
};

function loadDotEnv(filePath: string) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function walkFiles(dir: string, out: string[]) {
  const entries = readdirSync(dir).sort(naturalCompare);
  for (const name of entries) {
    if (name.startsWith(".")) continue;
    const fullPath = join(dir, name);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      walkFiles(fullPath, out);
    } else if (stat.isFile()) {
      out.push(fullPath);
    }
  }
}

interface CliOptions {
  targetDir: string;
  albumPrefix: string;
  dryRun: boolean;
  createdBy: string;
  concurrency: number;
}

function parseCliOptions(argv: string[]): CliOptions {
  let targetDir = "public/images/x";
  let albumPrefix = "";
  let dryRun = false;
  let createdBy = "marvin";
  let concurrency = 6;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--dir=")) {
      targetDir = arg.slice("--dir=".length);
    } else if (arg.startsWith("--prefix=")) {
      albumPrefix = arg.slice("--prefix=".length);
    } else if (arg.startsWith("--user=")) {
      createdBy = arg.slice("--user=".length);
    } else if (arg.startsWith("--concurrency=")) {
      const parsed = Number.parseInt(arg.slice("--concurrency=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        concurrency = Math.min(parsed, 16);
      }
    } else if (!arg.startsWith("-")) {
      targetDir = arg;
    }
  }

  const resolvedDir = resolve(process.cwd(), targetDir);
  const defaultPrefix = basename(resolvedDir);

  return {
    targetDir: resolvedDir,
    albumPrefix: albumPrefix.trim() || defaultPrefix,
    dryRun,
    createdBy,
    concurrency,
  };
}

async function main() {
  const cwd = process.cwd();
  loadDotEnv(resolve(cwd, ".env.local"));
  loadDotEnv(resolve(cwd, ".env"));

  const options = parseCliOptions(process.argv.slice(2));

  if (!existsSync(options.targetDir)) {
    console.error(`[gallery:upload] 目录不存在：${options.targetDir}`);
    process.exit(1);
  }

  if (!options.dryRun) {
    const r2Config = getR2Config();
    if (!r2Config) {
      console.error(
        "[gallery:upload] 缺少对象存储环境变量，请在 .env.local 配置 R2_ACCOUNT_ID（或 R2_ENDPOINT）、R2_ACCESS_KEY_ID、R2_SECRET_ACCESS_KEY、R2_BUCKET_NAME。",
      );
      process.exit(1);
    }
    if (!process.env.TURSO_DATABASE_URL) {
      console.error(
        "[gallery:upload] 缺少 TURSO_DATABASE_URL，请在 .env.local 配置后再运行。",
      );
      process.exit(1);
    }
  }

  const files: string[] = [];
  walkFiles(options.targetDir, files);

  const mediaFiles = files
    .map((filePath) => ({
      filePath,
      kind: detectMediaKindFromPath(filePath),
    }))
    .filter(
      (entry): entry is { filePath: string; kind: "image" | "video" } =>
        entry.kind !== null,
    );

  if (mediaFiles.length === 0) {
    console.log(
      `[gallery:upload] 在 ${options.targetDir} 中未找到图片或视频文件。`,
    );
    return;
  }

  console.log(
    `[gallery:upload] 发现 ${mediaFiles.length} 个媒体文件（${options.dryRun ? "DRY RUN 预览" : `并发 ${options.concurrency} 正式上传`}），相册前缀：${options.albumPrefix}`,
  );

  let uploaded = 0;
  let nextIndex = 0;

  async function processOne(index: number) {
    const { filePath, kind } = mediaFiles[index];
    const relNative = relative(options.targetDir, filePath);
    const relPosix = relNative.split(sep).join(posix.sep);
    const dirPart = posix.dirname(relPosix);
    const album =
      dirPart === "."
        ? options.albumPrefix
        : `${options.albumPrefix}/${dirPart}`;
    const title = deriveTitleFromUrlOrFilename(relPosix);
    const ext = getExtensionFromPath(filePath);
    const mimeType =
      MIME_BY_EXT[ext] ?? (kind === "video" ? "video/mp4" : "image/jpeg");
    const objectKey = `gallery/${options.albumPrefix}/${relPosix}`;

    const body = readFileSync(filePath);
    const dimensions =
      kind === "image" ? parseImageDimensions(body) : undefined;
    const sizeBytes = body.byteLength;
    const dimLabel = dimensions
      ? `${dimensions.width}x${dimensions.height}`
      : "unknown";
    const sizeLabel = formatFileSize(sizeBytes) ?? `${sizeBytes} B`;

    if (options.dryRun) {
      console.log(
        `  [${index + 1}/${mediaFiles.length}] (dry-run) ${objectKey} | album=${album} | ${kind} | ${dimLabel} | ${sizeLabel}`,
      );
      return;
    }

    await uploadR2Object({
      objectKey,
      body,
      contentType: mimeType,
    });

    await galleryAssetStore.upsertByObjectKey({
      objectKey,
      album,
      title,
      kind,
      mimeType,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
      sizeBytes,
      createdBy: options.createdBy,
    });

    uploaded += 1;
    if (
      uploaded === 1 ||
      uploaded % 20 === 0 ||
      uploaded === mediaFiles.length
    ) {
      console.log(
        `  [${uploaded}/${mediaFiles.length}] 已上传 ${objectKey} (${dimLabel}, ${sizeLabel})`,
      );
    }
  }

  const workerCount = options.dryRun
    ? 1
    : Math.min(options.concurrency, mediaFiles.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const current = nextIndex;
        nextIndex += 1;
        if (current >= mediaFiles.length) break;
        await processOne(current);
      }
    }),
  );

  console.log(
    options.dryRun
      ? `[gallery:upload] 预览完成，共 ${mediaFiles.length} 个文件。去掉 --dry-run 开始上传。`
      : `[gallery:upload] 全部完成：成功上传并同步 ${uploaded} 条记录到 Turso。`,
  );
}

void main().catch((error) => {
  console.error("[gallery:upload] 执行失败:", error);
  process.exit(1);
});
