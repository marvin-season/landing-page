"use client";

import {
  Alert,
  AlertDescription,
  Button,
  Collapsible,
  CollapsibleContent,
} from "@landing-page/design-system";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { confirmAgentNavigation } from "@/app/agent/_components/use-unsaved-navigation";
import { BrandStatusPage } from "@/components/brand-status-page";
import { creationRequest } from "@/lib/creation/client";
import type {
  CreationConfig,
  CreationPreset,
  CreationRoom,
} from "@/lib/creation/model";
import {
  isStandaloneNovelPlaceholder,
  novelSettingsHintKey,
} from "@/lib/creation/standalone-novel-config";
import { creationWorksPath } from "@/lib/creation-paths";
import { CreationRoomSkeleton } from "../creation-room-skeleton";
import { ChapterPromptReuseProvider } from "../novel/chapter-prompt-reuse";
import type { NovelWritingContext } from "../novel/model";
import { NovelConfirmProvider } from "../novel/novel-confirm-dialog";
import { type NovelContextBridge, NovelPanel } from "../novel/novel-panel";
import { NovelThinkingHistoryProvider } from "../novel/thinking-history-context";
import { useCreationRoom } from "../use-creation-room";
import { ArchiveActions } from "./archive-actions";
import { CreationNotes, CreationNotesSheet } from "./creation-notes";
import { RoomHeader } from "./room-header";
import { SettingsSheet } from "./settings-sheet";

export function CreationRoomView({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [notes, setNotes] = useState(false);
  const [notesSidebarOpen, setNotesSidebarOpen] = useState(false);
  const [editing, setEditing] = useState<CreationConfig | null>(null);
  const [copying, setCopying] = useState(false);
  const [presets, setPresets] = useState<CreationPreset[]>([]);
  const [actionPending, setActionPending] = useState(false);
  const [novelBusy, setNovelBusy] = useState(false);
  const [novelChapterStatus, setNovelChapterStatus] = useState<{
    count: number;
    totalWords: number;
    saving: boolean;
  } | null>(null);
  const [novelEditing, setNovelEditing] = useState(false);
  const [novelFileToolbar, setNovelFileToolbar] =
    useState<HTMLDivElement | null>(null);
  const [atContentTop, setAtContentTop] = useState(true);
  // Hysteresis so the room header does not snap at scrollTop === 0.
  const onContentScrollTop = useCallback((scrollTop: number) => {
    setAtContentTop((open) => (open ? scrollTop <= 28 : scrollTop <= 4));
  }, []);
  const [novelContext, setNovelContext] = useState<NovelWritingContext | null>(
    null,
  );
  const [novelSettled, setNovelSettled] = useState(false);
  const [canRenameNovel, setCanRenameNovel] = useState(false);
  const [settingsHintDismissed, setSettingsHintDismissed] = useState(true);
  const saveNovelContext = useRef<NovelContextBridge["save"] | null>(null);
  const onNovelContext = useCallback((value: NovelContextBridge | null) => {
    saveNovelContext.current = value?.save ?? null;
    setNovelSettled(value?.settled ?? false);
    setCanRenameNovel(value?.canRename ?? false);
    setNovelContext((current) => {
      const next = value?.context ?? null;
      if (
        current &&
        next &&
        current.title === next.title &&
        current.style === next.style &&
        current.outline === next.outline &&
        (current.skills ?? []).join("\0") === (next.skills ?? []).join("\0")
      )
        return current;
      return next;
    });
  }, []);
  const chat = useCreationRoom(roomId);
  const { room } = chat;
  useEffect(() => {
    if (!room) {
      setSettingsHintDismissed(true);
      return;
    }
    if (room.sourceTemplateId || !isStandaloneNovelPlaceholder(room.config)) {
      setSettingsHintDismissed(true);
      return;
    }
    try {
      setSettingsHintDismissed(
        window.localStorage.getItem(novelSettingsHintKey(room.id)) === "1",
      );
    } catch {
      setSettingsHintDismissed(false);
    }
  }, [room]);
  function dismissSettingsHint() {
    if (!room) return;
    setSettingsHintDismissed(true);
    try {
      window.localStorage.setItem(novelSettingsHintKey(room.id), "1");
    } catch {
      /* ignore quota / private mode */
    }
  }
  async function action(work: () => Promise<void>) {
    setActionPending(true);
    chat.setError("");
    try {
      await work();
    } catch (e) {
      chat.setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setActionPending(false);
    }
  }
  if (!room) {
    if (chat.loadError) {
      return (
        <BrandStatusPage
          className="min-h-full"
          eyebrow="404"
          title="作品不见了"
          description="这部作品不存在、被删了，或当前账号看不到。回列表看看别的吧。"
          detail={<p className="wrap-break-word">{chat.loadError}</p>}
          actions={
            <Button asChild>
              <Link href={creationWorksPath}>返回我的作品</Link>
            </Button>
          }
        />
      );
    }
    return <CreationRoomSkeleton showHeader />;
  }
  const loaded = room;
  const ended = loaded.status === "ended";
  async function edit(copy = false) {
    setCopying(copy);
    setEditing(structuredClone(loaded.config));
    try {
      setPresets(
        (await creationRequest<{ presets: CreationPreset[] }>("presets"))
          .presets,
      );
    } catch {
      /* Configuration can still be edited without preset discovery. */
    }
  }
  function copyConfig() {
    setCopying(true);
    setEditing(structuredClone(loaded.config));
  }
  async function renameNovel(title: string) {
    const save = saveNovelContext.current;
    if (!save || !canRenameNovel || actionPending) return false;
    setActionPending(true);
    try {
      return await save({ title });
    } finally {
      setActionPending(false);
    }
  }
  return (
    <NovelConfirmProvider>
      <ChapterPromptReuseProvider>
        <NovelThinkingHistoryProvider>
          <div className="flex h-full min-h-0 flex-col text-foreground">
            {!editing && !novelEditing ? (
              <Collapsible open={atContentTop} className="shrink-0">
                <CollapsibleContent
                  variant="collapse"
                  inert={!atContentTop}
                  className="duration-340! ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  <RoomHeader
                    title={novelContext?.title ?? loaded.config.title}
                    onRename={renameNovel}
                    renameDisabled={!canRenameNovel || actionPending}
                    running={novelBusy}
                    ended={ended}
                    phase={novelBusy ? "正在创作章节…" : ""}
                    reason={
                      novelChapterStatus
                        ? `已完成 ${novelChapterStatus.count} 章${novelChapterStatus.totalWords > 0 ? ` · ${novelChapterStatus.totalWords.toLocaleString("zh-CN")} 字` : ""}${novelChapterStatus.saving ? " · 正在保存…" : ""}`
                        : "章节创作"
                    }
                    actionPending={actionPending}
                    onOpenNotes={() => setNotes(true)}
                    notesSidebarOpen={notesSidebarOpen}
                    onToggleNotesSidebar={() =>
                      setNotesSidebarOpen((open) => !open)
                    }
                    onEdit={() => void edit()}
                    fileToolbarRef={setNovelFileToolbar}
                  />
                </CollapsibleContent>
              </Collapsible>
            ) : null}
            {!editing &&
            !settingsHintDismissed &&
            !room.sourceTemplateId &&
            isStandaloneNovelPlaceholder(loaded.config) ? (
              <div className="mx-auto w-full max-w-5xl px-5 pt-1 sm:px-8 xl:max-w-7xl">
                <Alert className="mx-auto max-w-2xl rounded-(--board-paper-radius) border-(--board-line) bg-card px-4 py-3 sm:px-5 xl:max-w-4xl">
                  <AlertDescription className="flex flex-col items-start gap-2 leading-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <span>
                      {novelChapterStatus?.count
                        ? "当前使用默认设定，可以完善背景与角色，或从正文更新。"
                        : "当前使用默认设定，可以直接写第一章，也可以先完善背景与角色。"}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={novelBusy || actionPending}
                        onClick={() => void edit()}
                      >
                        去设定
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={dismissSettingsHint}
                      >
                        知道了
                      </Button>
                    </span>
                  </AlertDescription>
                </Alert>
              </div>
            ) : null}
            {chat.error ? (
              <Alert>
                <AlertDescription>{chat.error}</AlertDescription>
              </Alert>
            ) : null}
            <div className="flex min-h-0 flex-1">
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <div
                  className="relative isolate flex min-h-0 flex-1 flex-col"
                  inert={actionPending}
                >
                  <NovelPanel
                    key={room.id}
                    room={room}
                    fileToolbar={novelFileToolbar}
                    onBusyChange={setNovelBusy}
                    onEditingChange={setNovelEditing}
                    onScrollTopChange={onContentScrollTop}
                    onChapterStatus={setNovelChapterStatus}
                    onContext={onNovelContext}
                    onRoomUpdated={chat.setRoom}
                  />
                </div>
              </div>
              {notesSidebarOpen ? (
                <aside className="my-3 mr-3 hidden w-72 shrink-0 overflow-y-auto rounded-xl border border-(--board-line) bg-card px-4 py-5 shadow-sm xl:block">
                  <CreationNotes room={room} />
                </aside>
              ) : null}
            </div>
            <CreationNotesSheet
              open={notes}
              room={room}
              onOpenChange={setNotes}
            />
            <SettingsSheet
              room={room}
              ended={ended}
              editing={editing}
              copying={copying}
              presets={presets}
              archive={
                <ArchiveActions
                  room={room}
                  ended={ended}
                  pending={actionPending}
                  onPending={action}
                  onCopy={copyConfig}
                  onEnded={(next) => {
                    chat.setRoom(next);
                    setEditing(null);
                  }}
                />
              }
              includeNovelContext={!copying}
              novelContext={novelContext}
              novelContextReady={novelSettled}
              onOpenChange={(open) => {
                if (!open) setEditing(null);
              }}
              onSave={async (config, writingContext) => {
                if (copying) {
                  if (!confirmAgentNavigation()) return;
                  const data = await creationRequest<{ room: CreationRoom }>(
                    "rooms",
                    "POST",
                    config,
                  );
                  router.push(`/agent/creation/${data.room.id}`);
                } else {
                  const previousContext = novelContext;
                  if (writingContext) {
                    const saved =
                      await saveNovelContext.current?.(writingContext);
                    if (!saved) throw new Error("小说设定未能保存到本机。");
                  }
                  try {
                    const data = await creationRequest<{ room: CreationRoom }>(
                      `rooms/${loaded.id}`,
                      "PATCH",
                      {
                        action: "configure",
                        expectedVersion: loaded.version,
                        config,
                      },
                    );
                    chat.setRoom(data.room);
                    dismissSettingsHint();
                  } catch (error) {
                    if (writingContext && previousContext) {
                      const restored =
                        await saveNovelContext.current?.(previousContext);
                      if (!restored)
                        throw new Error(
                          "背景设定未保存，本机小说设定也未能恢复。请刷新后核对两处设定。",
                        );
                    }
                    throw error;
                  }
                }
                setEditing(null);
              }}
            />
          </div>
        </NovelThinkingHistoryProvider>
      </ChapterPromptReuseProvider>
    </NovelConfirmProvider>
  );
}
