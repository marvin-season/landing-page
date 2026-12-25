"use client";

import { downloadText } from "@/lib/creation/client";
import type { ChapterDraftBackup } from "./chapter-draft-backup";
import { ChapterEditor } from "./chapter-editor";
import { readChapterEditorDraftRecord } from "./chapter-editor-drafts";
import {
  ChapterGenerationForm,
  type ChapterGenerationOptions,
} from "./chapter-generation-form";
import type { ChapterTextRange } from "./chapter-text";
import {
  exportNovelEpubBlob,
  exportNovelMarkdown,
} from "./export-novel-formats";
import { type Chapter, exportNovel, type Novel, replaceChapter } from "./model";
import { exportNovelWorkspace } from "./novel-workspace-snapshot";
import type { useNovel } from "./use-novel";

export type EditingChapterState = {
  chapter: Chapter;
  mode: "manual" | "chapter" | "rewrite";
  initialText?: string;
  afterChapterId?: string | null;
  rewriteRange?: ChapterTextRange;
  rewriteBaseText?: string;
  manualNext?: boolean;
  historySession?: string;
};

export function downloadNovelTxt(novel: Novel) {
  downloadText(
    `${novel.title.replace(/[\\/:*?"<>|]/g, "_") || "小说"}.txt`,
    exportNovel(novel),
    "text/plain;charset=utf-8",
  );
}

export function downloadNovelMarkdown(novel: Novel) {
  downloadText(
    `${novel.title.replace(/[\\/:*?"<>|]/g, "_") || "小说"}.md`,
    exportNovelMarkdown(novel),
    "text/markdown;charset=utf-8",
  );
}

export function downloadNovelEpub(novel: Novel) {
  downloadText(
    `${novel.title.replace(/[\\/:*?"<>|]/g, "_") || "小说"}.epub`,
    exportNovelEpubBlob(novel),
    "application/epub+zip",
  );
}

export function downloadNovelWorkspace(novel: Novel) {
  downloadText(
    `${novel.title.replace(/[\\/:*?"<>|]/g, "_") || "小说工作区"}.novel.json`,
    exportNovelWorkspace(novel),
    "application/json;charset=utf-8",
  );
}

export function downloadNovelDraftsTxt({
  novel,
  draftTexts,
  conflictedPlot,
  newChapterDraft,
}: {
  novel: Novel;
  draftTexts: ReadonlyMap<string, string>;
  conflictedPlot?: readonly { title: string; text: string }[] | null;
  newChapterDraft: ChapterDraftBackup | null;
}) {
  const drafts = Array.from(draftTexts, ([id, text]) => ({
    title:
      novel.chapters.find((item) => item.id === id)?.title ?? `原章节 ${id}`,
    text,
  }));
  drafts.push(...(conflictedPlot ?? []));
  if (newChapterDraft)
    drafts.push({
      title: newChapterDraft.chapter.title,
      text: newChapterDraft.text,
    });
  downloadText(
    `${novel.title.replace(/[\\/:*?"<>|]/g, "_")}-待确认草稿.txt`,
    drafts.map(({ title, text }) => `${title}\n\n${text}`).join("\n\n"),
    "text/plain;charset=utf-8",
  );
}

export function NovelEditingBridge({
  roomKey,
  editingChapter,
  novel,
  writer,
  ended,
  generationOptions,
  compactContext,
  minimalContext,
  rewriteRequirements,
  polishComposerRequest,
  onCompactContextChange,
  onMinimalContextChange,
  onRewriteRequirementsChange,
  onUpdateGenerationOptions,
  onUpdateWritingSkills,
  onHistoryBlockedChange,
  onRequestPolishComposer,
  onBeginChapterRewrite,
  onSetEditingChapter,
  onSetSelected,
  onSetNewChapterDraft,
  onSetAppliedRewrite,
  onSetReadingDuringGeneration,
  onResetPolishComposerRequest,
}: {
  roomKey: string;
  editingChapter: EditingChapterState;
  novel: Novel;
  writer: ReturnType<typeof useNovel>;
  ended: boolean;
  generationOptions: ChapterGenerationOptions;
  compactContext: boolean;
  minimalContext: boolean;
  rewriteRequirements: string;
  polishComposerRequest: number;
  onCompactContextChange: (checked: boolean) => void;
  onMinimalContextChange: (checked: boolean) => void;
  onRewriteRequirementsChange: (value: string) => void;
  onUpdateGenerationOptions: (options: ChapterGenerationOptions) => void;
  onUpdateWritingSkills: (skills: string[]) => void;
  onHistoryBlockedChange: (blocked: boolean) => void;
  onRequestPolishComposer: () => void;
  onBeginChapterRewrite: (
    chapterId: string,
    range?: ChapterTextRange,
    draftText?: string,
    sourceDraftText?: string,
  ) => boolean;
  onSetEditingChapter: (next: EditingChapterState | null) => void;
  onSetSelected: (id: string | null) => void;
  onSetNewChapterDraft: (next: ChapterDraftBackup | null) => void;
  onSetAppliedRewrite: (next: { chapterId: string; length: number }) => void;
  onSetReadingDuringGeneration: (reading: boolean) => void;
  onResetPolishComposerRequest: () => void;
}) {
  const {
    chapter: base,
    mode,
    initialText,
    afterChapterId,
    rewriteRange,
    rewriteBaseText,
    manualNext,
  } = editingChapter;

  return (
    <ChapterEditor
      key={JSON.stringify([roomKey, base.id, editingChapter.historySession])}
      roomKey={roomKey}
      base={base}
      chapters={novel.chapters}
      initialText={initialText}
      generation={
        mode === "chapter" && !manualNext
          ? {
              kind: mode,
              onGenerate: () => writer.generateChapter(base, afterChapterId),
              onResume: (existingText) =>
                writer.generateChapter(
                  base,
                  afterChapterId,
                  undefined,
                  existingText,
                ),
              renderForm: (props) => (
                <ChapterGenerationForm
                  {...props}
                  options={generationOptions}
                  skills={novel.skills}
                  submitLabel="重新生成"
                  onChange={onUpdateGenerationOptions}
                  onSkillsChange={onUpdateWritingSkills}
                />
              ),
            }
          : mode === "rewrite"
            ? {
                kind: mode,
                range: rewriteRange,
                baseText: rewriteBaseText,
              }
            : undefined
      }
      writer={writer}
      ended={ended}
      compactContext={compactContext}
      onCompactContextChange={onCompactContextChange}
      minimalContext={minimalContext}
      onMinimalContextChange={onMinimalContextChange}
      onHistoryBlockedChange={onHistoryBlockedChange}
      onSave={async (draft) => {
        if (mode === "chapter") {
          const saved = await writer.saveChapterContinuation(
            draft,
            afterChapterId,
          );
          if (!saved) return false;
          await writer.clearDraftBackup();
          onSetNewChapterDraft(null);
          onSetEditingChapter({ chapter: saved, mode: "manual" });
          onSetSelected(saved.id);
          return true;
        }
        const saved =
          mode === "rewrite"
            ? await writer.saveChapterRewrite(draft)
            : await writer.update(replaceChapter(novel, draft), {
                persistFirst: true,
                backupPrevious:
                  Boolean(novel.checkpoint) ||
                  Boolean(
                    (await readChapterEditorDraftRecord(roomKey, draft.id))
                      ?.history,
                  ),
                expectedNovel: novel,
                archiveChapterId: draft.id,
                versionLabel: `保存章节 · ${draft.title}`,
              });
        if (saved) {
          onSetEditingChapter({
            chapter: draft,
            mode: "manual",
            historySession: editingChapter.historySession,
          });
          if (mode === "rewrite" && !rewriteRange)
            onSetAppliedRewrite({
              chapterId: draft.id,
              length: draft.text.length,
            });
        }
        return saved;
      }}
      onSelectChapter={(id) => {
        const next = novel.chapters.find((item) => item.id === id);
        if (!next) return;
        writer.discardRewrite();
        onSetSelected(id);
        onSetEditingChapter({ chapter: next, mode: "manual" });
      }}
      onExit={async () => {
        if (writer.busy) {
          onSetReadingDuringGeneration(true);
          return;
        }
        if (mode === "chapter") {
          const pending = await writer.checkpointDraftBackup();
          if (pending === undefined) return;
          onSetNewChapterDraft(pending);
          onSetSelected(pending?.chapter.id ?? afterChapterId ?? null);
        }
        writer.discardRewrite();
        onResetPolishComposerRequest();
        onSetEditingChapter(null);
      }}
      rewriteRequirements={rewriteRequirements}
      onRewriteRequirementsChange={onRewriteRequirementsChange}
      skills={novel.skills}
      onSkillsChange={onUpdateWritingSkills}
      composerRequest={polishComposerRequest}
      onRequestComposer={onRequestPolishComposer}
      onBeginChapterRewrite={(range, draftText, sourceDraftText) =>
        onBeginChapterRewrite(base.id, range, draftText, sourceDraftText)
      }
      onDiscardRewrite={() => {
        writer.discardRewrite();
        onSetEditingChapter({ chapter: base, mode: "manual" });
      }}
    />
  );
}
