"use client";

import {
  Alert,
  AlertDescription,
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleDescription,
  CollapsibleTitle,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Progress,
} from "@landing-page/design-system";
import { Download, Minimize2, Square } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { UnifiedMarkdown } from "@/components/ui/unified-markdown";
import type { CreationRoom } from "@/lib/creation/model";
import { FieldGroup, TextField } from "../fields";
import { downloadBackground } from "./background-controls";
import {
  defaultCompressionRate,
  maxCompressionPromptLength,
  maxCompressionRate,
  maxCompressionTarget,
  minCompressionRate,
  novelRequestBudget,
  novelRequestBytes,
} from "./context-compression";
import { chapterPrompt, createBackground, novelCheckpointCount } from "./model";
import { localActionHint, NovelActionButton } from "./novel-action-tooltip";
import { NovelWaitingDots } from "./novel-waiting-dots";
import type { useNovel } from "./use-novel";

const number = new Intl.NumberFormat("zh-CN");

export function ContextControls({
  room,
  writer,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  room: CreationRoom;
  writer: Pick<
    ReturnType<typeof useNovel>,
    | "novel"
    | "busy"
    | "error"
    | "compressing"
    | "compressionText"
    | "compressContext"
    | "generateBackground"
    | "stop"
    | "checkpointCandidate"
    | "applyCheckpoint"
    | "discardCheckpoint"
    | "saving"
  >;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const { novel } = writer;
  const config = room.config;
  const [rate, setRate] = useState(defaultCompressionRate);
  const [compressionPrompt, setCompressionPrompt] = useState("");
  const rateId = useId();
  const chapterCount = novel.chapters.length;
  const { characters, bytes } = useMemo(() => {
    if (!open) return { characters: 0, bytes: 0 };
    const prompt = chapterPrompt(config, novel, chapterCount);
    return {
      characters: prompt.length,
      bytes: novelRequestBytes(room.id, prompt, "chapter"),
    };
  }, [config, novel, chapterCount, open, room.id]);
  const archivedCount = novelCheckpointCount(novel);
  const summary = archivedCount ? novel.checkpoint?.summary : undefined;
  const canCompress = chapterCount > 0 && room.status !== "ended";
  const pending = writer.busy;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-creation-panel=""
        className="gap-0"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader className="shrink-0 border-b border-border pr-12">
          <DialogTitle>续写上下文</DialogTitle>
          <DialogDescription>书末续写</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs tabular-nums text-muted-foreground">
              {number.format(characters)} /{""}
              {number.format(novelRequestBudget.characters)} 字符 ·{""}
              {number.format(Math.round(bytes / 1024))} /{""}
              {novelRequestBudget.bytes / 1024} KiB
              {archivedCount ? `· 前 ${archivedCount} 章使用摘要` : ""}
            </p>
            <Progress
              aria-label="续写请求占用"
              value={Math.min(
                100,
                Math.max(
                  characters / novelRequestBudget.characters,
                  bytes / novelRequestBudget.bytes,
                ) * 100,
              )}
            />
          </div>
          {summary ? (
            <Collapsible>
              <CollapsibleTrigger variant="default">
                <CollapsibleTitle>摘要预览</CollapsibleTitle>
                <CollapsibleDescription>
                  前 {archivedCount} 章
                </CollapsibleDescription>
                <CollapsibleChevron />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-2.5 pt-3">
                <UnifiedMarkdown content={summary} />
              </CollapsibleContent>
            </Collapsible>
          ) : null}
          {writer.checkpointCandidate ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">待应用摘要</p>
              <UnifiedMarkdown content={writer.checkpointCandidate.summary} />
            </div>
          ) : null}
          {canCompress ? (
            <fieldset disabled={pending}>
              <FieldGroup>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={rateId} className="text-sm font-medium">
                      压缩率
                    </label>
                    <span className="text-sm tabular-nums">{rate}%</span>
                  </div>
                  <Input
                    id={rateId}
                    type="range"
                    min={minCompressionRate}
                    max={maxCompressionRate}
                    value={rate}
                    aria-valuetext={`${rate}%`}
                    onChange={(event) =>
                      setRate(event.currentTarget.valueAsNumber)
                    }
                    className="h-5 cursor-pointer border-0 px-0 py-0 accent-primary shadow-none dark:bg-transparent"
                  />
                  <p className="text-xs text-muted-foreground">
                    目标约为原文的 {100 - rate}%，最多 {maxCompressionTarget} 字
                  </p>
                </div>
                <TextField
                  label="压缩提示词（选填）"
                  value={compressionPrompt}
                  onChange={setCompressionPrompt}
                  maxLength={maxCompressionPromptLength}
                  multiline
                />
              </FieldGroup>
            </fieldset>
          ) : null}
          {writer.compressing ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {!writer.compressionText && <NovelWaitingDots />}
              正在压缩模型上下文…
            </div>
          ) : null}
          {writer.compressing && writer.compressionText && (
            <UnifiedMarkdown content={writer.compressionText} hasNextChunk />
          )}
          {writer.error ? (
            <Alert>
              <AlertDescription>{writer.error}</AlertDescription>
            </Alert>
          ) : null}
        </div>
        <DialogFooter className="shrink-0 border-t border-border sm:flex-row sm:items-center sm:justify-between">
          {!writer.compressing && !writer.checkpointCandidate ? (
            <NovelActionButton
              hint={
                summary && archivedCount === chapterCount
                  ? localActionHint(
                      "现有摘要已覆盖全书，直接导出为新书前情 TXT（不消耗模型）。",
                    )
                  : {
                      action: "总结已完成章节并导出为新书的前情背景文件。",
                      context:
                        "完整世界设定、书名和已完成章节（已有摘要覆盖的前文用摘要替代）。",
                    }
              }
              variant="ghost"
              size="sm"
              disabled={!canCompress || pending || !novel.title.trim()}
              onClick={() => {
                if (summary && archivedCount === chapterCount) {
                  downloadBackground(createBackground(config, novel, summary));
                  return;
                }
                onOpenChange(false);
                writer.generateBackground();
              }}
            >
              <Download data-icon="inline-start" />
              {summary && archivedCount === chapterCount
                ? "直接导出为新书前情"
                : "总结并导出新书前情"}
            </NovelActionButton>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            {writer.compressing ? (
              <NovelActionButton
                hint={localActionHint("停止当前压缩，不保存未完成的摘要。")}
                variant="outline"
                onClick={writer.stop}
              >
                <Square data-icon="inline-start" />
                停止压缩
              </NovelActionButton>
            ) : writer.checkpointCandidate ? (
              <>
                <NovelActionButton
                  hint={localActionHint("放弃新摘要。")}
                  variant="ghost"
                  disabled={writer.saving}
                  onClick={writer.discardCheckpoint}
                >
                  放弃摘要
                </NovelActionButton>
                <NovelActionButton
                  hint={localActionHint("采用新摘要供后续续写使用。")}
                  disabled={writer.saving}
                  onClick={() => void writer.applyCheckpoint()}
                >
                  应用摘要
                </NovelActionButton>
              </>
            ) : (
              <NovelActionButton
                hint={{
                  action: "分批生成供续写使用的剧情摘要，保留章节原文。",
                  context:
                    "完整世界设定、书名、已有摘要或导入背景、本批正文、摘要目标字数和压缩提示词。",
                }}
                variant="outline"
                disabled={!canCompress || pending}
                onClick={() => {
                  writer.compressContext({
                    rate,
                    instructions: compressionPrompt,
                  });
                }}
              >
                <Minimize2 data-icon="inline-start" />
                压缩上下文
              </NovelActionButton>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
