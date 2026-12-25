"use client";

import { toast } from "@landing-page/design-system";
import { LoaderCircle } from "lucide-react";
import { createElement, useEffect, useRef } from "react";

import type { useNovel } from "./use-novel";

export function visibleBackgroundTask(
  writer: Pick<
    ReturnType<typeof useNovel>,
    | "activePlotMode"
    | "plotDraft"
    | "compressing"
    | "task"
    | "summarizingBackground"
    | "checkpointCandidate"
    | "busy"
  >,
  {
    plotOpen,
    contextOpen,
    isEditing,
    chapterTitle,
  }: {
    plotOpen: boolean;
    contextOpen: boolean;
    isEditing: boolean;
    chapterTitle?: string;
  },
) {
  if (chapterTitle) return { view: "editor", title: chapterTitle };
  if (isEditing || plotOpen || contextOpen) return;
  if (writer.activePlotMode || writer.plotDraft)
    return { view: "plot", title: "剧情整理" };
  const compressing =
    writer.compressing &&
    writer.task === "summary" &&
    !writer.summarizingBackground;
  if (compressing || (!writer.busy && writer.checkpointCandidate))
    return { view: "context", title: "上下文摘要" };
}

export function useNovelNotifications({
  roomKey,
  generationTitle,
  generating,
  onOpenGeneration,
  serverSynced,
}: {
  roomKey: string;
  generationTitle: string | null;
  generating: boolean;
  onOpenGeneration: () => void;
  serverSynced: boolean;
}) {
  const generationId = `novel-generation:${roomKey}`;
  const syncId = `novel-sync:${roomKey}`;
  const generationDismissed = useRef(false);

  useEffect(() => {
    if (generating || generationTitle === null) {
      generationDismissed.current = false;
    }
    if (generationTitle === null) {
      toast.dismiss(generationId);
      return;
    }
    if (generationDismissed.current) return;
    toast(generating ? "正在生成" : "查看生成结果", {
      id: generationId,
      duration: Infinity,
      closeButton: !generating,
      dismissible: !generating,
      description: generationTitle,
      icon: generating
        ? createElement(LoaderCircle, {
            className: "animate-spin motion-reduce:animate-none",
          })
        : null,
      action: {
        label: generating ? "查看进度" : "打开草稿",
        onClick: (event) => {
          event.preventDefault();
          onOpenGeneration();
        },
      },
      onDismiss: () => {
        generationDismissed.current = true;
      },
    });
  }, [generating, generationId, generationTitle, onOpenGeneration]);

  useEffect(() => {
    if (serverSynced) {
      toast.success("数据已同步", {
        id: syncId,
        duration: 3000,
        closeButton: true,
      });
    } else {
      toast.dismiss(syncId);
    }
  }, [serverSynced, syncId]);

  useEffect(
    () => () => {
      toast.dismiss(generationId);
      toast.dismiss(syncId);
    },
    [generationId, syncId],
  );
  return generationTitle === null
    ? undefined
    : {
        label: generating ? "查看进度" : "打开草稿",
        onSelect: onOpenGeneration,
      };
}
