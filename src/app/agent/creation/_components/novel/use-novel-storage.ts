"use client";

import { isDevelopment } from "@landing-page/utils";
import { liveQuery } from "dexie";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CreationRoom } from "@/lib/creation/model";
import {
  type ChapterDraftBackup,
  createChapterDraftBackup,
} from "./chapter-draft-backup";
import {
  type Chapter,
  createNovel,
  exportNovel,
  invalidateEditedCheckpoint,
  type Novel,
  type NovelWritingContext,
  novelWritingContext,
  renameChapter as renameStoredChapter,
} from "./model";
import type { ChapterLineage } from "./novel-history-apply";
import type { HistoryCommit } from "./novel-history-commit";
import {
  changedInAnotherTab,
  createNovelRecord,
  flushSavedChapterHistory,
  loadVersionedNovel,
  novels,
  persistNovelRecord,
  readBookVersion,
} from "./novel-local-store";
import {
  loadServerNovel,
  restoreNovelBackup,
  type ServerNovel,
  saveNovelToServer,
  syncNovelFromServer,
} from "./novel-server-sync";
import { type NovelSyncDivergence, novelSyncStatus } from "./novel-sync";
import {
  createPendingResultBackup,
  type PendingResultBackup,
} from "./pending-result-backup";
import { novelArchiveLock, purgeNovelArchive } from "./purge-novel-archive";
import {
  type RestoredPendingState,
  restorePendingResult,
} from "./restore-pending-result";

const chapterHistoryWriteError =
  "正文已保存。历史记录暂未写入，下次打开作品会重试。";

/** 刚写入的空存档：下一次打开同 key 时跳过骨架屏，直接进空状态。 */
const primedEmptyNovels = new Map<
  string,
  { novel: Novel; version: string; showQuickStarts: boolean }
>();

function peekPrimedEmptyNovel(key: string) {
  return primedEmptyNovels.get(key);
}

function clearPrimedEmptyNovel(key: string) {
  primedEmptyNovels.delete(key);
}

export async function purgeLocalBook(key: string) {
  async function purge() {
    await purgeNovelArchive(key, window.localStorage);
    clearPrimedEmptyNovel(key);
  }
  if (!navigator.locks) return purge();
  await navigator.locks.request(
    novelArchiveLock(key),
    { ifAvailable: true },
    async (lock) => {
      if (!lock)
        throw new Error("请先关闭正在打开这部小说的页面，再彻底清除本机存档。");
      await purge();
    },
  );
}

export async function addNovelCopy(
  key: string,
  novel: Novel,
  { showQuickStarts = false }: { showQuickStarts?: boolean } = {},
) {
  const version = crypto.randomUUID();
  await createNovelRecord({ key, novel, version });
  if (novel.chapters.length === 0) {
    primedEmptyNovels.set(key, { novel, version, showQuickStarts });
  }
}

export function getNovelCopy(key: string) {
  return novels.get(key);
}

export async function getNovelCopyByRoomId(roomId: string) {
  const exact = await novels.get(roomId);
  if (exact) return exact;
  const suffix = `:${roomId}`;
  return (
    (await novels.filter((row) => row.key.endsWith(suffix)).first()) ?? null
  );
}

export function observeNovelList(roomIds: readonly string[]) {
  const requested = new Set(roomIds);
  return liveQuery(async () => {
    const rows = await novels
      .filter(({ key }) => requested.has(key.slice(key.lastIndexOf(":") + 1)))
      .toArray();
    return new Map(
      rows.map(({ key, novel }) => [
        key.slice(key.lastIndexOf(":") + 1),
        {
          title: novel.title,
          updatedAt: novel.updatedAt,
          chapterCount: novel.chapters.length,
          totalWords: novel.chapters.reduce(
            (sum, chapter) => sum + chapter.text.length,
            0,
          ),
        },
      ]),
    );
  });
}

export function useNovelStorage(
  room: CreationRoom,
  {
    generating,
    onError: setError,
    onUpdate,
    onDraftRestored,
    onPendingRestored,
  }: {
    generating: RefObject<boolean>;
    onError: (message: string) => void;
    onUpdate: () => void;
    onDraftRestored: (draft: ChapterDraftBackup) => void;
    onPendingRestored: (
      pending: PendingResultBackup,
      restored: RestoredPendingState,
    ) => void;
  },
) {
  const key = `${room.ownerId}:${room.id}`;
  useEffect(() => {
    if (!navigator.locks) return;
    const controller = new AbortController();
    const held = new Promise<void>((resolve) =>
      controller.signal.addEventListener("abort", () => resolve(), {
        once: true,
      }),
    );
    void navigator.locks.request(
      novelArchiveLock(key),
      { mode: "shared" },
      () => held,
    );
    return () => controller.abort();
  }, [key]);
  const [initialEmpty] = useState(() => peekPrimedEmptyNovel(key));
  const [showQuickStarts, setShowQuickStarts] = useState(
    initialEmpty?.showQuickStarts ?? false,
  );
  const [novel, setNovel] = useState(
    () => initialEmpty?.novel ?? createNovel(room.config),
  );
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "failed">(
    () => (initialEmpty ? "ready" : "loading"),
  );
  const ready = loadStatus === "ready";
  const [draftBackupFailed, setDraftBackupFailed] = useState(false);
  const [chapterHistoryError, setChapterHistoryError] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncPrompt, setSyncPrompt] = useState<NovelSyncDivergence | null>(
    null,
  );
  const [serverSynced, setServerSynced] = useState(false);
  const [hasLocalBackup, setHasLocalBackup] = useState(false);
  const [missingLocal, setMissingLocal] = useState(false);
  const [syncReadFailed, setSyncReadFailed] = useState(false);
  const [conflictedPlot, setConflictedPlot] = useState<Chapter[] | null>(null);
  const [lineage, setLineage] = useState<ChapterLineage[]>([]);
  const latest = useRef(novel);
  const committed = useRef(novel);
  const storageVersion = useRef<string | undefined>(initialEmpty?.version);
  const skipInitialLoad = useRef(Boolean(initialEmpty));
  const writes = useRef(Promise.resolve());
  const inputDebounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const pendingInputWrite = useRef<{
    novel: Novel;
    resolve: (ok: boolean) => void;
  } | null>(null);
  const previousRef = useRef<Novel | undefined>(undefined);
  const serverCopy = useRef<ServerNovel | null>(null);
  const serverSync = useRef<Promise<unknown> | null>(null);
  const backup = useMemo(
    () => createChapterDraftBackup(key, setDraftBackupFailed),
    [key],
  );
  const pendingBackup = useMemo(
    () =>
      createPendingResultBackup(
        key,
        () => window.localStorage,
        setDraftBackupFailed,
      ),
    [key],
  );
  const configRef = useRef(room.config);
  const roomIdRef = useRef(room.id);
  const roomVersionRef = useRef(room.version);
  configRef.current = room.config;
  roomIdRef.current = room.id;
  roomVersionRef.current = room.version;
  const restoreEditor = useEffectEvent(onDraftRestored);
  const restorePending = useEffectEvent(onPendingRestored);
  function publishSync(novel: Novel) {
    const status = novelSyncStatus(
      novel,
      serverCopy.current,
      exportNovel(novel),
    );
    setSyncPrompt(status.kind === "diverged" ? status.reason : null);
    setServerSynced(status.kind === "match");
    return status;
  }
  useEffect(() => {
    let active = true;
    // Server TXT is optional. Compare it against the latest local manuscript
    // when it arrives, even if the author has already started editing.
    const serverAtOpen = serverCopy.current;
    const serverRead = isDevelopment
      ? loadServerNovel(roomIdRef.current).catch(() => {
          if (active) setSyncReadFailed(true);
          return null;
        })
      : null;
    function checkServer(missingVersion?: string) {
      void serverRead?.then((server) => {
        if (
          !active ||
          serverSync.current ||
          serverCopy.current !== serverAtOpen
        )
          return;
        serverCopy.current = server;
        const current = latest.current;
        const status = novelSyncStatus(current, server, exportNovel(current));
        setMissingLocal(
          Boolean(
            missingVersion &&
              storageVersion.current === missingVersion &&
              server?.text.trim(),
          ),
        );
        setSyncPrompt(status.kind === "diverged" ? status.reason : null);
        setServerSynced(status.kind === "match");
      });
    }
    if (skipInitialLoad.current) {
      skipInitialLoad.current = false;
      clearPrimedEmptyNovel(key);
      checkServer();
      void flushSavedChapterHistory(key).then(
        () => {
          if (active) setChapterHistoryError("");
        },
        () => {
          if (active) setChapterHistoryError(chapterHistoryWriteError);
        },
      );
      return () => {
        active = false;
      };
    }
    loadVersionedNovel(key)
      .then(async (saved) => {
        if (!active) return;
        let novel = saved?.novel ?? createNovel(configRef.current);
        let missingVersion: string | undefined;
        setLineage(saved?.lineage ?? []);
        storageVersion.current = saved?.version;
        previousRef.current = saved?.previous;
        setHasLocalBackup(Boolean(saved?.previous));
        if (!saved) {
          const version = crypto.randomUUID();
          const seeded = {
            ...novel,
            updatedAt: novel.updatedAt ?? Date.now(),
          };
          try {
            await createNovelRecord({ key, novel: seeded, version });
            if (!active) return;
            novel = seeded;
            missingVersion = version;
            storageVersion.current = version;
          } catch {
            const raced = await novels.get(key);
            if (!active) return;
            if (!raced) throw new Error("无法创建小说存档");
            novel = raced.novel;
            setLineage(raced.lineage ?? []);
            storageVersion.current = raced.version;
            previousRef.current = raced.previous;
            setHasLocalBackup(Boolean(raced.previous));
            setMissingLocal(false);
          }
        }
        if (!active) return;
        latest.current = novel;
        committed.current = novel;
        setNovel(novel);
        checkServer(missingVersion);
        const restored = await backup.read();
        if (!active) return;
        let restoredEditor = false;
        if (restored) {
          const current = latest.current.chapters.find(
            ({ id }) => id === restored.chapter.id,
          );
          if (current) {
            backup.clear();
          } else {
            restoreEditor(restored);
            restoredEditor = true;
          }
        }
        if (!active) return;
        if (!restoredEditor) {
          const pending = await pendingBackup.load();
          if (!active) return;
          const restoredPending = pending
            ? restorePendingResult(
                pending,
                latest.current,
                configRef.current,
                storageVersion.current ?? "legacy",
                roomVersionRef.current,
              )
            : null;
          if (pending && !restoredPending) {
            if (pending.kind === "plot") {
              setError(
                "正文或设定已变，旧剧情草稿无法直接应用。可从文件菜单导出待整理草稿。",
              );
              setConflictedPlot(pending.draft.chapters);
            }
            if (pending.kind !== "plot") pendingBackup.clear();
          }
          if (pending && restoredPending) {
            restorePending(pending, restoredPending);
          }
        }
        setLoadStatus("ready");
        void flushSavedChapterHistory(key).then(
          () => {
            if (active) setChapterHistoryError("");
          },
          () => {
            if (active) setChapterHistoryError(chapterHistoryWriteError);
          },
        );
      })
      .catch(() => {
        if (!active) return;
        setError("无法读取小说存档，请刷新后重试。");
        setLoadStatus("failed");
      });
    return () => {
      active = false;
    };
  }, [backup, key, pendingBackup, setError]);
  function enqueueWrite(
    next: Novel,
    {
      persistFirst = false,
      backupPrevious = false,
      chapterLineage,
      versionLabel,
      restoredLineage,
      inputOnly,
      expectedNovel,
      archiveChapterId,
      historyCommit,
    }: {
      persistFirst?: boolean;
      backupPrevious?: boolean;
      chapterLineage?: ChapterLineage[];
      inputOnly?: boolean;
      versionLabel?: string;
      restoredLineage?: ChapterLineage[];
      expectedNovel?: Novel;
      archiveChapterId?: string;
      historyCommit?: HistoryCommit;
    },
    publish: () => void,
  ) {
    setSaving(true);
    const write = writes.current.then(async () => {
      const previous = backupPrevious ? committed.current : previousRef.current;
      const version = crypto.randomUUID();
      const nextLineage = await persistNovelRecord(
        { key, novel: next, previous, version },
        {
          expectedVersion: storageVersion.current,
          versionLabel,
          restoredLineage,
          inputOnly,
          chapterLineage,
          archiveChapterId,
          historyCommit,
          isCurrent: () => !expectedNovel || expectedNovel === latest.current,
        },
      );
      if ((chapterLineage?.length || restoredLineage) && nextLineage)
        setLineage(nextLineage);
      if (next.chapters.length) setShowQuickStarts(false);
      committed.current = next;
      storageVersion.current = version;
      previousRef.current = previous;
      setHasLocalBackup(Boolean(previous));
      setMissingLocal(false);
      if (persistFirst) publish();
      if (latest.current === next) setSaving(false);
      if (archiveChapterId || historyCommit) {
        await flushSavedChapterHistory(key).then(
          () => setChapterHistoryError(""),
          () => setChapterHistoryError(chapterHistoryWriteError),
        );
      }
    });
    writes.current = write.catch((error: unknown) => {
      setSaving(false);
      setError(
        error instanceof Error && error.message === changedInAnotherTab
          ? changedInAnotherTab
          : "小说未能保存到本机，请先导出章节，避免刷新后丢失。",
      );
    });
    return write.then(
      () => true,
      () => false,
    );
  }

  const flushDebouncedInputRef = useRef<() => void>(() => {});
  flushDebouncedInputRef.current = () => {
    clearTimeout(inputDebounceTimer.current);
    inputDebounceTimer.current = undefined;
    const pending = pendingInputWrite.current;
    if (!pending) return;
    pendingInputWrite.current = null;
    void enqueueWrite(pending.novel, { inputOnly: true }, () => {}).then(
      pending.resolve,
    );
  };

  useEffect(() => {
    function flushWhenHidden() {
      if (document.visibilityState === "hidden") {
        flushDebouncedInputRef.current();
        backup.flush();
        pendingBackup.flush();
      }
    }
    function flushAll() {
      flushDebouncedInputRef.current();
      backup.flush();
      pendingBackup.flush();
    }
    window.addEventListener("pagehide", flushAll);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flushAll);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flushAll();
    };
  }, [backup, pendingBackup]);

  function update(
    next: Novel,
    {
      persistFirst = false,
      touch = true,
      backupPrevious = false,
      restoreCheckpoint = false,
      chapterLineage,
      versionLabel,
      restoredLineage,
      inputOnly,
      expectedNovel,
      archiveChapterId,
      historyCommit,
    }: {
      persistFirst?: boolean;
      touch?: boolean;
      backupPrevious?: boolean;
      restoreCheckpoint?: boolean;
      chapterLineage?: ChapterLineage[];
      inputOnly?: boolean;
      versionLabel?: string;
      restoredLineage?: ChapterLineage[];
      expectedNovel?: Novel;
      archiveChapterId?: string;
      historyCommit?: HistoryCommit;
    } = {},
  ) {
    if (expectedNovel && expectedNovel !== latest.current)
      return Promise.resolve(false);
    if (!restoreCheckpoint)
      next = invalidateEditedCheckpoint(latest.current, next);
    const manuscriptEdited =
      touch &&
      (latest.current.title !== next.title ||
        (latest.current.chapters !== next.chapters &&
          exportNovel(latest.current) !== exportNovel(next)));
    if (manuscriptEdited) {
      next = { ...next, updatedAt: Date.now() };
    }
    function publish() {
      const syncedAtChanged = latest.current.syncedAt !== next.syncedAt;
      onUpdate();
      latest.current = next;
      setNovel(next);
      if (manuscriptEdited || syncedAtChanged) {
        publishSync(next);
      }
    }
    if (inputOnly && !persistFirst) {
      publish();
      clearTimeout(inputDebounceTimer.current);
      const previousPending = pendingInputWrite.current;
      return new Promise<boolean>((resolve) => {
        pendingInputWrite.current = {
          novel: next,
          resolve: (ok) => {
            previousPending?.resolve(ok);
            resolve(ok);
          },
        };
        inputDebounceTimer.current = setTimeout(() => {
          flushDebouncedInputRef.current();
        }, 400);
      });
    }
    const superseded = pendingInputWrite.current;
    if (superseded) {
      clearTimeout(inputDebounceTimer.current);
      inputDebounceTimer.current = undefined;
      pendingInputWrite.current = null;
    }
    if (!persistFirst) publish();
    const result = enqueueWrite(
      next,
      {
        persistFirst,
        backupPrevious,
        chapterLineage,
        versionLabel,
        restoredLineage,
        inputOnly,
        expectedNovel,
        archiveChapterId,
        historyCommit,
      },
      publish,
    );
    if (superseded) {
      void result.then((ok) => {
        if (ok || !persistFirst) {
          superseded.resolve(ok);
          return;
        }
        if (!pendingInputWrite.current) {
          pendingInputWrite.current = superseded;
          inputDebounceTimer.current = setTimeout(() => {
            flushDebouncedInputRef.current();
          }, 400);
        } else {
          const currentPending = pendingInputWrite.current;
          pendingInputWrite.current = {
            novel: currentPending.novel,
            resolve: (flushed) => {
              superseded.resolve(flushed);
              currentPending.resolve(flushed);
            },
          };
        }
      });
    }
    return result;
  }
  function updateLatest(
    mutator: (current: Novel) => Novel,
    options: Parameters<typeof update>[1] = {},
  ) {
    const current = latest.current;
    const next = mutator(current);
    if (next === current) return Promise.resolve(true);
    return update(next, options);
  }
  function updateChapterGoal(chapterGoal: string) {
    const current = latest.current;
    if (current.chapterGoal === chapterGoal) return Promise.resolve(true);
    return update(
      { ...current, chapterGoal },
      { versionLabel: "复用续写要求" },
    );
  }
  function renameChapter(chapterId: string, title: string) {
    const next = renameStoredChapter(latest.current, chapterId, title);
    if (!next || next === latest.current) return Promise.resolve(true);
    return update(next, { versionLabel: "重命名章节" });
  }
  function updateContext(
    context: NovelWritingContext | Pick<NovelWritingContext, "title">,
  ) {
    const current = latest.current;
    if (!("style" in context)) {
      if (current.title === context.title) return Promise.resolve(true);
      if (generating.current || saving) return Promise.resolve(false);
      return update(
        { ...current, title: context.title },
        {
          persistFirst: true,
          expectedNovel: current,
          versionLabel: "重命名小说",
        },
      );
    }
    return update(
      {
        ...current,
        ...novelWritingContext(context),
      },
      {
        persistFirst: true,
        expectedNovel: current,
        versionLabel: "修改创作设定",
      },
    );
  }

  const syncHost = {
    busy: () => !ready || generating.current,
    lock: serverSync,
    novel: () => latest.current,
    roomId: () => roomIdRef.current,
    server: serverCopy,
    previous: previousRef,
    rememberBackup(backupNovel: Novel | undefined) {
      previousRef.current = backupNovel;
      setHasLocalBackup(Boolean(backupNovel));
    },
    publish: publishSync,
    update,
    clearDraft: () => backup.clear(),
  };

  return {
    key,
    lineage,
    chapterHistoryError,
    storageVersion,
    missingLocal,
    syncReadFailed,
    conflictedPlot,
    setConflictedPlot,
    novel,
    latest,
    update,
    updateLatest,
    updateChapterGoal,
    renameChapter,
    updateContext,
    ready,
    /** 刚创建的空存档：无需等生成任务检查，可直接进空状态。 */
    assumeIdle: Boolean(initialEmpty),
    showQuickStarts,
    loadFailed: loadStatus === "failed",
    saving,
    syncPrompt,
    serverSynced,
    hasLocalBackup,
    saveToServer: () => saveNovelToServer(syncHost),
    syncFromServer: () => syncNovelFromServer(syncHost),
    async restoreBookVersion(number: number) {
      const current = latest.current;
      if (generating.current || saving || serverSync.current)
        throw new Error("请等待当前操作结束。");
      const snapshot = await readBookVersion(key, number);
      const server = serverCopy.current;
      const matchesServer =
        server && exportNovel(snapshot.novel) === server.text;
      if (
        generating.current ||
        serverSync.current ||
        !(await update(
          {
            ...snapshot.novel,
            updatedAt: matchesServer ? server.updatedAt : Date.now(),
            syncedAt: matchesServer ? server.updatedAt : current.syncedAt,
          },
          {
            persistFirst: true,
            expectedNovel: current,
            restoredLineage: snapshot.lineage,
            restoreCheckpoint: true,
            backupPrevious: true,
            versionLabel: `恢复至 V${number}`,
          },
        ))
      )
        throw new Error("恢复未完成，请核对当前作品后重试。");
    },
    restoreLocalBackup: () => restoreNovelBackup(syncHost),
    draftBackupFailed,
    backup,
    pendingBackup,
  };
}
