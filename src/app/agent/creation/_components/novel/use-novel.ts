"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { creationRequest } from "@/lib/creation/client";
import {
  type CreationConfig,
  type CreationRoom,
  maxPriorContextLength,
} from "@/lib/creation/model";
import type {
  NovelRunPhase,
  NovelRunToolCall,
} from "@/lib/creation/novel-run-contract";
import type { ChapterDraftBackup } from "./chapter-draft-backup";
import { fitsNovelRequest } from "./context-compression";
import { createImportedNovel, type ImportedNovel } from "./import-novel";
import {
  createBackground,
  maxChapterLength,
  type Novel,
  type NovelBackground,
  type NovelTask,
  novelRequest,
  summaryPrompt,
} from "./model";
import { createNovelChapterActions } from "./novel-chapter-actions";
import { useNovelConfirm } from "./novel-confirm-dialog";
import {
  editableNovelState,
  type NovelRun,
  type RestoredNovelRun,
  rebindNovelRun,
  sourceNovel,
  storedNovelRun,
} from "./novel-run";
import type { PendingResultBackup } from "./pending-result-backup";
import {
  type PlotDraft,
  plotDraftEditableText,
  readPlotDraft,
} from "./plot-edit";
import { incompleteNovelDraftNotice } from "./restore-pending-result";
import {
  clearLegacyThinkingHistory,
  sanitizeThinkingTools,
  thinkingHistoryAnswer,
} from "./thinking-history";
import { useNovelCompression } from "./use-novel-compression";
import { addNovelCopy, useNovelStorage } from "./use-novel-storage";
import { useNovelTask } from "./use-novel-task";

export function useNovel(
  room: CreationRoom,
  onBusyChange: (busy: boolean) => void,
  onBackgroundReady: (background: NovelBackground) => void,
  onDraftRestored: (draft: ChapterDraftBackup) => void,
  onPendingRestored: (pending: PendingResultBackup) => void = () => {},
  onRunRestored: (run: RestoredNovelRun) => void = () => {},
) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  const [toolCalls, setToolCallsState] = useState<NovelRunToolCall[]>([]);
  const toolCallsRef = useRef<NovelRunToolCall[]>([]);
  function setToolCalls(next: NovelRunToolCall[]) {
    toolCallsRef.current = next;
    setToolCallsState(next);
  }
  const [runPhase, setRunPhase] = useState<NovelRunPhase | undefined>();
  const [task, setTask] = useState<NovelTask>("chapter");
  const [generationStopped, setGenerationStopped] = useState(false);
  const [draftIncomplete, setDraftIncomplete] = useState(false);
  const confirm = useNovelConfirm();
  const [rewriteReady, setRewriteReady] = useState(false);
  const [plotDraft, setPlotDraft] = useState<PlotDraft | null>(null);
  const [backgroundExport, setBackgroundExport] =
    useState<NovelBackground | null>(null);
  const input = useRef<NovelRun | null>(null);
  const output = useRef("");
  const rawOutput = useRef("");
  const generating = useRef(false);
  const currentRoom = useRef(room);
  currentRoom.current = room;
  const {
    key,
    lineage,
    chapterHistoryError,
    storageVersion,
    missingLocal,
    syncReadFailed,
    conflictedPlot,
    novel,
    latest,
    update,
    updateLatest,
    updateChapterGoal,
    renameChapter,
    updateContext,
    ready: storageReady,
    showQuickStarts,
    assumeIdle,
    loadFailed,
    saving,
    syncPrompt,
    serverSynced,
    hasLocalBackup,
    saveToServer,
    syncFromServer,
    restoreLocalBackup,
    restoreBookVersion,
    draftBackupFailed,
    backup,
    pendingBackup,
  } = useNovelStorage(room, {
    generating,
    onError: setError,
    onUpdate: () => setBackgroundExport(null),
    onDraftRestored,
    onPendingRestored(pending, restoredPending) {
      input.current = restoredPending.run;
      setPreview(restoredPending.preview);
      setTask(restoredPending.task);
      setPlotDraft(restoredPending.plotDraft);
      setRewriteReady(true);
      setDraftIncomplete(restoredPending.incomplete);
      setError(restoredPending.notice);
      onPendingRestored(pending);
    },
  });

  useEffect(() => {
    clearLegacyThinkingHistory(key);
  }, [key]);

  const setCompressingRef = useRef<(value: boolean) => void>(() => {});
  const setCompressionTextRef = useRef<(value: string) => void>(() => {});
  const completeCompressionBatchRef = useRef<
    (
      captured: Extract<NovelRun, { batch: unknown }>,
      text: string,
      cutShort: boolean,
      version: number,
    ) => void
  >(() => {});
  const saveCheckpointRef = useRef<
    (
      compression: Extract<NovelRun, { compression: unknown }>["compression"],
    ) => void
  >(() => {});
  const retryTooLargeRef = useRef<
    (run: NovelRun, message: string, hasOutputText: boolean) => boolean
  >(() => false);

  function end() {
    generating.current = false;
    setBusy(false);
    setCompressingRef.current(false);
    onBusyChange(false);
  }

  function recoverEmptyContinuation() {
    const previous = backup.cancelEmptyReplacement();
    if (!previous) return false;
    setPreview(previous.text);
    setGenerationStopped(true);
    return true;
  }

  function keepPlotDraft(
    run: Extract<NovelRun, { plot: unknown }>,
    draft: PlotDraft,
    cutShort = false,
  ) {
    setPlotDraft(draft);
    setDraftIncomplete(cutShort);
    setRewriteReady(true);
    pendingBackup.write({
      kind: "plot",
      mode: run.plot.mode,
      ids: [...run.plotIds],
      requirements: run.plotRequirements,
      draft,
      version: run.version,
      storageVersion: run.storageVersion,
      incomplete: cutShort || undefined,
    });
  }
  function combinedChapterText(run: NovelRun | null, rawText: string) {
    if (run?.task === "chapter" && !("plot" in run) && run.prefixText) {
      if (!rawText) return run.prefixText;
      return `${run.prefixText}${rawText}`;
    }
    return rawText;
  }
  function receiveText(text: string) {
    const run = input.current;
    rawOutput.current = text;
    const fullText = combinedChapterText(run, text);
    if (output.current === fullText) return;
    output.current = fullText;
    if (run && "plot" in run) {
      if (run.plot.mode === "merge" || run.plot.mode === "insert")
        setPreview(fullText);
      return;
    }
    if (run?.task === "summary" && "batch" in run) {
      setCompressionTextRef.current(fullText);
      return;
    }
    if (run?.task === "chapter") backup.write(fullText);
    if (run?.task === "chapter" && run.onFirstText && text.trim()) {
      const onFirstText = run.onFirstText;
      run.onFirstText = undefined;
      flushSync(() => {
        setPreview(fullText);
        onFirstText();
      });
      return;
    }
    setPreview(fullText);
  }
  function complete(cutShort: boolean, version: number, runId: string) {
    const text = output.current.trim();
    const hasNewText = Boolean(rawOutput.current.trim());
    const captured = input.current;
    if (captured?.task === "summary" && "batch" in captured) {
      completeCompressionBatchRef.current(captured, text, cutShort, version);
      return;
    }
    end();
    if (!text || !hasNewText) {
      if (
        captured?.task === "chapter" &&
        !("plot" in captured) &&
        captured.prefixText
      ) {
        output.current = captured.prefixText;
        backup.flush();
        setPreview(captured.prefixText);
        setDraftIncomplete(true);
        setError(
          "未能续接新正文，已保留此前的半截草稿，可重试续接或手动补全。",
        );
        return;
      }
      const recovered =
        !text && (recoverEmptyContinuation() || recoverPreviousRewrite());
      backup.flush();
      setDraftIncomplete(Boolean(text) && !recovered);
      setError(
        recovered
          ? "没有收到新正文，已恢复重新生成前的草稿。"
          : "连接提前结束或没有生成内容。已收到的正文仍可编辑。",
      );
      return;
    }
    if (!captured) return;
    const cutShortNotice = incompleteNovelDraftNotice;
    if ("plot" in captured) {
      try {
        keepPlotDraft(
          captured,
          readPlotDraft(captured.plot, text, runId),
          cutShort,
        );
      } catch (error) {
        setDraftIncomplete(false);
        setError(error instanceof Error ? error.message : "无法读取剧情草稿。");
        return;
      }
      setError(cutShort ? cutShortNotice : "");
      return;
    }
    if (captured.task === "summary") {
      setDraftIncomplete(false);
      if (cutShort) {
        setError(
          "输出未写完，请缩减范围后重新生成，或改用手动输入。摘要未采用。",
        );
        setPreview("");
        return;
      }
      publishBackground(captured.config, captured.novel, text);
      return;
    }
    if (captured.task === "chapter")
      saveCheckpointRef.current(captured.compression);
    setDraftIncomplete(cutShort);
    if (text.length > maxChapterLength) {
      setError(`草稿超过建议上限 ${maxChapterLength} 字，仍可保存。`);
    } else {
      setError(cutShort ? cutShortNotice : "");
    }
    if (captured.task === "chapter") {
      backup.write(text);
      const tools = sanitizeThinkingTools(toolCallsRef.current);
      backup.setHistoryCommit({
        question: captured.draft.chapter.brief,
        tools,
        answer: thinkingHistoryAnswer({
          tools,
          status: cutShort ? "cancelled" : "completed",
        }),
        incomplete: cutShort || undefined,
      });
      backup.flush();
    }
    setPreview(text);
  }

  function fail(message: string, version: number) {
    const run = input.current;
    const canRetry =
      run &&
      sourceNovel(run) === latest.current &&
      currentRoom.current.version === version &&
      currentRoom.current.status !== "ended";
    if (
      canRetry &&
      retryTooLargeRef.current(run, message, Boolean(rawOutput.current.trim()))
    ) {
      return;
    }
    backup.flush();
    end();
    const recovered = recoverEmptyContinuation() || recoverPreviousRewrite();
    setDraftIncomplete(!recovered && Boolean(output.current.trim()));
    setError(recovered ? `${message} 已恢复重新生成前的草稿。` : message);
  }

  function recoverPreviousRewrite() {
    const run = input.current;
    if (
      run?.task !== "rewrite" ||
      "plot" in run ||
      !run.previousRewrite ||
      output.current.trim()
    )
      return false;
    const { text, requirements } = run.previousRewrite;
    input.current = { ...run, requirements, previousRewrite: undefined };
    output.current = text;
    setPreview(text);
    setGenerationStopped(true);
    setRewriteReady(true);
    persistRewrite(false);
    return true;
  }

  function prepare(run: NovelRun) {
    input.current = run;
    setError("");
    const archiving = run.task === "summary" && "batch" in run;
    setCompressingRef.current(archiving);
    setCompressionTextRef.current("");
    setTask(archiving && run.continuation ? "chapter" : run.task);
    setGenerationStopped(false);
    setDraftIncomplete(false);
    if (!("plot" in run) && run.task !== "rewrite") setBackgroundExport(null);
    setRewriteReady(false);
    setPlotDraft(null);
    if (run.task !== "rewrite" || "plot" in run || !run.previousRewrite)
      pendingBackup.clear();
    rawOutput.current = "";
    output.current =
      run.task === "chapter" && !("plot" in run) && run.prefixText
        ? run.prefixText
        : "";
    setPreview(output.current);
    setToolCalls([]);
    setRunPhase("preparing");
    generating.current = true;
    setBusy(true);
    onBusyChange(true);
  }

  function persistRewrite(incomplete: boolean) {
    const run = input.current;
    if (run?.task !== "rewrite" || "plot" in run || !output.current.trim())
      return true;
    const chapter = run.novel.chapters.find(({ id }) => id === run.chapterId);
    if (!chapter) return false;
    const tools = sanitizeThinkingTools(toolCallsRef.current);
    return pendingBackup.write({
      kind: "selection",
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      baseText: run.baseText ?? chapter.text,
      ...(run.baseText !== undefined && run.baseText !== chapter.text
        ? { savedText: chapter.text }
        : {}),
      range: run.range,
      preview: output.current.trim(),
      version: run.version,
      incomplete: incomplete || undefined,
      historyCommit: {
        question: run.requirements,
        tools,
        answer: thinkingHistoryAnswer({
          tools,
          status: incomplete ? "cancelled" : "completed",
        }),
        incomplete: incomplete || undefined,
      },
    });
  }

  const taskConnection = useNovelTask<NovelRun>({
    key,
    storageReady,
    assumeIdle,
    onError: setError,
    onText: receiveText,
    onTools: setToolCalls,
    onPhase: setRunPhase,
    async onResult(entry, snapshot, message) {
      const { version, runId } = entry.request;
      const run = input.current;
      if (snapshot) {
        receiveText(snapshot.text);
        setToolCalls(snapshot.tools ?? []);
        setRunPhase(snapshot.phase);
      }
      if (snapshot?.status === "completed") {
        complete(snapshot.incomplete, version, runId);
      } else if (snapshot?.status === "cancelled") {
        stopLocally();
      } else {
        fail(message ?? snapshot?.error ?? "小说生成未完成。", version);
      }

      // 创作历史只在确认保存正文时写入；生成过程本身不记，避免与「保存草稿」重复。
      if (run !== input.current) return true;
      const isContinuation = run?.task === "chapter" && !("plot" in run);
      const draftSaved = persistRewrite(
        snapshot?.status !== "completed" || snapshot.incomplete,
      );
      const chapterSaved =
        !isContinuation ||
        !output.current.trim() ||
        (await backup.checkpoint()) !== undefined;
      return draftSaved && chapterSaved;
    },
    onRestore(entry) {
      const current = latest.current;
      let run = entry.run;
      if (editableNovelState(sourceNovel(run)) === editableNovelState(current))
        run = rebindNovelRun(run, current);
      if ("plot" in run) {
        onRunRestored({
          kind: "plot",
          mode: run.plot.mode,
          ids: run.plotIds,
          requirements: run.plotRequirements,
        });
      } else if (run.task === "rewrite") {
        const chapter = run.novel.chapters.find(
          ({ id }) => id === run.chapterId,
        );
        if (chapter)
          onRunRestored({
            kind: "rewrite",
            chapter,
            range: run.range,
            baseText: run.baseText,
          });
      } else {
        const chapterRun =
          run.task === "chapter"
            ? run
            : "batch" in run
              ? run.continuation
              : undefined;
        if (chapterRun) {
          if (
            current.chapters.some(
              ({ id }) => id === chapterRun.draft.chapter.id,
            )
          ) {
            return false;
          }
          backup.start(chapterRun.draft);
          onRunRestored({ kind: "chapter", draft: chapterRun.draft });
        }
      }
      prepare(run);
      return true;
    },
  });
  const { ready, reconnecting, stop } = taskConnection;

  function start(run: NovelRun, prompt: string): void {
    prepare(run);
    taskConnection.start(
      {
        ...novelRequest(room.id, prompt, run.task),
        version: currentRoom.current.version,
      },
      storedNovelRun(run),
    );
  }

  const compressionControl = useNovelCompression({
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
  });
  setCompressingRef.current = compressionControl.setCompressing;
  setCompressionTextRef.current = compressionControl.setCompressionText;
  completeCompressionBatchRef.current =
    compressionControl.completeCompressionBatch;
  saveCheckpointRef.current = compressionControl.saveCheckpoint;
  retryTooLargeRef.current = compressionControl.retryTooLarge;
  const {
    compressing,
    compressionText,
    checkpointCandidate,
    discardCheckpoint,
    createCompression,
    continueChapter,
    compress,
    compressContext,
    applyCheckpoint,
  } = compressionControl;

  function publishBackground(
    config: CreationConfig,
    novel: Novel,
    text: string,
  ) {
    if (text.length > maxPriorContextLength) {
      setError("总结超过前置剧情的字数上限。可复制下方草稿，缩短后导入。");
      setPreview(text);
      return;
    }
    try {
      const background = createBackground(config, novel, text);
      setBackgroundExport(background);
      setPreview("");
      onBackgroundReady(background);
    } catch {
      setError("总结导出失败，请缩减内容后重试。");
    }
  }

  function generateBackground() {
    if (!ready || generating.current || room.status === "ended") return;
    setError("");
    const current = latest.current;
    if (!current.chapters.length) {
      setError("请先完成至少一章，再总结导出背景。");
      return;
    }
    const prompt = summaryPrompt(room.config, current);
    if (!fitsNovelRequest(room.id, prompt, "summary")) {
      const through = current.chapters.length;
      compress(createCompression(current, through), undefined, true);
      return;
    }
    start({ task: "summary", config: room.config, novel: current }, prompt);
  }

  async function createFork() {
    if (!ready || generating.current) throw new Error("当前暂不可复制小说。");
    const current = latest.current;
    generating.current = true;
    onBusyChange(true);
    try {
      const { room: created } = await creationRequest<{ room: CreationRoom }>(
        "rooms",
        "POST",
        { ...room.config, kind: "novel" },
      );
      try {
        await addNovelCopy(`${created.ownerId}:${created.id}`, current);
      } catch {
        try {
          await creationRequest(`rooms/${created.id}`, "DELETE");
        } catch {
          throw new Error(
            "本地小说写入失败，新建的空房间未能清理；原小说未改动。",
          );
        }
        throw new Error("无法保存小说副本，请检查浏览器存储空间。");
      }
      return created.id;
    } finally {
      generating.current = false;
      onBusyChange(false);
    }
  }

  function stopLocally() {
    backup.flush();
    end();
    const run = input.current;
    const recovered = recoverEmptyContinuation() || recoverPreviousRewrite();
    if (recovered) {
      setError("未收到新正文，已恢复上一份草稿。");
      return;
    }
    if (run?.task === "summary" && "batch" in run) {
      setError("已停止压缩上下文，原正文和摘要已保留。");
      return;
    }
    if (
      run &&
      !("plot" in run) &&
      (run.task === "chapter" || run.task === "rewrite")
    ) {
      setGenerationStopped(true);
    } else {
      setError("已停止，本次草稿未计入正文或导出文件，可以重新生成。");
    }
  }

  const chapterActions = createNovelChapterActions({
    room,
    storage: { latest, storageVersion, backup, pendingBackup, update },
    ready,
    generating,
    input,
    plotDraft,
    draftIncomplete,
    start,
    createCompression,
    continueChapter,
    keepPlotDraft,
    setDraftIncomplete,
    setError,
    setPlotDraft,
    setPreview,
    setRewriteReady,
    getTools: () => toolCallsRef.current,
    confirm,
  });

  return {
    ...chapterActions,
    novel,
    lineage,
    stageHistoryContinuation: backup.stageHistory,
    isCurrentNovel: (source: Novel) => latest.current === source,
    missingLocal,
    syncReadFailed,
    conflictedPlot,
    update,
    updateLatest,
    updateChapterGoal,
    renameChapter,
    updateContext,
    ready,
    loadFailed,
    showQuickStarts,
    error: reconnecting
      ? "连接已断开，正在重连原生成任务…"
      : error || chapterHistoryError,
    syncPrompt,
    serverSynced,
    hasLocalBackup,
    saveToServer,
    syncFromServer,
    restoreLocalBackup,
    restoreBookVersion,
    draftBackupFailed,
    backupDraftText: backup.write,
    checkpointDraftBackup: backup.checkpoint,
    clearDraftBackup: backup.clear,
    saving,
    busy,
    compressing,
    compressionText,
    activePlotMode:
      busy && input.current && "plot" in input.current
        ? input.current.plot.mode
        : null,
    summarizingBackground:
      input.current?.task === "summary" &&
      (!("batch" in input.current) || Boolean(input.current.exportBackground)),
    preview,
    toolCalls,
    runPhase,
    historyError: chapterHistoryError,
    task,
    generationStopped,
    draftIncomplete,
    rewriteReady,
    plotDraft,
    editablePlotText:
      plotDraft && input.current && "plot" in input.current
        ? plotDraftEditableText(input.current.plot, plotDraft)
        : [],
    backgroundExport,
    checkpointCandidate: checkpointCandidate?.checkpoint,
    applyCheckpoint,
    discardCheckpoint,
    async importNovel(imported: ImportedNovel) {
      if (!ready || generating.current)
        throw new Error("正在生成或读取小说，请稍后再导入。");
      setError("");
      const next = createImportedNovel(room.config, imported);
      if (
        !(await update(next, {
          persistFirst: true,
          backupPrevious: true,
          versionLabel: "整本导入",
          expectedNovel: latest.current,
        }))
      ) {
        return null;
      }
      input.current = null;
      setPreview("");
      setGenerationStopped(false);
      setDraftIncomplete(false);
      setRewriteReady(false);
      return next.chapters[0].id;
    },
    generateBackground,
    compressContext,
    createFork,
    stop,
  };
}
