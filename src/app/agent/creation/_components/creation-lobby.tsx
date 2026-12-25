"use client";

import { SearchInput } from "@landing-page/biz-ui";
import {
  Alert,
  AlertDescription,
  Button,
  DsIcon,
  Spinner,
} from "@landing-page/design-system";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookMarked, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { creationRequest } from "@/lib/creation/client";
import type {
  CreationConfig,
  CreationPreset,
  CreationRoom,
  RoomListItem,
} from "@/lib/creation/model";
import { standaloneNovelConfig } from "@/lib/creation/standalone-novel-config";
import {
  type CreateWorkDraft,
  CreateWorkSheet,
  startCreateWork,
} from "./create-work-sheet";
import {
  CreationCard,
  CreationCardFooter,
  CreationGrid,
} from "./creation-card";
import { ImportNovelTemplateDialog } from "./import-novel-template-dialog";
import { BookVersionsDialog } from "./novel/book-versions-dialog";
import { createImportedNovel, type ImportedNovel } from "./novel/import-novel";
import { createNovel, type Novel } from "./novel/model";
import {
  NovelConfirmProvider,
  useNovelConfirm,
} from "./novel/novel-confirm-dialog";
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

export function CreationLobby(props: {
  defaultConfig?: CreationConfig;
  ownerId?: string;
}) {
  return (
    <NovelConfirmProvider>
      <CreationLobbyContent {...props} />
    </NovelConfirmProvider>
  );
}

function CreationLobbyContent({
  defaultConfig,
  ownerId,
}: {
  defaultConfig?: CreationConfig;
  ownerId?: string;
}) {
  const confirm = useNovelConfirm();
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
  const rooms = useQuery({
    queryKey: ["world-rooms"],
    queryFn: () => creationRequest<{ rooms: RoomListItem[] }>("rooms"),
  });
  const presets = useQuery({
    queryKey: ["world-presets"],
    queryFn: () => creationRequest<{ presets: CreationPreset[] }>("presets"),
  });
  const [localNovels, setLocalNovels] = useState<
    ReadonlyMap<
      string,
      {
        title: string;
        updatedAt?: number;
        chapterCount: number;
        totalWords: number;
      }
    >
  >(() => new Map());
  useEffect(() => {
    const ids = rooms.data?.rooms.map(({ id }) => id);
    if (!ids?.length) return;
    const subscription = observeNovelList(ids).subscribe({
      next: setLocalNovels,
      error: () => setLocalNovels(new Map()),
    });
    return () => subscription.unsubscribe();
  }, [rooms.data]);
  const savedRooms = useMemo(() => {
    const list = rooms.data?.rooms;
    if (!list) return list;
    return [...list].sort((a, b) => {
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
  }, [localNovels, rooms.data?.rooms]);

  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const visibleRooms = savedRooms?.filter((room) =>
    (localNovels.get(room.id)?.title || room.title)
      .toLocaleLowerCase()
      .includes(query),
  );

  const emptyShelf = savedRooms?.length === 0 && !rooms.error;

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
    const { room } = await creationRequest<{ room: CreationRoom }>(
      "rooms",
      "POST",
      config,
    );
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
        await creationRequest(`rooms/${room.id}`, "DELETE");
      } catch {
        void queryClient.invalidateQueries({ queryKey: ["world-rooms"] });
        throw new Error(
          "小说未能保存到本机，空作品也未能清理。请在作品列表删除空作品后重试。",
        );
      }
      throw new Error("小说未能保存到本机。请检查浏览器存储空间后重试。");
    }
    void queryClient.invalidateQueries({ queryKey: ["world-rooms"] });
    router.push(`/agent/creation/${room.id}`);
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
      !(await confirm({
        title: "彻底清除本机存档",
        description: `彻底清除《${book.title || "未命名小说"}》的本机存档？正文、所有版本、创作历史和草稿都将永久删除，无法撤销。服务器上的作品和 TXT 仍会保留。`,
        confirmLabel: "永久清除",
        destructive: true,
      }))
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
    if (
      !(await confirm({
        title: "删除云端作品",
        description:
          "删除这部作品的云端记录后将无法再从作品列表打开小说。本机已有的作品版本可从「本机存档」另存为新作品。请先导出需要保留的草稿。确定删除？",
        confirmLabel: "删除作品",
        destructive: true,
      }))
    )
      return;
    setPending(true);
    setError("");
    try {
      await creationRequest(`rooms/${room.id}`, "DELETE");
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
                <DsIcon name="plus" size="md" data-icon="inline-start" />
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
                        className="group h-12 min-w-0 flex-1 justify-start gap-3 rounded-md px-3"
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
                        <DsIcon
                          name="chevron-right"
                          size="md"
                          className="shrink-0 text-muted-foreground group-hover:text-(--board-ink)"
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        title="彻底清除本机存档"
                        data-creation-danger=""
                        aria-label={`彻底清除《${book.title || "未命名小说"}》的本机存档`}
                        disabled={actionsDisabled}
                        onClick={() => void purgeArchive(book)}
                      >
                        <DsIcon name="trash-2" size="md" />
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
            <SearchInput
              aria-label="搜索作品名称"
              placeholder="搜索作品名称…"
              clearLabel="清空搜索"
              containerClassName="w-56 max-w-full"
              className="h-8"
              value={search}
              onValueChange={setSearch}
            />
            <span className="ml-auto pr-2 text-xs text-muted-foreground">
              {rooms.isPending
                ? "正在读取存档…"
                : `${visibleRooms?.length ?? 0} 部作品`}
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
                <DsIcon name="plus" size="md" data-icon="inline-start" />
                {creatingBlank ? "正在创建…" : "新建第一部小说"}
              </Button>
            </NovelEmptyState>
          ) : null}
          {savedRooms?.length && !visibleRooms?.length ? (
            <p className="py-5 text-sm text-muted-foreground">
              没有找到匹配的作品。
            </p>
          ) : null}
          <CreationGrid>
            {!emptyShelf && !query && !rooms.isPending && !rooms.error ? (
              <CreationCard className="relative min-h-36 border-dashed bg-card">
                <Button
                  type="button"
                  variant="ghost"
                  className="absolute inset-0 size-full flex-col gap-2 rounded-lg"
                  disabled={actionsDisabled}
                  onClick={() => void createBlankNovel()}
                >
                  {creatingBlank ? (
                    <Spinner className="size-8" />
                  ) : (
                    <DsIcon name="plus" className="size-8" />
                  )}
                  {creatingBlank ? "正在创建…" : "新建空白小说"}
                </Button>
              </CreationCard>
            ) : null}
            {visibleRooms?.map((room) => {
              const local = localNovels.get(room.id);
              return (
                <CreationCard key={room.id}>
                  <div className="flex w-full items-start justify-between gap-2">
                    <h3 className="min-w-0 line-clamp-2 font-(family-name:--board-script) text-xl leading-snug">
                      <Link
                        href={`/agent/creation/${room.id}`}
                        className="after:absolute after:inset-0"
                      >
                        {local?.title || room.title}
                      </Link>
                    </h3>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="relative z-1 size-7 shrink-0 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      disabled={actionsDisabled}
                      onClick={(event) => {
                        event.stopPropagation();
                        void remove(room);
                      }}
                      data-creation-danger=""
                      aria-label={`删除${room.title}`}
                    >
                      <DsIcon name="trash-2" size="sm" />
                    </Button>
                  </div>
                  <div className="flex w-full items-center gap-2 text-xs text-muted-foreground">
                    <Users className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {room.characters.join("、")}
                    </span>
                  </div>
                  <CreationCardFooter>
                    {local && local.chapterCount > 0 ? (
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {local.chapterCount} 章 ·{" "}
                        {local.totalWords.toLocaleString("zh-CN")} 字
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground/75">
                        尚未开写
                      </span>
                    )}
                    <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                      {new Date(
                        Math.max(
                          Date.parse(room.updatedAt),
                          local?.updatedAt ?? 0,
                        ),
                      ).toLocaleDateString("zh-CN")}
                    </span>
                  </CreationCardFooter>
                </CreationCard>
              );
            })}
          </CreationGrid>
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
