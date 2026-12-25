import type { RefObject } from "react";
import type { CreationRoom } from "@/lib/creation/model";
import type { NovelRunToolCall } from "@/lib/creation/novel-run-contract";
import type { ChapterTextRange } from "./chapter-text";
import {
  applyChapterContinuation,
  type Chapter,
  continuationIndex,
  firstChapterGoal,
  isChapterTargetValid,
  type Novel,
  rememberChapterBrief,
  replaceChapter,
  rewritePrompt,
} from "./model";
import type { NovelConfirmFn } from "./novel-confirm-dialog";
import { plotLineage } from "./novel-history-apply";
import {
  continuationHistoryCommit,
  rewriteHistoryCommit,
} from "./novel-history-commit";
import type { ChapterRun, Compression, NovelRun } from "./novel-run";
import {
  applyPlotDraft,
  type PlotDraft,
  type PlotMode,
  type PlotSelection,
  plotDraftEditableText,
  preparePlotEdit,
  replacePlotDraftText,
  splitPlotAtOffset,
} from "./plot-edit";
import { sanitizeThinkingTools } from "./thinking-history";
import type { useNovelStorage } from "./use-novel-storage";

export function createNovelChapterActions({
  room,
  storage,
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
  getTools,
  confirm,
}: {
  room: CreationRoom;
  storage: Pick<
    ReturnType<typeof useNovelStorage>,
    "latest" | "storageVersion" | "backup" | "pendingBackup" | "update"
  >;
  ready: boolean;
  generating: RefObject<boolean>;
  input: RefObject<NovelRun | null>;
  plotDraft: PlotDraft | null;
  draftIncomplete: boolean;
  start: (run: NovelRun, prompt: string) => void;
  createCompression: (novel: Novel, through: number) => Compression;
  continueChapter: (run: ChapterRun) => boolean;
  keepPlotDraft: (
    run: Extract<NovelRun, { plot: unknown }>,
    draft: PlotDraft,
    cutShort?: boolean,
  ) => void;
  setDraftIncomplete: (value: boolean) => void;
  setError: (value: string) => void;
  setPlotDraft: (value: PlotDraft | null) => void;
  setPreview: (value: string) => void;
  setRewriteReady: (value: boolean) => void;
  getTools: () => NovelRunToolCall[];
  confirm: NovelConfirmFn;
}) {
  const { latest, storageVersion, backup, pendingBackup, update } = storage;

  function generateChapter(
    chapter: Chapter,
    afterChapterId: string | null | undefined,
    onFirstText?: () => void,
    prefixText?: string,
  ) {
    if (!ready || generating.current || room.status === "ended") return false;
    setError("");
    const current = latest.current;
    if (!current.title.trim() || !isChapterTargetValid(current.words))
      return false;
    const index = continuationIndex(current, afterChapterId);
    if (index === null) {
      setError("找不到续写起点，请返回阅读页重新选择章节。");
      return false;
    }
    const brief = current.chapterGoal.trim();
    const draft = {
      chapter: {
        ...rememberChapterBrief(chapter, brief),
        targetWords: current.words,
      },
      afterChapterId,
      version: room.version,
    };
    const cleanedPrefix = prefixText?.trim() ? prefixText : undefined;
    if (
      !continueChapter({
        task: "chapter",
        compression: createCompression(current, index),
        draft,
        prefixText: cleanedPrefix,
        onFirstText,
      })
    )
      return false;
    backup.start(draft);
    if (cleanedPrefix) backup.write(cleanedPrefix);
    return true;
  }

  function startManualChapter(chapter: Chapter, afterChapterId: string | null) {
    backup.start({
      chapter,
      afterChapterId,
      version: room.version,
      manual: true,
    });
  }

  async function saveChapterContinuation(
    chapter: Chapter,
    afterChapterId: string | null | undefined,
  ) {
    const current = latest.current;
    const cached = backup.current();
    const generated =
      cached?.chapter.id === chapter.id && !cached.manual
        ? cached.chapter
        : null;
    const brief = generated ? generated.brief : chapter.brief;
    const stored = {
      ...rememberChapterBrief(chapter, brief),
      targetWords: generated?.targetWords ?? chapter.targetWords,
    };
    let next = applyChapterContinuation(current, stored, afterChapterId);
    if (!next) {
      if (
        !(await confirm({
          title: "原续写位置已不存在",
          description: "原续写位置已不存在。把这份草稿保存到书末？",
          confirmLabel: "保存到书末",
        }))
      ) {
        setError("原续写位置已不存在，草稿仍在。");
        return null;
      }
      next = applyChapterContinuation(current, stored, undefined);
      if (!next) return null;
    }
    const savedIndex = next.chapters.findIndex(({ id }) => id === stored.id);
    const afterId =
      savedIndex > 0
        ? (next.chapters[savedIndex - 1]?.id ?? null)
        : (afterChapterId ?? null);
    const commit = continuationHistoryCommit({
      chapter: stored,
      afterId,
      question: brief || cached?.historyCommit?.question,
      tools: cached?.historyCommit?.tools ?? getTools(),
      raw: cached?.text || stored.text,
      incomplete: cached?.historyCommit?.incomplete,
    });
    const goal = current.chapterGoal.trim();
    const clearGoal =
      goal &&
      (goal === brief ||
        (!current.chapters.length && goal === firstChapterGoal));
    if (
      !(await update(clearGoal ? { ...next, chapterGoal: "" } : next, {
        persistFirst: true,
        backupPrevious: Boolean(cached?.history),
        expectedNovel: current,
        archiveChapterId: chapter.id,
        historyCommit: commit,
      }))
    )
      return null;
    setDraftIncomplete(false);
    setError("");
    return next.chapters.find(({ id }) => id === chapter.id) ?? null;
  }

  function rewrite(
    chapterId: string,
    requirements: string,
    {
      range,
      compactContext = false,
      minimalContext = false,
      draftText,
      sourceDraftText,
    }: {
      range?: ChapterTextRange;
      compactContext?: boolean;
      minimalContext?: boolean;
      /** 连续润色时传入上一轮草稿。 */
      draftText?: string;
      /** 未保存的手动编辑草稿直接发起润色时，以此草稿为润色基线。 */
      sourceDraftText?: string;
    } = {},
  ) {
    if (!ready || generating.current || room.status === "ended") return false;
    const current = latest.current;
    try {
      let previousRewrite: Extract<
        NovelRun,
        { chapterId: string }
      >["previousRewrite"];
      let baseText: string | undefined;
      if (draftText !== undefined) {
        const prior = input.current;
        if (
          prior?.task !== "rewrite" ||
          "plot" in prior ||
          prior.chapterId !== chapterId ||
          prior.novel.chapters !== current.chapters ||
          prior.version !== room.version
        )
          throw new Error("原章节或世界设定已变更，请先保存当前草稿。");
        range = prior.range;
        baseText = prior.baseText;
        const base =
          prior.baseText ??
          current.chapters.find(({ id }) => id === chapterId)?.text;
        let text = draftText;
        if (range && base !== undefined) {
          const before = base.slice(0, range.start);
          const after = base.slice(range.end);
          if (
            draftText.length < before.length + after.length ||
            !draftText.startsWith(before) ||
            !draftText.endsWith(after)
          )
            throw new Error("选段外也有修改，请先保存当前草稿。");
          text = draftText.slice(
            before.length,
            draftText.length - after.length,
          );
        }
        if (!text.trim()) throw new Error("当前草稿没有可润色的内容。");
        previousRewrite = { requirements: prior.requirements, text };
      } else if (sourceDraftText !== undefined) {
        const savedText = current.chapters.find(
          ({ id }) => id === chapterId,
        )?.text;
        if (savedText !== undefined && sourceDraftText !== savedText) {
          baseText = sourceDraftText;
        }
      }
      const prompt = rewritePrompt(
        room.config,
        current,
        chapterId,
        requirements,
        range,
        compactContext,
        minimalContext,
        previousRewrite,
        baseText,
      );
      start(
        {
          task: "rewrite",
          chapterId,
          novel: current,
          version: room.version,
          range,
          baseText,
          requirements,
          previousRewrite,
        },
        prompt,
      );
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "无法生成重写草稿。");
      return false;
    }
  }

  function discardRewrite() {
    if (generating.current) return;
    const captured = input.current;
    if (captured && (captured.task === "rewrite" || "plot" in captured)) {
      input.current = null;
      setPreview("");
      setRewriteReady(false);
      setPlotDraft(null);
      pendingBackup.clear();
    }
    setDraftIncomplete(false);
    setError("");
  }

  async function saveChapterRewrite(chapter: Chapter) {
    const captured = input.current;
    const current = latest.current;
    if (generating.current || !chapter.text.trim()) return false;
    if (
      captured?.task !== "rewrite" ||
      "plot" in captured ||
      captured.chapterId !== chapter.id
    ) {
      setError("无法应用这份润色草稿。草稿仍在，可复制正文。");
      return false;
    }
    if (
      current.chapters !== captured.novel.chapters ||
      room.version !== captured.version ||
      room.status === "ended"
    ) {
      setError("小说或世界设定已变更，无法应用这份润色草稿。");
      return false;
    }
    const before = current.chapters.find(({ id }) => id === chapter.id);
    if (!before) {
      setError("无法应用这份润色草稿。草稿仍在，可复制正文。");
      return false;
    }
    const pending = pendingBackup.read();
    const staged =
      pending?.kind === "selection" && pending.chapterId === chapter.id
        ? pending.historyCommit
        : undefined;
    const saved = await update(replaceChapter(current, chapter), {
      persistFirst: true,
      backupPrevious: Boolean(current.checkpoint),
      expectedNovel: current,
      archiveChapterId: chapter.id,
      historyCommit: rewriteHistoryCommit({
        before,
        after: chapter,
        question: staged?.question ?? captured.requirements,
        range: captured.range,
        tools: staged?.tools ?? getTools(),
        raw: chapter.text,
        incomplete: staged?.incomplete ?? (draftIncomplete || undefined),
      }),
    });
    if (saved) discardRewrite();
    return saved;
  }

  function editPlot(
    ids: PlotSelection,
    mode: PlotMode,
    requirements: string,
    splitOffset?: number,
  ) {
    if (!ready || generating.current || room.status === "ended") return;
    const current = latest.current;
    try {
      const plot = preparePlotEdit(
        room.config,
        current,
        ids,
        mode,
        requirements,
        splitOffset !== undefined,
      );
      const run = {
        task: mode === "insert" ? "chapter" : "rewrite",
        plot,
        plotIds: ids,
        plotRequirements: requirements,
        novel: current,
        version: room.version,
        storageVersion: storageVersion.current ?? "legacy",
      } as const;
      if (splitOffset !== undefined && plot.mode === "split") {
        const draft = splitPlotAtOffset(plot, splitOffset);
        input.current = run;
        setError("");
        keepPlotDraft(run, draft);
        return;
      }
      start(run, plot.prompt);
    } catch (error) {
      setError(error instanceof Error ? error.message : "无法生成剧情草稿。");
    }
  }

  function stageHistoryPlot(
    source: Novel,
    ids: PlotSelection,
    draft: PlotDraft,
    requirements: string,
  ) {
    if (generating.current || source !== latest.current || pendingBackup.read())
      return false;
    const plot = preparePlotEdit(
      room.config,
      source,
      ids,
      draft.mode,
      requirements,
      draft.mode === "split",
    );
    const run = {
      task: "rewrite",
      plot,
      plotIds: ids,
      plotRequirements: requirements,
      novel: source,
      version: room.version,
      storageVersion: storageVersion.current ?? "legacy",
    } as const;
    input.current = run;
    keepPlotDraft(run, draft);
    return true;
  }

  function editPlotDraftText(index: number, text: string) {
    const run = input.current;
    if (!run || !("plot" in run) || !plotDraft || generating.current) return;
    keepPlotDraft(
      run,
      replacePlotDraftText(run.plot, plotDraft, index, text),
      draftIncomplete,
    );
  }

  async function applyPlot() {
    const captured = input.current;
    if (generating.current || !plotDraft || !captured || !("plot" in captured))
      return null;
    if (
      latest.current !== captured.novel ||
      captured.version !== room.version ||
      room.status === "ended"
    ) {
      setError("小说或世界设定已变更，请重新生成剧情草稿。");
      return null;
    }
    if (
      captured.plot.mode !== "split" &&
      plotDraftEditableText(captured.plot, plotDraft).some(
        (text) => !text.trim(),
      )
    ) {
      setError("请填写有效的草稿正文。");
      return null;
    }
    generating.current = true;
    try {
      const next = applyPlotDraft(captured.novel, captured.plot, plotDraft);
      const sources =
        captured.plot.mode === "merge" || captured.plot.mode === "split"
          ? captured.plot.range.chapters
          : [];
      if (
        !(await update(next, {
          persistFirst: true,
          backupPrevious: true,
          chapterLineage: plotLineage(sources, plotDraft),
          historyCommit: {
            label: {
              merge: "合并章节",
              split: "拆分章节",
              stitch: "剧情粘合",
              insert: "剧情插入",
            }[captured.plot.mode],
            operation: {
              kind: captured.plot.mode,
              beforeId:
                captured.plot.mode === "insert"
                  ? captured.plot.beforeId
                  : undefined,
            },
            question: captured.plotRequirements,
            tools: sanitizeThinkingTools(getTools()),
            sources:
              captured.plot.mode === "stitch"
                ? [captured.plot.pair.first, captured.plot.pair.second]
                : sources,
            results: plotDraft.chapters,
            raw: plotDraft.chapters.map((chapter) => chapter.text).join("\n\n"),
            incomplete: draftIncomplete || undefined,
          },
          expectedNovel: captured.novel,
        }))
      ) {
        return null;
      }
    } finally {
      generating.current = false;
    }
    discardRewrite();
    return plotDraft.chapters[captured.plot.mode === "split" ? 1 : 0].id;
  }

  return {
    generateChapter,
    startManualChapter,
    saveChapterContinuation,
    rewrite,
    discardRewrite,
    saveChapterRewrite,
    editPlot,
    editPlotDraftText,
    stageHistoryPlot,
    applyPlot,
  };
}
