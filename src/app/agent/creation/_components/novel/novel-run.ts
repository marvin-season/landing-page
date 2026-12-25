import type { CreationConfig } from "@/lib/creation/model";
import type { RewriteTurn } from "@/lib/creation/novel-conversation";
import type { ChapterDraftBackup } from "./chapter-draft-backup";
import type { ChapterTextRange } from "./chapter-text";
import type {
  CompressionCursor,
  CompressionOptions,
  novelRequestBudget,
  planCompressionBatch,
} from "./context-compression";
import type { Chapter, Novel } from "./model";
import type { PlotMode, PlotSelection, preparePlotEdit } from "./plot-edit";

export type Compression = {
  novel: Novel;
  config: CreationConfig;
  through: number;
  cursor: CompressionCursor;
  budget: typeof novelRequestBudget;
  retries: number;
  options?: CompressionOptions;
};
export type ChapterRun = {
  task: "chapter";
  compression: Compression;
  draft: Omit<ChapterDraftBackup, "text" | "mode">;
  /** 截断草稿续接时，已写好的前半段正文。 */
  prefixText?: string;
  onFirstText?: () => void;
};
type CompressionRun = {
  task: "summary";
  compression: Compression;
  batch: NonNullable<ReturnType<typeof planCompressionBatch>>;
  continuation?: ChapterRun;
  exportBackground?: boolean;
};
export type NovelRun =
  | ChapterRun
  | { task: "summary"; config: CreationConfig; novel: Novel }
  | CompressionRun
  | {
      task: "rewrite" | "chapter";
      plot: ReturnType<typeof preparePlotEdit>;
      plotIds: PlotSelection;
      plotRequirements: string;
      novel: Novel;
      version: number;
      storageVersion?: string;
    }
  | {
      task: "rewrite";
      chapterId: string;
      novel: Novel;
      version: number;
      range?: ChapterTextRange;
      /** 若基于未保存的手动草稿发起润色，记录该草稿作为选段替换底稿。 */
      baseText?: string;
      /** 本次润色要求，供构思历史「问」侧回显。 */
      requirements?: string;
      previousRewrite?: RewriteTurn;
    };

export type RestoredNovelRun =
  | { kind: "chapter"; draft: ChapterRun["draft"] }
  | {
      kind: "rewrite";
      chapter: Chapter;
      range?: ChapterTextRange;
      baseText?: string;
    }
  | { kind: "plot"; mode: PlotMode; ids: PlotSelection; requirements: string };

function storedChapterRun({ onFirstText: _onFirstText, ...run }: ChapterRun) {
  return run;
}

export function storedNovelRun(run: NovelRun): NovelRun {
  if ("plot" in run || !("compression" in run)) return run;
  if (run.task === "chapter") return storedChapterRun(run);
  return {
    ...run,
    continuation: run.continuation && storedChapterRun(run.continuation),
  };
}

export function sourceNovel(run: NovelRun) {
  return "compression" in run ? run.compression.novel : run.novel;
}

export function rebindNovelRun(run: NovelRun, novel: Novel): NovelRun {
  if (!("compression" in run)) return { ...run, novel };
  const compression = { ...run.compression, novel };
  if (run.task === "chapter") return { ...run, compression };
  return {
    ...run,
    compression,
    continuation: run.continuation && { ...run.continuation, compression },
  };
}

export function editableNovelState({
  updatedAt: _updatedAt,
  syncedAt: _syncedAt,
  ...novel
}: Novel) {
  return JSON.stringify(novel);
}
