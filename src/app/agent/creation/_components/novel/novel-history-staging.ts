import type { RefObject } from "react";
import type { ChapterDraftBackup } from "./chapter-draft-backup";
import {
  readChapterEditorDraftRecord,
  stageChapterHistoryDraft,
} from "./chapter-editor-drafts";
import type { Novel } from "./model";
import type { EditingChapterState } from "./novel-editing-bridge";
import { canStageHistoryPlan, type HistoryPlan } from "./novel-history-apply";
import type { PlotMode, PlotSelection } from "./plot-edit";
import type { useNovel } from "./use-novel";

export async function stageNovelHistoryDraft({
  roomKey,
  roomVersion,
  source,
  plan,
  question,
  writer,
  chapterActionsLocked,
  ended,
  editorHasDraft,
  newChapterDraft,
  readingPanel,
  readingScroll,
  setEditingChapter,
  setNewChapterDraft,
  setPlotRestore,
  setPlotOpen,
  setSelected,
  setAppliedRewrite,
  setReadingDuringGeneration,
}: {
  roomKey: string;
  roomVersion: number;
  source: Novel;
  plan: HistoryPlan;
  question: string;
  writer: ReturnType<typeof useNovel>;
  chapterActionsLocked: boolean;
  ended: boolean;
  editorHasDraft: boolean;
  newChapterDraft: ChapterDraftBackup | null;
  readingPanel: RefObject<HTMLDivElement | null>;
  readingScroll: RefObject<number | null>;
  setEditingChapter: (next: EditingChapterState | null) => void;
  setNewChapterDraft: (next: ChapterDraftBackup | null) => void;
  setPlotRestore: (
    next: { mode: PlotMode; ids: PlotSelection; requirements: string } | null,
  ) => void;
  setPlotOpen: (open: boolean) => void;
  setSelected: (id: string | null) => void;
  setAppliedRewrite: (
    next: { chapterId: string; length: number } | undefined,
  ) => void;
  setReadingDuringGeneration: (reading: boolean) => void;
}) {
  if (chapterActionsLocked || ended || !writer.isCurrentNovel(source))
    throw new Error("当前无法打开这份草稿。请等当前操作结束或更新预览。");
  if (editorHasDraft || writer.rewriteReady)
    throw new Error("请先处理当前编辑器或剧情整理里的草稿。");
  if (!canStageHistoryPlan(source, plan))
    throw new Error("这份草稿无法应用到当前位置。");
  const { before, after, index } = plan;
  if (readingPanel.current)
    readingScroll.current = readingPanel.current.scrollTop;
  const result = after[0];
  if (plan.plotMode) {
    const existing = await Promise.all(
      before.map(({ id }) => readChapterEditorDraftRecord(roomKey, id)),
    );
    if (existing.some((draft, i) => draft && draft.text !== before[i].text))
      throw new Error("涉及的章节中有本机草稿，请先处理。");
    const mode = plan.plotMode;
    const ids = before.map(({ id }) => id);
    const requirements = question.trim();
    if (
      !writer.stageHistoryPlot(
        source,
        ids,
        { mode, chapters: after },
        requirements,
      )
    )
      throw new Error("正文已改动，或已有待应用的剧情草稿。");
    setEditingChapter(null);
    setPlotRestore({ mode, ids, requirements });
    setPlotOpen(true);
    return;
  }
  if (!before.length) {
    if (newChapterDraft) throw new Error("请先处理已有的新章草稿。");
    const afterChapterId = source.chapters[index - 1]?.id ?? null;
    const draft = await writer.stageHistoryContinuation({
      chapter: { ...result, text: "" },
      afterChapterId,
      text: result.text,
      version: roomVersion,
    });
    if (!draft) throw new Error("请先处理已有的新章草稿。");
    setNewChapterDraft(draft);
    setEditingChapter({
      chapter: draft.chapter,
      mode: "chapter",
      afterChapterId,
      initialText: draft.text,
      manualNext: true,
    });
  } else {
    const base = before[0];
    if (base.text === result.text) throw new Error("当前正文已经是这个结果。");
    if (
      !(await stageChapterHistoryDraft(
        roomKey,
        base.id,
        base.text,
        result.text,
      ))
    )
      throw new Error("目标章节已有本机草稿，请先处理。");
    setEditingChapter({
      chapter: base,
      mode: "manual",
      initialText: result.text,
      historySession: crypto.randomUUID(),
    });
  }
  setSelected(result.id);
  setAppliedRewrite(undefined);
  setPlotOpen(false);
  setPlotRestore(null);
  setReadingDuringGeneration(false);
}
