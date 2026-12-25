import type { CreationConfig } from "@/lib/creation/model";
import type { ChapterTextRange } from "./chapter-text";
import type { Novel, NovelTask } from "./model";
import type { PendingResultBackup } from "./pending-result-backup";
import {
  type PlotDraft,
  type PlotSelection,
  preparePlotEdit,
} from "./plot-edit";

export const incompleteNovelDraftNotice =
  "输出未写完，已保留在可编辑草稿中。可继续编辑后应用，或缩减要求后重新生成。";

export type RestoredPendingRun =
  | {
      task: "rewrite";
      chapterId: string;
      novel: Novel;
      version: number;
      range?: ChapterTextRange;
      baseText?: string;
      requirements?: string;
    }
  | {
      task: "rewrite" | "chapter";
      plot: ReturnType<typeof preparePlotEdit>;
      plotIds: PlotSelection;
      plotRequirements: string;
      novel: Novel;
      version: number;
      storageVersion?: string;
    };

export type RestoredPendingState = {
  run: RestoredPendingRun;
  task: NovelTask;
  preview: string;
  plotDraft: PlotDraft | null;
  incomplete: boolean;
  notice: string;
};

export function restorePendingResult(
  pending: PendingResultBackup,
  novel: Novel,
  config: CreationConfig,
  storageVersion?: string,
  roomVersion?: number,
): RestoredPendingState | null {
  if (roomVersion !== undefined && roomVersion !== pending.version) return null;
  if (pending.kind === "selection") {
    const chapter = novel.chapters.find(({ id }) => id === pending.chapterId);
    const { range } = pending;
    const expectedSavedText = pending.savedText ?? pending.baseText;
    const rangeBaseText = pending.baseText;
    if (
      !chapter ||
      chapter.text !== expectedSavedText ||
      (range &&
        (range.end > rangeBaseText.length ||
          range.start >= range.end ||
          !rangeBaseText.slice(range.start, range.end).trim()))
    )
      return null;
    return {
      run: {
        task: "rewrite",
        chapterId: pending.chapterId,
        novel,
        version: pending.version,
        range: pending.range,
        baseText:
          pending.savedText !== undefined ? pending.baseText : undefined,
        requirements: pending.historyCommit?.question,
      },
      task: "rewrite",
      preview: pending.preview,
      plotDraft: null,
      incomplete: Boolean(pending.incomplete),
      notice: pending.incomplete ? incompleteNovelDraftNotice : "",
    };
  }
  if (
    pending.mode !== "split" &&
    (!pending.storageVersion || pending.storageVersion !== storageVersion)
  )
    return null;
  try {
    const plot = preparePlotEdit(
      config,
      novel,
      pending.ids,
      pending.mode,
      pending.requirements,
      pending.mode === "split",
    );
    if (plot.mode === "split") {
      const original = plot.range.chapters[0];
      const [first, second] = pending.draft.chapters;
      if (
        pending.draft.mode !== "split" ||
        first?.id !== original.id ||
        !first.text.trim() ||
        !second?.text.trim() ||
        first.text + second.text !== original.text
      )
        return null;
    }
    return {
      run: {
        task: pending.mode === "insert" ? "chapter" : "rewrite",
        plot,
        plotIds: pending.ids,
        plotRequirements: pending.requirements,
        novel,
        version: pending.version,
        storageVersion: pending.storageVersion,
      },
      task: pending.mode === "insert" ? "chapter" : "rewrite",
      preview: "",
      plotDraft: pending.draft,
      incomplete: Boolean(pending.incomplete),
      notice: pending.incomplete ? incompleteNovelDraftNotice : "",
    };
  } catch {
    return null;
  }
}
