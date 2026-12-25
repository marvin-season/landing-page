"use client";

import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/zh-cn";
import { Button, DsIcon, Input, Spinner } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLinkStatus } from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useTRPC } from "@/lib/trpc";
import { SidebarListLink } from "./sidebar-list-link";

dayjs.extend(relativeTime);
dayjs.locale("zh-cn");

function HistoryLinkStatus({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();

  if (!pending) return children;

  return (
    <span className="flex items-center gap-1 text-primary" role="status">
      <Spinner size="sm" aria-hidden="true" />
      <span>打开中…</span>
    </span>
  );
}

export function useCreateThread(onCreated?: () => void) {
  const router = useRouter();
  const trpc = useTRPC();

  return useMutation({
    ...trpc.thread.create.mutationOptions(),
    onSuccess: (data) => {
      const threadId = data.thread?.id;
      if (threadId) {
        onCreated?.();
        router.push(`/agent/${threadId}`);
      }
    },
  });
}

export function ThreadListContent({
  onItemClick,
  className,
}: {
  onItemClick?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const trpc = useTRPC();
  const params = useParams();
  const threadId = typeof params.threadId === "string" ? params.threadId : null;
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const {
    data: threads = [],
    isLoading: loading,
    error: listError,
    refetch,
  } = useQuery(trpc.thread.list.queryOptions());

  const createMutation = useCreateThread(() => {
    refetch();
    onItemClick?.();
  });

  const handleNewChat = useCallback(() => {
    createMutation.mutate(undefined);
  }, [createMutation]);

  const updateMutation = useMutation({
    ...trpc.thread.update.mutationOptions(),
    onSuccess: () => {
      setEditing(null);
      setEditTitle("");
      refetch();
    },
  });

  const deleteMutation = useMutation({
    ...trpc.thread.delete.mutationOptions(),
    onSuccess: (_, variables) => {
      if (editing === variables.threadId) {
        setEditing(null);
        setEditTitle("");
      }
      refetch();
      if (threadId === variables.threadId) {
        onItemClick?.();
        router.push("/agent");
      }
    },
  });

  const handleRename = useCallback(
    (id: string) => {
      const t = editTitle.trim();
      if (!t) return;
      updateMutation.mutate({ threadId: id, title: t });
    },
    [editTitle, updateMutation],
  );

  const handleDelete = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      deleteMutation.mutate({ threadId: id });
    },
    [deleteMutation],
  );

  const error =
    listError?.message ??
    createMutation.error?.message ??
    updateMutation.error?.message ??
    deleteMutation.error?.message ??
    null;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div className="shrink-0 p-2">
        <Button
          className="w-full justify-center gap-2"
          onClick={handleNewChat}
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? (
            <Spinner size="md" />
          ) : (
            <DsIcon name="plus" size="md" />
          )}
          新建对话
        </Button>
      </div>

      {error && (
        <div className="mx-3 mb-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-2">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Spinner size="md" />
            加载中…
          </div>
        ) : threads.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">
            暂无会话
          </div>
        ) : (
          <ul className="space-y-0.5">
            {threads.map((t) => (
              <li key={t.id}>
                {editing === t.id ? (
                  <div
                    className="flex items-center gap-1 rounded-lg bg-muted px-1.5 py-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="会话标题"
                      className="h-8 flex-1 text-sm"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(t.id);
                        if (e.key === "Escape") {
                          setEditing(null);
                          setEditTitle("");
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => handleRename(t.id)}
                      disabled={
                        (updateMutation.isPending &&
                          updateMutation.variables?.threadId === t.id) ||
                        !editTitle.trim()
                      }
                    >
                      {updateMutation.isPending &&
                      updateMutation.variables?.threadId === t.id ? (
                        <Spinner size="sm" />
                      ) : (
                        "保存"
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2"
                      onClick={() => {
                        setEditing(null);
                        setEditTitle("");
                      }}
                    >
                      取消
                    </Button>
                  </div>
                ) : (
                  <SidebarListLink
                    href={`/agent/${t.id}`}
                    onClick={onItemClick}
                    active={threadId === t.id}
                    className="group flex items-center gap-2"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      <span className="block truncate leading-5">
                        {t.title ?? "新对话"}
                      </span>
                      <span className="block text-[11px] font-normal leading-4 text-muted-foreground">
                        <HistoryLinkStatus>
                          {dayjs(t.updatedAt).fromNow()}
                        </HistoryLinkStatus>
                      </span>
                    </span>
                    <div
                      className={cn(
                        "flex shrink-0 items-center gap-0.5 transition-opacity",
                        threadId === t.id
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
                      )}
                    >
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        onClick={(e) => {
                          e.preventDefault();
                          setEditing(t.id);
                          setEditTitle(t.title ?? "");
                        }}
                        aria-label="重命名"
                      >
                        <DsIcon name="pencil" size="sm" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={(e) => handleDelete(t.id, e)}
                        disabled={
                          deleteMutation.isPending &&
                          deleteMutation.variables?.threadId === t.id
                        }
                        aria-label="删除"
                      >
                        {deleteMutation.isPending &&
                        deleteMutation.variables?.threadId === t.id ? (
                          <Spinner size="sm" />
                        ) : (
                          <DsIcon name="trash-2" size="sm" />
                        )}
                      </Button>
                    </div>
                  </SidebarListLink>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
