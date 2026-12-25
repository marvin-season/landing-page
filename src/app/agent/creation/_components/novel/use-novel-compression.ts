"use client";

import { type RefObject, useState } from "react";
import type { CreationConfig, CreationRoom } from "@/lib/creation/model";
import {
  type CompressionOptions,
  compressedChapterPrompt,
  fitsNovelRequest,
  initialCompressionCursor,
  isNovelRequestTooLarge,
  novelRequestBudget,
  novelWithCompression,
  planCompressionBatch,
  smallerNovelBudget,
} from "./context-compression";
import {
  maxNovelSummaryLength,
  type Novel,
  novelCheckpointCount,
  summaryPrompt,
} from "./model";
import type { ChapterRun, Compression, NovelRun } from "./novel-run";
import type { useNovelStorage } from "./use-novel-storage";

export function useNovelCompression({
  room,
  currentRoom,
  latest,
  saving,
  ready,
  generating,
  start,
  end,
  setError,
  publishBackground,
  update,
}: {
  room: CreationRoom;
  currentRoom: RefObject<CreationRoom>;
  latest: RefObject<Novel>;
  saving: boolean;
  ready: boolean;
  generating: RefObject<boolean>;
  start: (run: NovelRun, prompt: string) => void;
  end: () => void;
  setError: (message: string) => void;
  publishBackground: (
    config: CreationConfig,
    novel: Novel,
    text: string,
  ) => void;
  update: ReturnType<typeof useNovelStorage>["update"];
}) {
  const [compressionText, setCompressionText] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [checkpointCandidate, setCheckpointCandidate] = useState<{
    source: Novel;
    checkpoint: NonNullable<Novel["checkpoint"]>;
  } | null>(null);

  function createCompression(novel: Novel, through: number): Compression {
    return {
      novel,
      config: room.config,
      through,
      cursor: initialCompressionCursor(novel, through),
      budget: novelRequestBudget,
      retries: 0,
    };
  }

  function continuationPrompt(
    { config, novel, through, cursor }: Compression,
    partialDraft?: string,
  ) {
    return compressedChapterPrompt(
      config,
      novel,
      through,
      cursor,
      partialDraft,
    );
  }

  function compress(
    compression: Compression,
    continuation?: ChapterRun,
    exportBackground = false,
  ): boolean {
    const { config, novel, cursor, through, budget } = compression;
    const batch = planCompressionBatch(
      room.id,
      config,
      novel,
      cursor,
      continuation && cursor.index < through - 1 ? through - 1 : through,
      budget,
      compression.options,
    );
    if (!batch) {
      setError("上下文仍超限，请缩短世界设定、导入背景或本次写作要求后重试。");
      return false;
    }
    start(
      { task: "summary", compression, batch, continuation, exportBackground },
      batch.prompt,
    );
    return true;
  }

  function continueChapter(run: ChapterRun): boolean {
    const { compression } = run;
    if (!compression.cursor.offset) {
      const prompt = continuationPrompt(compression, run.prefixText);
      if (fitsNovelRequest(room.id, prompt, "chapter", compression.budget)) {
        start(run, prompt);
        return true;
      }
    }
    return compress(compression, run);
  }

  function saveCheckpoint({ novel, cursor }: Compression) {
    const current = latest.current;
    if (
      current.chapters !== novel.chapters ||
      current.background !== novel.background ||
      novelCheckpointCount(current) > cursor.index
    )
      return;
    const { checkpoint } = novelWithCompression(novel, cursor);
    if (
      checkpoint &&
      (current.checkpoint?.throughChapterId !== checkpoint.throughChapterId ||
        current.checkpoint?.summary !== checkpoint.summary)
    )
      void update(
        { ...current, checkpoint },
        { touch: false, versionLabel: "更新剧情摘要" },
      );
  }

  function completeCompressionBatch(
    captured: Extract<NovelRun, { batch: unknown }>,
    text: string,
    cutShort: boolean,
    version: number,
  ) {
    if (cutShort || !text || text.length > maxNovelSummaryLength) {
      end();
      setError("剧情摘要未生成完整或过长，请重试压缩。");
      return;
    }
    const compression = {
      ...captured.compression,
      cursor: {
        index: captured.batch.index,
        offset: captured.batch.offset,
        summary: text,
      },
    };
    const continuation = captured.continuation;
    const needsNext =
      Boolean(continuation) || compression.cursor.index < compression.through;
    if (
      needsNext &&
      (latest.current !== compression.novel ||
        currentRoom.current.status === "ended" ||
        currentRoom.current.version !== version)
    ) {
      end();
      setError("小说或世界设定已变更，无法继续压缩，请重新发起。");
      return;
    }
    if (continuation) {
      if (!continueChapter({ ...continuation, compression })) end();
    } else if (compression.cursor.index < compression.through) {
      if (!compress(compression, undefined, captured.exportBackground)) end();
    } else {
      if (captured.exportBackground)
        publishBackground(captured.compression.config, compression.novel, text);
      else {
        const { checkpoint } = novelWithCompression(
          compression.novel,
          compression.cursor,
        );
        if (checkpoint)
          setCheckpointCandidate({ source: compression.novel, checkpoint });
      }
      end();
    }
  }

  function retryTooLarge(
    run: NovelRun,
    message: string,
    hasOutputText: boolean,
  ): boolean {
    if (!isNovelRequestTooLarge(message)) return false;
    if (run.task === "summary" && !("batch" in run)) {
      const compression = createCompression(
        run.novel,
        run.novel.chapters.length,
      );
      compression.budget = smallerNovelBudget(
        room.id,
        summaryPrompt(run.config, run.novel),
        "summary",
        compression.budget,
      );
      if (compress(compression, undefined, true)) return true;
      end();
      return true;
    }
    if (!("plot" in run) && "compression" in run) {
      const current = run.compression;
      if (current.retries < 4 && (run.task === "summary" || !hasOutputText)) {
        const prompt =
          run.task === "summary"
            ? run.batch.prompt
            : continuationPrompt(current, run.prefixText);
        const next = {
          ...current,
          retries: current.retries + 1,
          budget: smallerNovelBudget(room.id, prompt, run.task, current.budget),
        };
        if (
          compress(
            next,
            run.task === "chapter" ? run : run.continuation,
            run.task === "summary" && run.exportBackground,
          )
        )
          return true;
        end();
        return true;
      }
    }
    return false;
  }

  function compressContext(options: CompressionOptions) {
    if (!ready || generating.current || room.status === "ended") return;
    const current = latest.current;
    if (!current.chapters.length) return;
    setCheckpointCandidate(null);
    const through = Math.max(
      1,
      current.chapters.length - 1,
      novelCheckpointCount(current),
    );
    compress({
      ...createCompression(current, through),
      cursor: { index: 0, offset: 0, summary: "" },
      options,
    });
  }

  async function applyCheckpoint() {
    if (!checkpointCandidate || generating.current || saving) return;
    const { source, checkpoint } = checkpointCandidate;
    const current = latest.current;
    if (
      current.chapters !== source.chapters ||
      current.checkpoint !== source.checkpoint
    ) {
      setError("正文或摘要已修改，请重新压缩。");
      return;
    }
    if (
      await update(
        { ...current, checkpoint },
        {
          persistFirst: true,
          touch: false,
          backupPrevious: true,
          versionLabel: "应用剧情摘要",
          expectedNovel: current,
        },
      )
    ) {
      setCheckpointCandidate(null);
      setError("");
    }
  }

  return {
    compressing,
    setCompressing,
    compressionText,
    setCompressionText,
    checkpointCandidate,
    discardCheckpoint: () => setCheckpointCandidate(null),
    createCompression,
    continueChapter,
    compress,
    saveCheckpoint,
    completeCompressionBatch,
    retryTooLarge,
    compressContext,
    applyCheckpoint,
  };
}
