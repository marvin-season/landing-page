"use client";

import { DsIcon, SelectItem, Spinner } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { GitCompareArrows, PencilLine, Square } from "lucide-react";
import { CreationSelect } from "../creation-select";
import { type Chapter, maxChapterLength } from "./model";
import {
  localActionHint,
  NovelActionButton,
  stopGenerationHint,
} from "./novel-action-tooltip";
import { NovelThinkingHistoryButton } from "./thinking-history-panel";

export function ChapterEditorHeader({
  base,
  chapters,
  isNewChapter,
  isRewrite,
  hasGeneration,
  writerBusy,
  editorBusy,
  saving,
  ended,
  dirty,
  showDiff,
  canReturnWhileGenerating,
  draftWriting,
  draftWriteFailed,
  statusError,
  statusLabel,
  visibleLength,
  selectedLength,
  exceedsSoftLimit,
  cannotSave,
  onExit,
  onSelectChapter,
  onDiscardDraft,
  onStopGeneration,
  onToggleDiff,
  onSave,
}: {
  base: Chapter;
  chapters: readonly Chapter[];
  isNewChapter: boolean;
  isRewrite: boolean;
  hasGeneration: boolean;
  writerBusy: boolean;
  editorBusy: boolean;
  saving: boolean;
  ended: boolean;
  dirty: boolean;
  showDiff: boolean;
  canReturnWhileGenerating: boolean;
  draftWriting: boolean;
  draftWriteFailed: boolean;
  statusError: boolean;
  statusLabel: string;
  visibleLength: number;
  selectedLength?: number;
  exceedsSoftLimit: boolean;
  cannotSave: boolean;
  onExit: () => void | Promise<void>;
  onSelectChapter: (id: string) => void;
  onDiscardDraft: () => void;
  onStopGeneration: () => void;
  onToggleDiff: (next: boolean) => void;
  onSave: () => void;
}) {
  return (
    <div className="sticky top-0 z-10 mx-3 mt-2 flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-(--board-line) bg-card/90 px-3 py-2 shadow-sm backdrop-blur-md">
      <div className="flex min-w-0 max-w-full items-center gap-2">
        <NovelActionButton
          hint={localActionHint(
            canReturnWhileGenerating
              ? "返回阅读页，继续生成。"
              : "返回阅读页，保留本机草稿。",
          )}
          size="sm"
          variant="ghost"
          className="shrink-0"
          disabled={
            saving ||
            (!canReturnWhileGenerating && (editorBusy || draftWriting))
          }
          onClick={() => void onExit()}
        >
          <DsIcon name="arrow-left" size="md" data-icon="inline-start" />
          返回阅读
        </NovelActionButton>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <CreationSelect
            label="章节目录"
            size="sm"
            className="max-w-md"
            value={base.id}
            disabled={
              isNewChapter ||
              draftWriting ||
              (dirty && draftWriteFailed) ||
              saving ||
              editorBusy
            }
            title={draftWriteFailed ? "草稿未能保存到本机" : undefined}
            onValueChange={onSelectChapter}
          >
            {isNewChapter ? (
              <SelectItem value={base.id}>{base.title}（新章）</SelectItem>
            ) : null}
            {chapters.map((chapter, index) => (
              <SelectItem key={chapter.id} value={chapter.id}>
                {chapter.title || `第${index + 1}章`}
              </SelectItem>
            ))}
          </CreationSelect>
        </div>
        <span
          role="status"
          className={cn(
            "min-w-12 shrink-0 whitespace-nowrap text-xs text-muted-foreground",
            statusError && "text-destructive",
          )}
        >
          {statusLabel}
        </span>
        <div className="flex min-w-0 items-center gap-2 text-xs tabular-nums">
          {hasGeneration && editorBusy ? <Spinner size="sm" /> : null}
          <span
            className={cn(
              "whitespace-nowrap text-muted-foreground",
              exceedsSoftLimit && "text-amber-600 dark:text-amber-400",
            )}
            title={
              exceedsSoftLimit
                ? `已超过建议上限 ${maxChapterLength} 字，仍可保存`
                : undefined
            }
          >
            {visibleLength.toLocaleString("zh-CN")} /{" "}
            {maxChapterLength.toLocaleString("zh-CN")} 字
          </span>
          {selectedLength ? (
            <span className="whitespace-nowrap rounded-md bg-(--board-selected) px-1.5 py-0.5 font-medium text-(--board-ink)">
              已选 {selectedLength.toLocaleString("zh-CN")} 字
            </span>
          ) : null}
        </div>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {!hasGeneration && !ended ? <NovelThinkingHistoryButton /> : null}
        {!isNewChapter && (dirty || isRewrite) ? (
          <NovelActionButton
            hint={localActionHint("恢复已保存的正文。")}
            size="sm"
            variant="ghost"
            disabled={editorBusy || saving || draftWriting}
            onClick={onDiscardDraft}
          >
            {dirty ? "放弃草稿" : "返回编辑"}
          </NovelActionButton>
        ) : null}
        {hasGeneration && writerBusy ? (
          <NovelActionButton
            hint={stopGenerationHint}
            type="button"
            size="sm"
            variant="outline"
            onClick={onStopGeneration}
          >
            <Square data-icon="inline-start" />
            停止生成
          </NovelActionButton>
        ) : null}
        {showDiff ? (
          <NovelActionButton
            hint={localActionHint("关闭对比，继续编辑草稿。")}
            size="sm"
            variant="outline"
            disabled={editorBusy || saving}
            onClick={() => onToggleDiff(false)}
          >
            <PencilLine data-icon="inline-start" />
            返回编辑
          </NovelActionButton>
        ) : (
          <NovelActionButton
            hint={localActionHint("对比已保存正文和当前草稿。")}
            size="sm"
            variant="outline"
            disabled={!dirty || editorBusy || saving}
            onClick={() => onToggleDiff(true)}
          >
            <GitCompareArrows data-icon="inline-start" />
            查看修改
          </NovelActionButton>
        )}
        <NovelActionButton
          hint={localActionHint(
            isNewChapter
              ? "保存草稿并加入章节目录（Cmd/Ctrl + S）。"
              : "将草稿保存为章节正文（Cmd/Ctrl + S）。",
          )}
          size="sm"
          disabled={cannotSave}
          onClick={onSave}
        >
          <DsIcon name="save" size="md" data-icon="inline-start" />
          {hasGeneration ? "应用草稿" : "保存章节"}
        </NovelActionButton>
      </div>
    </div>
  );
}
