"use client";

import {
  Alert,
  AlertDescription,
  Button,
  Input,
  Tag,
} from "@landing-page/design-system";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  BookMarked,
  ChevronRight,
  LoaderCircle,
  MessageSquare,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { worldRequest } from "@/lib/group-chat/client";
import type {
  RoomListItem,
  WorldConfig,
  WorldPreset,
  WorldRoom,
} from "@/lib/group-chat/model";
import { standaloneNovelConfig } from "@/lib/group-chat/standalone-novel-config";
import {
  type CreateWorkDraft,
  CreateWorkSheet,
  startCreateWork,
} from "./create-work-sheet";
import { ImportNovelTemplateDialog } from "./import-novel-template-dialog";
import { BookVersionsDialog } from "./novel/book-versions-dialog";
import { createImportedNovel, type ImportedNovel } from "./novel/import-novel";
import { createNovel, type Novel } from "./novel/model";
import {
  loadVersionedNovel,
  observeLocalBooks,
  readBookVersion,
} from "./novel/novel-local-store";
import { NovelEmptyState, NovelReadError } from "./novel/novel-state";
import {
  addNovelCopy,
  observeNovelList,
  purgeLocalBook,
} from "./novel/use-novel-storage";
import { WorldCard, WorldCardFooter, WorldGrid } from "./world-card";
import { WorldChoice } from "./world-choice";

const workFilters = [
  { value: "all", label: "全部" },
  { value: "script", label: "剧本" },
  { value: "novel", label: "小说" },
] as const;
type WorkFilter = (typeof workFilters)[number]["value"];

export function WorldLobby({
  defaultConfig,
  ownerId,
}: {
  defaultConfig?: WorldConfig;
  ownerId?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<CreateWorkDraft | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [creatingBlank, setCreatingBlank] = useState(false);
  const [openArchives, setOpenArchives] = useState(false);
  const [books, setBooks] = useState<{ key: string; title: string }[]>([]);
  const [archiveKey, setArchiveKey] = useState("");
  useEffect(() => {
    if (!ownerId || !openArchives) return;
    const sub = observeLocalBooks(ownerId).subscribe({
      next: setBooks,
      error: () => setError("无法读取本机小说存档。"),
    });
    return () => sub.unsubscribe();
  }, [ownerId, openArchives]);
  const actionsDisabled = pending || creatingBlank;
  const [workFilter, setWorkFilter] = useState<WorkFilter>("all");
  const rooms = useQuery({
    queryKey: ["world-rooms"],
    queryFn: () => worldRequest<{ rooms: RoomListItem[] }>("rooms"),
  });
  const presets = useQuery({
    queryKey: ["world-presets"],
    queryFn: () => worldRequest<{ presets: WorldPreset[] }>("presets"),
  });
  const [localNovels, setLocalNovels] = useState<
    ReadonlyMap<string, { title: string; updatedAt?: number }>
  >(() => new Map());
  useEffect(() => {
    const ids = rooms.data?.rooms
      .filter(({ kind }) => kind === "novel")
      .map(({ id }) => id);
    if (!ids?.length) return;
    const subscription = observeNovelList(ids).subscribe({
      next: setLocalNovels,
      error: () => setLocalNovels(new Map()),
    });
    return () => subscription.unsubscribe();
  }, [rooms.data]);
  const savedRooms = useMemo(() => {
    const filtered =
      workFilter === "all"
        ? rooms.data?.rooms
        : rooms.data?.rooms.filter((room) => room.kind === workFilter);
    if (!filtered) return filtered;
    return [...filtered].sort((a, b) => {
      const aTime = Math.max(
        Date.parse(a.updatedAt) || 0,
        localNovels.get(a.id)?.updatedAt ?? 0,
      );
      const bTime = Math.max(
        Date.parse(b.updatedAt) || 0,
        localNovels.get(b.id)?.updatedAt ?? 0,
      );
      return bTime - aTime;
    });
  }, [localNovels, rooms.data?.rooms, workFilter]);

  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const visibleRooms = savedRooms?.filter((room) =>
    (localNovels.get(room.id)?.title || room.title)
      .toLocaleLowerCase()
      .includes(query),
  );

  const emptyShelf =
    savedRooms?.length === 0 && workFilter !== "script" && !rooms.error;

  async function createStandaloneNovel(
    imported?: ImportedNovel,
    recovered?: Novel,
  ) {
    const config = standaloneNovelConfig(
      recovered?.title ?? imported?.title ?? "",
      {
        source: imported || recovered ? "import" : "blank",
      },
    );
    const novel =
      recovered ??
      (imported ? createImportedNovel(config, imported) : createNovel(config));
    const { room } = await worldRequest<{ room: WorldRoom }>("rooms", "POST", {
      ...config,
      kind: "novel",
    });
    try {
      await addNovelCopy(
        `${room.ownerId}:${room.id}`,
        {
          ...novel,
          ...(recovered ? { syncedAt: undefined } : {}),
          updatedAt: Date.now(),
        },
        { showQuickStarts: !imported && !recovered },
      );
    } catch {
      try {
        await worldRequest(`rooms/${room.id}`, "DELETE");
      } catch {
        void queryClient.invalidateQueries({ queryKey: ["world-rooms"] });
        throw new Error(
          "小说未能保存到本机，空作品也未能清理。请在作品列表删除空作品后重试。",
        );
      }
      throw new Error("小说未能保存到本机。请检查浏览器存储空间后重试。");
    }
    void queryClient.invalidateQueries({ queryKey: ["world-rooms"] });
    router.push(`/agent/worlds/${room.id}`);
  }

  async function createBlankNovel() {
    if (actionsDisabled) return;
    setError("");
    setCreatingBlank(true);
    try {
      await createStandaloneNovel();
    } catch (error) {
      setError(error instanceof Error ? error.message : "创建小说失败");
    } finally {
      setCreatingBlank(false);
    }
  }

  async function purgeArchive(book: { key: string; title: string }) {
    if (actionsDisabled || !ownerId || !book.key.startsWith(`${ownerId}:`))
      return;
    if (
      !window.confirm(
        `彻底清除《${book.title || "未命名小说"}》的本机存档？正文、所有版本、创作历史和草稿都将永久删除，无法撤销。服务器上的作品和 TXT 仍会保留。`,
      )
    )
      return;
    setPending(true);
    setError("");
    try {
      await purgeLocalBook(book.key);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "清除未完成，请重试。");
    } finally {
      setPending(false);
    }
  }

  async function remove(room: RoomListItem) {
    const message =
      room.kind === "novel"
        ? "删除这部作品的世界记录后将无法再从作品列表打开小说。本机已有的作品版本可从「本机存档」另存为新作品。请先导出需要保留的草稿。确定删除？"
        : "删除这个世界及其全部存档？此操作不能撤销。";
    if (!window.confirm(message)) return;
    setPending(true);
    setError("");
    try {
      await worldRequest(`rooms/${room.id}`, "DELETE");
      await rooms.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "删除失败");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <header className="flex min-h-10 flex-wrap items-center justify-between gap-3">
          <h1 className="font-(family-name:--board-script) text-4xl">
            我的作品
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {ownerId && (
              <Button
                variant="outline"
                onClick={() => setOpenArchives(!openArchives)}
              >
                <Archive className="size-4" />
                本机存档
              </Button>
            )}
            <ImportNovelTemplateDialog
              disabled={actionsDisabled}
              onImport={createStandaloneNovel}
            />
            {defaultConfig ? (
              <Button
                disabled={creatingBlank}
                onClick={() => setEditing(startCreateWork(defaultConfig))}
              >
                <Plus data-icon="inline-start" />
                创建作品
              </Button>
            ) : null}
          </div>
        </header>
        {ownerId && openArchives && (
          <section className="overflow-hidden rounded-xl border border-(--board-line) bg-background">
            <h2 className="border-b border-border/60 bg-muted/30 px-4 py-3 text-sm font-medium">
              本机小说存档
            </h2>
            <div className="grid max-h-72 gap-1 overflow-y-auto p-2 sm:grid-cols-2 lg:grid-cols-3">
              {books.length ? (
                books
                  .filter((book) => book.key.startsWith(`${ownerId}:`))
                  .map((book) => (
                    <div key={book.key} className="flex min-w-0 items-center">
                      <Button
                        variant="ghost"
                        className="group h-12 min-w-0 justify-start gap-3 rounded-md px-3 flex-1"
                        disabled={actionsDisabled}
                        onClick={async () => {
                          try {
                            await loadVersionedNovel(book.key, true);
                            setArchiveKey(book.key);
                          } catch {
                            setError("无法打开本机存档。");
                          }
                        }}
                      >
                        <BookMarked className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate text-left font-serif text-base">
                          {book.title || "未命名小说"}
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-(--board-ink)" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        title="彻底清除本机存档"
                        data-worlds-danger=""
                        aria-label={`彻底清除《${book.title || "未命名小说"}》的本机存档`}
                        disabled={actionsDisabled}
                        onClick={() => void purgeArchive(book)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  当前账号在此浏览器暂无小说存档。
                </p>
              )}
            </div>
          </section>
        )}
        {ownerId && archiveKey.startsWith(`${ownerId}:`) && (
          <BookVersionsDialog
            asCopy
            roomKey={archiveKey}
            disabled={actionsDisabled}
            onClose={() => setArchiveKey("")}
            onRestore={async (number) => {
              const { novel } = await readBookVersion(archiveKey, number);
              await createStandaloneNovel(undefined, novel);
            }}
          />
        )}
        {error || presets.error ? (
          <Alert className="text-destructive">
            <AlertDescription>
              {error || presets.error?.message}
            </AlertDescription>
          </Alert>
        ) : null}
        <section>
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-(--board-line) bg-card p-2 shadow-sm">
            <div
              role="group"
              aria-label="作品类型"
              className="flex items-center gap-1"
            >
              {workFilters.map(({ value, label }) => (
                <WorldChoice
                  key={value}
                  selected={workFilter === value}
                  onSelect={() => setWorkFilter(value)}
                >
                  {label}
                </WorldChoice>
              ))}
            </div>
            <Input
              type="search"
              aria-label="搜索作品名称"
              placeholder="搜索作品名称…"
              className="h-8 w-44 max-w-full sm:ml-auto"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <span className="pr-2 text-xs text-muted-foreground">
              {rooms.isPending
                ? "正在读取存档…"
                : `${visibleRooms?.length ?? 0} 个存档`}
            </span>
          </div>
          {rooms.error && (
            <NovelReadError
              title="作品列表读取失败"
              message={rooms.error.message}
              retrying={rooms.isFetching}
              onRetry={() => void rooms.refetch()}
            />
          )}
          {emptyShelf ? (
            <NovelEmptyState
              title="书架还是空的"
              description="从一本空白小说开始，或导入已有书稿继续写作。"
            >
              <Button
                disabled={actionsDisabled}
                onClick={() => void createBlankNovel()}
              >
                <Plus data-icon="inline-start" />
                {creatingBlank ? "正在创建…" : "新建第一部小说"}
              </Button>
            </NovelEmptyState>
          ) : (
            workFilter === "script" &&
            savedRooms?.length === 0 && (
              <p className="py-4 text-sm leading-5 text-muted-foreground">
                还没有剧本。
              </p>
            )
          )}
          {savedRooms?.length && !visibleRooms?.length ? (
            <p className="py-5 text-sm text-muted-foreground">
              没有找到匹配的作品。
            </p>
          ) : null}
          <WorldGrid>
            {workFilter !== "script" &&
            !emptyShelf &&
            !query &&
            !rooms.isPending &&
            !rooms.error ? (
              <WorldCard className="relative min-h-36 border-dashed bg-card">
                <Button
                  type="button"
                  variant="ghost"
                  className="absolute inset-0 size-full flex-col gap-2 rounded-lg"
                  disabled={actionsDisabled}
                  onClick={() => void createBlankNovel()}
                >
                  {creatingBlank ? (
                    <LoaderCircle className="size-8 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <Plus className="size-8" strokeWidth={1.75} />
                  )}
                  {creatingBlank ? "正在创建…" : "新建空白小说"}
                </Button>
              </WorldCard>
            ) : null}
            {visibleRooms?.map((room) => (
              <WorldCard key={room.id}>
                <div className="flex w-full items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <h3 className="min-w-0 line-clamp-2 font-(family-name:--board-script) text-xl leading-snug">
                      <Link
                        href={`/agent/worlds/${room.id}`}
                        className="after:absolute after:inset-0"
                      >
                        {localNovels.get(room.id)?.title || room.title}
                      </Link>
                    </h3>
                    <Tag size="compact" className="shrink-0">
                      {room.kind === "novel" ? "小说" : "剧本"}
                    </Tag>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="relative z-1 size-7 shrink-0 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    disabled={actionsDisabled}
                    onClick={(event) => {
                      event.stopPropagation();
                      void remove(room);
                    }}
                    data-worlds-danger=""
                    aria-label={`删除${room.title}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <div className="flex w-full items-center gap-2 text-xs text-muted-foreground">
                  <Users />
                  <span className="truncate">{room.characters.join("、")}</span>
                </div>
                <WorldCardFooter>
                  {room.kind === "script" ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MessageSquare className="size-3.5" />
                      {room.messageCount} 条消息
                    </span>
                  ) : null}
                  <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                    {new Date(
                      Math.max(
                        Date.parse(room.updatedAt),
                        localNovels.get(room.id)?.updatedAt ?? 0,
                      ),
                    ).toLocaleDateString("zh-CN")}
                  </span>
                </WorldCardFooter>
              </WorldCard>
            ))}
          </WorldGrid>
        </section>
      </div>
      <CreateWorkSheet
        editing={editing}
        setEditing={setEditing}
        presets={presets.data?.presets}
      />
    </>
  );
}
