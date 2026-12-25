import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { galleryAssetStore } from "../server/db/gallery-assets";
import {
  getR2Config,
  headR2Object,
  IMMUTABLE_CACHE_CONTROL,
  uploadR2File,
} from "../server/gallery/r2";
import {
  deriveTitleFromUrlOrFilename,
  formatFileSize,
} from "../src/lib/gallery/media-utils";

interface ManifestVideoEntry {
  index: number;
  file: string;
  poster: string;
  source?: string;
  width?: number;
  height?: number;
  orientation?: string;
  duration?: number;
}

interface VideosManifest {
  videos: ManifestVideoEntry[];
}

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

interface CliOptions {
  sourceDir: string;
  album: string;
  dryRun: boolean;
  force: boolean;
  concurrency: number;
  createdBy: string;
}

function parseCliOptions(argv: string[]): CliOptions {
  let sourceDir = "/Users/marvin/personal/resource/Videos_Web";
  let album = "videos";
  let dryRun = false;
  let force = false;
  let concurrency = 4;
  let createdBy = "marvin";

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--force") {
      force = true;
    } else if (arg.startsWith("--dir=")) {
      sourceDir = arg.slice("--dir=".length);
    } else if (arg.startsWith("--album=")) {
      album = arg.slice("--album=".length);
    } else if (arg.startsWith("--user=")) {
      createdBy = arg.slice("--user=".length);
    } else if (arg.startsWith("--concurrency=")) {
      const parsed = Number.parseInt(arg.slice("--concurrency=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        concurrency = Math.min(parsed, 10);
      }
    } else if (!arg.startsWith("-")) {
      sourceDir = arg;
    }
  }

  return {
    sourceDir: resolve(sourceDir),
    album: album.trim().replace(/^\/+|\/+$/g, "") || "videos",
    dryRun,
    force,
    concurrency,
    createdBy,
  };
}

async function uploadIfNeeded(input: {
  objectKey: string;
  filePath: string;
  contentType: string;
  force: boolean;
}): Promise<{ sizeBytes: number; skipped: boolean; multipart: boolean }> {
  const localSize = statSync(input.filePath).size;
  if (!input.force) {
    const remote = await headR2Object(input.objectKey);
    if (remote && remote.contentLength === localSize) {
      return { sizeBytes: localSize, skipped: true, multipart: false };
    }
  }
  const uploaded = await uploadR2File({
    objectKey: input.objectKey,
    filePath: input.filePath,
    contentType: input.contentType,
    cacheControl: IMMUTABLE_CACHE_CONTROL,
  });
  return {
    sizeBytes: uploaded.sizeBytes,
    skipped: false,
    multipart: uploaded.multipart,
  };
}

async function main() {
  const cwd = process.cwd();
  loadDotEnv(resolve(cwd, ".env.local"));
  loadDotEnv(resolve(cwd, ".env"));

  const options = parseCliOptions(process.argv.slice(2));
  const manifestPath = join(options.sourceDir, "manifest.json");

  if (!existsSync(manifestPath)) {
    console.error(
      `[gallery:upload-videos] 找不到 manifest.json：${manifestPath}`,
    );
    process.exit(1);
  }

  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as VideosManifest;
  const entries = manifest.videos ?? [];

  if (entries.length === 0) {
    console.log("[gallery:upload-videos] manifest.json 中没有视频条目。");
    return;
  }

  // Validate all local video + poster files exist before starting network transfers.
  let totalVideoBytes = 0;
  let totalPosterBytes = 0;
  for (const entry of entries) {
    const videoPath = join(options.sourceDir, entry.file);
    const posterPath = join(options.sourceDir, entry.poster);
    if (!existsSync(videoPath)) {
      throw new Error(`缺少视频文件：${videoPath}`);
    }
    if (!existsSync(posterPath)) {
      throw new Error(`缺少封面文件：${posterPath}`);
    }
    totalVideoBytes += statSync(videoPath).size;
    totalPosterBytes += statSync(posterPath).size;
  }

  if (!options.dryRun) {
    if (!getR2Config()) {
      console.error(
        "[gallery:upload-videos] 缺少对象存储环境变量，请先配置 .env.local。",
      );
      process.exit(1);
    }
    if (!process.env.TURSO_DATABASE_URL) {
      console.error("[gallery:upload-videos] 缺少 TURSO_DATABASE_URL。");
      process.exit(1);
    }
  }

  console.log(
    `[gallery:upload-videos] 就绪：${entries.length} 个视频（${formatFileSize(totalVideoBytes)}）+ ${entries.length} 张封面（${formatFileSize(totalPosterBytes)}），相册=${options.album}，并发=${options.concurrency}${options.dryRun ? " [DRY RUN]" : ""}`,
  );

  if (options.dryRun) {
    const largeFiles = entries.filter(
      (entry) =>
        statSync(join(options.sourceDir, entry.file)).size > 20 * 1024 * 1024,
    );
    console.log(
      `[gallery:upload-videos] 将走 Multipart 分片上传的大文件数（>20MB）：${largeFiles.length}`,
    );
    for (const entry of entries.slice(0, 5)) {
      const videoKey = `gallery/${options.album}/${entry.file}`;
      const posterKey = `gallery/${options.album}/${entry.poster}`;
      console.log(
        `  - ${videoKey} + ${posterKey} (${entry.width}x${entry.height}, ${entry.duration}s)`,
      );
    }
    return;
  }

  let completed = 0;
  let uploadedVideos = 0;
  let skippedVideos = 0;
  let multipartCount = 0;
  let nextIdx = 0;

  async function processEntry(entry: ManifestVideoEntry) {
    const videoPath = join(options.sourceDir, entry.file);
    const posterPath = join(options.sourceDir, entry.poster);
    const videoKey = `gallery/${options.album}/${entry.file}`;
    const posterKey = `gallery/${options.album}/${entry.poster}`;

    const posterResult = await uploadIfNeeded({
      objectKey: posterKey,
      filePath: posterPath,
      contentType: "image/webp",
      force: options.force,
    });

    const videoResult = await uploadIfNeeded({
      objectKey: videoKey,
      filePath: videoPath,
      contentType: "video/mp4",
      force: options.force,
    });

    await galleryAssetStore.upsertByObjectKey({
      objectKey: videoKey,
      posterKey,
      album: options.album,
      title: deriveTitleFromUrlOrFilename(entry.file),
      kind: "video",
      mimeType: "video/mp4",
      width: entry.width ?? null,
      height: entry.height ?? null,
      duration: entry.duration ?? null,
      sizeBytes: videoResult.sizeBytes,
      createdBy: options.createdBy,
    });

    completed += 1;
    if (videoResult.skipped) {
      skippedVideos += 1;
    } else {
      uploadedVideos += 1;
      if (videoResult.multipart) multipartCount += 1;
    }

    const shouldLog =
      completed === 1 ||
      completed % 10 === 0 ||
      completed === entries.length ||
      videoResult.multipart;

    if (shouldLog) {
      const statusTag = videoResult.skipped
        ? "跳过(已存在)"
        : videoResult.multipart
          ? "分片上传完成"
          : "已上传";
      console.log(
        `  [${completed}/${entries.length}] ${statusTag} ${videoKey} (${formatFileSize(videoResult.sizeBytes)}, poster ${posterResult.skipped ? "复用" : formatFileSize(posterResult.sizeBytes)})`,
      );
    }
  }

  const workers = Math.min(options.concurrency, entries.length);
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (true) {
        const current = nextIdx;
        nextIdx += 1;
        if (current >= entries.length) break;
        await processEntry(entries[current]);
      }
    }),
  );

  console.log(
    `[gallery:upload-videos] 全部完成：共 ${completed} 条（新上传 ${uploadedVideos}，分片 ${multipartCount}，跳过已存在 ${skippedVideos}），已全部同步到 Turso。`,
  );
}

void main().catch((error) => {
  console.error("[gallery:upload-videos] 执行失败:", error);
  process.exit(1);
});
