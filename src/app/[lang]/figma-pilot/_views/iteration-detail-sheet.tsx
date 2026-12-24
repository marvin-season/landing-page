"use client";

import {
  Button,
  Progress,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Tag,
} from "@landing-page/design-system";
import { ArrowRight, ExternalLink } from "lucide-react";
import type { IterationStage, IterationTask } from "../_types";

interface IterationDetailSheetProps {
  task: IterationTask | null;
  isAdvancing: boolean;
  onClose: () => void;
  onAdvanceStage: (taskId: string) => void;
}

const STAGE_LABELS: Record<IterationStage, string> = {
  figma_design: "1. Figma 视觉设计",
  ai_generated: "2. AI 视图已出码",
  logic_wired: "3. 业务逻辑已接入",
  ready_for_qa: "4. 待产品验收",
};

const NEXT_STAGE_LABELS: Partial<Record<IterationStage, string>> = {
  figma_design: "推进至 AI 视图已出码",
  ai_generated: "推进至业务逻辑已接入",
  logic_wired: "推进至待产品验收",
};

export function IterationDetailSheet({
  task,
  isAdvancing,
  onClose,
  onAdvanceStage,
}: IterationDetailSheetProps) {
  const nextLabel = task ? NEXT_STAGE_LABELS[task.stage] : undefined;

  return (
    <Sheet
      open={Boolean(task)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        {task ? (
          <>
            <SheetHeader className="border-b border-border px-6 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">{task.id}</span>
                <Tag size="compact">{STAGE_LABELS[task.stage]}</Tag>
              </div>
              <SheetTitle className="mt-1 text-base leading-snug break-words">
                {task.title}
              </SheetTitle>
              <SheetDescription className="break-all">
                模块：{task.moduleName} · 负责人：{task.owner}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-6 px-6 py-5">
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    Figma Design Token 覆盖率
                  </span>
                  <span className="font-semibold text-foreground">
                    {task.tokenCoverage}%
                  </span>
                </div>
                <Progress value={task.tokenCoverage} />
                <p className="text-xs text-muted-foreground">
                  命中 @landing-page/design-system 映射组件 {task.componentHits}{" "}
                  处 · 独立 UI 返工轮次 {task.uiReviewRounds} 轮
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="text-xs font-medium text-muted-foreground">
                  Figma 源节点链接
                </h3>
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed break-all text-foreground">
                  <a
                    href={task.figmaNodeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-start gap-1.5 text-primary hover:underline"
                  >
                    <span>{task.figmaNodeUrl}</span>
                    <ExternalLink className="mt-0.5 size-3.5 shrink-0" />
                  </a>
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="text-xs font-medium text-muted-foreground">
                  迭代说明与验收边界
                </h3>
                <p className="text-sm leading-relaxed break-words text-foreground">
                  {task.notes}
                </p>
              </section>

              <section className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                <span>最近更新</span>
                <span>{task.updatedAt}</span>
              </section>
            </div>

            <SheetFooter className="border-t border-border px-6 py-4">
              {nextLabel ? (
                <Button
                  variant="default"
                  size="md"
                  className="w-full"
                  disabled={isAdvancing}
                  onClick={() => onAdvanceStage(task.id)}
                >
                  <span>{isAdvancing ? "状态更新中..." : nextLabel}</span>
                  <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button
                  variant="soft"
                  size="md"
                  className="w-full"
                  onClick={onClose}
                >
                  已进入产品验收阶段
                </Button>
              )}
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
