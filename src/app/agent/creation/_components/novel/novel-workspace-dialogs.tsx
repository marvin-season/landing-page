"use client";

import type { RefObject } from "react";
import type { CreationRoom } from "@/lib/creation/model";
import { ChapterReviewDialog } from "./chapter-review-dialog";
import { ContextControls } from "./context-controls";
import type { Chapter, Novel, PlannedChapter } from "./model";
import { NovelOutlineDialog } from "./novel-outline-dialog";
import { NovelSearchDialog } from "./novel-search-dialog";
import { StoryBibleSyncDialog } from "./story-bible-sync-dialog";
import type { useNovel } from "./use-novel";

export function NovelWorkspaceDialogs({
  room,
  novel,
  writer,
  draftChapterIds,
  chapterActionsLocked,
  hasNewChapterDraft,
  ended,
  fileMenuTrigger,
  contextOpen,
  onContextOpenChange,
  searchOpen,
  onSearchOpenChange,
  outlineOpen,
  onOutlineOpenChange,
  reviewOpen,
  onReviewOpenChange,
  reviewChapter,
  reviewChapterIndex,
  onApplyReviewSuggestion,
  storyBibleOpen,
  onStoryBibleOpenChange,
  onSelectChapter,
  onUsePlanForNext,
  onRoomUpdated,
}: {
  room: CreationRoom;
  novel: Novel;
  writer: ReturnType<typeof useNovel>;
  draftChapterIds: ReadonlySet<string>;
  chapterActionsLocked: boolean;
  hasNewChapterDraft: boolean;
  ended: boolean;
  fileMenuTrigger: RefObject<HTMLButtonElement | null>;
  contextOpen: boolean;
  onContextOpenChange: (open: boolean) => void;
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean) => void;
  outlineOpen: boolean;
  onOutlineOpenChange: (open: boolean) => void;
  reviewOpen: boolean;
  onReviewOpenChange: (open: boolean) => void;
  reviewChapter: Chapter | undefined;
  reviewChapterIndex: number;
  onApplyReviewSuggestion: (chapter: Chapter, suggestion: string) => void;
  storyBibleOpen: boolean;
  onStoryBibleOpenChange: (open: boolean) => void;
  onSelectChapter: (chapterId: string) => void;
  onUsePlanForNext: (plan: PlannedChapter) => void;
  onRoomUpdated?: (room: CreationRoom) => void;
}) {
  const locked = chapterActionsLocked || hasNewChapterDraft;
  return (
    <>
      <ContextControls
        room={room}
        writer={writer}
        open={contextOpen}
        onOpenChange={onContextOpenChange}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          fileMenuTrigger.current?.focus();
        }}
      />
      <NovelSearchDialog
        open={searchOpen}
        onOpenChange={onSearchOpenChange}
        novel={novel}
        draftChapterIds={draftChapterIds}
        disabled={locked}
        onSelectChapter={onSelectChapter}
        onReplace={(next, versionLabel) =>
          writer.update(next, {
            persistFirst: true,
            backupPrevious: true,
            expectedNovel: novel,
            versionLabel,
          })
        }
      />
      <NovelOutlineDialog
        open={outlineOpen}
        onOpenChange={onOutlineOpenChange}
        room={room}
        novel={novel}
        disabled={locked}
        ended={ended}
        onSelectChapter={onSelectChapter}
        onApplyReorder={(next) =>
          writer.update(next, {
            persistFirst: true,
            backupPrevious: true,
            expectedNovel: novel,
            versionLabel: "调整章节顺序",
          })
        }
        onSavePlannedChapters={(plannedChapters) =>
          writer.update(
            { ...novel, plannedChapters },
            {
              persistFirst: true,
              touch: false,
              expectedNovel: novel,
              versionLabel: "更新分章细纲",
            },
          )
        }
        onUsePlanForNext={onUsePlanForNext}
      />
      <ChapterReviewDialog
        open={reviewOpen}
        onOpenChange={onReviewOpenChange}
        room={room}
        novel={novel}
        chapter={reviewChapter}
        chapterIndex={reviewChapterIndex}
        disabled={chapterActionsLocked || ended}
        onApplySuggestion={onApplyReviewSuggestion}
      />
      <StoryBibleSyncDialog
        open={storyBibleOpen}
        onOpenChange={onStoryBibleOpenChange}
        room={room}
        novel={novel}
        disabled={chapterActionsLocked || ended}
        onRoomUpdated={onRoomUpdated}
      />
    </>
  );
}
