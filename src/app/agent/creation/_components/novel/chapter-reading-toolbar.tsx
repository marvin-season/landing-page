import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DsIcon,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import {
  Combine,
  Ellipsis,
  ListOrdered,
  PenLine,
  Sparkles,
  Square,
  Type,
} from "lucide-react";
import { type RefObject, useRef } from "react";
import { ChapterIndex, type ChapterIndexEntry } from "./chapter-index";
import {
  type Chapter,
  chapterLengthShortfall,
  formatChapterLength,
} from "./model";
import {
  localActionHint,
  NovelActionButton,
  stopGenerationHint,
} from "./novel-action-tooltip";
import {
  defaultNovelTypography,
  type NovelTypography,
} from "./novel-typography";

export function ChapterReadingToolbar({
  chapter,
  chapterEntries,
  chapterId,
  readingIndex,
  thinking,
  showingNewDraft,
  hasDraft,
  switchLocked,
  actionsLocked,
  plotLocked,
  deleteLocked,
  menuTrigger,
  typography,
  onTypographyChange,
  onOpenSearch,
  onOpenOutline,
  onSelectChapter,
  onStop,
  onEditChapter,
  onOpenPlot,
  onOpenReview,
  onDeleteChapter,
}: {
  chapter: Chapter | undefined;
  chapterEntries: ChapterIndexEntry[];
  chapterId: string;
  readingIndex: number;
  thinking: boolean;
  showingNewDraft: boolean;
  hasDraft: boolean;
  switchLocked: boolean;
  actionsLocked: boolean;
  plotLocked: boolean;
  deleteLocked: boolean;
  menuTrigger: RefObject<HTMLButtonElement | null>;
  typography: NovelTypography;
  onTypographyChange: (patch: Partial<NovelTypography>) => void;
  onOpenSearch: () => void;
  onOpenOutline: () => void;
  onSelectChapter: (id: string) => void;
  onStop: () => void;
  onEditChapter: (chapter: Chapter) => void;
  onOpenPlot: () => void;
  onOpenReview: () => void;
  onDeleteChapter: () => void;
}) {
  const openPlotAfterMenuClose = useRef(false);
  const openReviewAfterMenuClose = useRef(false);
  const progressPercent =
    chapterEntries.length > 0 && readingIndex >= 0
      ? Math.round(((readingIndex + 1) / chapterEntries.length) * 100)
      : 0;
  return (
    <div className="sticky top-0 z-10 overflow-hidden rounded-xl border border-(--board-line) bg-card/90 shadow-sm backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-2">
        <ChapterIndex
          chapters={chapterEntries}
          value={chapterId}
          disabled={switchLocked}
          onSelect={onSelectChapter}
        />
        {chapter && !thinking && !showingNewDraft ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums">
            <span
              className={cn(
                chapterLengthShortfall(
                  chapter.text.length,
                  chapter.targetWords ?? "",
                )
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-muted-foreground",
              )}
            >
              {formatChapterLength(
                chapter.text.length,
                chapter.targetWords ?? "",
              )}
            </span>
            {hasDraft ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 rounded-full bg-destructive"
                />
                草稿未同步，点击「编辑本章」进入
              </span>
            ) : null}
          </div>
        ) : null}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {chapter && !thinking && !showingNewDraft ? (
            <>
              <NovelActionButton
                hint={localActionHint("拖拽调整章节顺序与规划未来分章细纲。")}
                type="button"
                size="icon"
                variant="ghost"
                className="size-9"
                aria-label="目录与分章细纲"
                onClick={onOpenOutline}
              >
                <ListOrdered className="size-4" />
              </NovelActionButton>
              <NovelActionButton
                hint={localActionHint(
                  "跨全部章节查找与批量替换（Cmd/Ctrl + Shift + F）。",
                )}
                type="button"
                size="icon"
                variant="ghost"
                className="size-9"
                aria-label="全文查找与替换"
                onClick={onOpenSearch}
              >
                <DsIcon name="search" size="md" />
              </NovelActionButton>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-9"
                    aria-label="阅读排版设置"
                    title="阅读排版设置"
                  >
                    <Type className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  data-creation-menu=""
                  align="end"
                  className="w-56 p-2"
                >
                  <DropdownMenuLabel className="px-1.5 py-1 text-xs font-normal text-muted-foreground">
                    阅读与编辑排版
                  </DropdownMenuLabel>
                  <div className="flex flex-col gap-2.5 p-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        字号
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ["sm", "小"],
                            ["md", "标准"],
                            ["lg", "大"],
                          ] as const
                        ).map(([value, label]) => (
                          <Button
                            key={value}
                            type="button"
                            size="sm"
                            variant={
                              typography.size === value ? "soft" : "ghost"
                            }
                            aria-pressed={typography.size === value}
                            className="h-7 px-2 text-xs"
                            onClick={() => onTypographyChange({ size: value })}
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        行距
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ["normal", "适中"],
                            ["relaxed", "舒展"],
                          ] as const
                        ).map(([value, label]) => (
                          <Button
                            key={value}
                            type="button"
                            size="sm"
                            variant={
                              typography.leading === value ? "soft" : "ghost"
                            }
                            aria-pressed={typography.leading === value}
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              onTypographyChange({ leading: value })
                            }
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        字体
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ["book", "书卷"],
                            ["sans", "无衬线"],
                          ] as const
                        ).map(([value, label]) => (
                          <Button
                            key={value}
                            type="button"
                            size="sm"
                            variant={
                              typography.font === value ? "soft" : "ghost"
                            }
                            aria-pressed={typography.font === value}
                            className="h-7 px-2 text-xs"
                            onClick={() => onTypographyChange({ font: value })}
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                    </div>
                    {typography.size !== defaultNovelTypography.size ||
                    typography.leading !== defaultNovelTypography.leading ||
                    typography.font !== defaultNovelTypography.font ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="text"
                        className="h-7 justify-end px-1 text-xs text-muted-foreground"
                        onClick={() =>
                          onTypographyChange(defaultNovelTypography)
                        }
                      >
                        恢复默认排版
                      </Button>
                    ) : null}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}
          {thinking ? (
            <NovelActionButton
              hint={stopGenerationHint}
              size="sm"
              variant="outline"
              className="h-9"
              onClick={onStop}
            >
              <Square data-icon="inline-start" />
              停止生成
            </NovelActionButton>
          ) : chapter && !showingNewDraft ? (
            <>
              <NovelActionButton
                hint={localActionHint("打开本章编辑器，并恢复已有的本机草稿。")}
                size="sm"
                variant="outline"
                className="h-9"
                disabled={actionsLocked}
                onClick={() => onEditChapter(chapter)}
              >
                <PenLine data-icon="inline-start" />
                编辑本章
              </NovelActionButton>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    ref={menuTrigger}
                    size="sm"
                    variant="ghost"
                    className="h-9"
                    disabled={actionsLocked}
                  >
                    <Ellipsis data-icon="inline-start" />
                    章节操作
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  data-creation-menu=""
                  align="end"
                  className="min-w-44"
                  onCloseAutoFocus={(event) => {
                    if (openPlotAfterMenuClose.current) {
                      openPlotAfterMenuClose.current = false;
                      event.preventDefault();
                      onOpenPlot();
                      return;
                    }
                    if (openReviewAfterMenuClose.current) {
                      openReviewAfterMenuClose.current = false;
                      event.preventDefault();
                      onOpenReview();
                    }
                  }}
                >
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={plotLocked}
                      onSelect={() => {
                        openReviewAfterMenuClose.current = true;
                      }}
                    >
                      <Sparkles />
                      本章审稿体检
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={plotLocked}
                      onSelect={() => {
                        openPlotAfterMenuClose.current = true;
                      }}
                    >
                      <Combine />
                      剧情整理
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={deleteLocked}
                      onSelect={onDeleteChapter}
                    >
                      <DsIcon name="trash-2" size="md" />
                      删除本章
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}
        </div>
      </div>
      {progressPercent > 0 ? (
        <div aria-hidden className="h-0.5 w-full bg-border/40">
          <div
            className="h-full bg-primary/45 transition-[width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
