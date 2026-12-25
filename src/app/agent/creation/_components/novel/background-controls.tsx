"use client";

import {
  Alert,
  AlertDescription,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DsIcon,
  Spinner,
  toast,
} from "@landing-page/design-system";
import { isDevelopment } from "@landing-page/utils";
import {
  Download,
  GitFork,
  HardDrive,
  HardDriveDownload,
  Minimize2,
  Sparkles,
  Square,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { UnifiedMarkdown } from "@/components/ui/unified-markdown";
import { downloadText } from "@/lib/creation/client";
import { BookVersionsDialog } from "./book-versions-dialog";
import {
  type ImportedNovel,
  maxNovelFileBytes,
  parseNovelFile,
} from "./import-novel";
import type { Novel, NovelBackground } from "./model";
import { localActionHint, NovelActionButton } from "./novel-action-tooltip";
import type { NovelSyncDivergence } from "./novel-sync";
import {
  maxWorkspaceSnapshotBytes,
  parseNovelWorkspace,
} from "./novel-workspace-snapshot";
import type { useNovel } from "./use-novel";

export function downloadBackground(background: NovelBackground) {
  const name = background.source.title.replace(/[\\/:*?"<>|]/g, "_") || "小说";
  downloadText(
    `${name}-背景总结.txt`,
    background.summary.replace(/^##[ \t]+/gm, ""),
    "text/plain;charset=utf-8",
  );
}

function syncPromptText(reason: NovelSyncDivergence) {
  const lead = {
    local: "本地正文在上次同步之后有修改。",
    server: "服务器上的小说在上次同步之后有修改。",
    both: "本地和服务器在上次同步之后都有修改。",
    unknown: "本地和服务器上的小说不一致。",
  }[reason];
  return `${lead}请选择同步方向。本机覆盖前的内容可在作品版本中恢复；服务器仅保留上一份 TXT 备份。`;
}

export function NovelFileControls({
  roomKey,
  toolbar,
  triggerRef,
  disabled,
  canSummarize,
  hasChapters,
  importing,
  onImportingChange,
  onImport,
  onImportWorkspace,
  onDownload,
  onDownloadWorkspace,
  onDownloadDrafts,
  onSummarize,
  onFork,
  onOpenContext,
  onOpenSearch,
  onOpenStoryBible,
  onSaveToServer,
  onSyncFromServer,
  onRestoreVersion,
  restoreVersionDisabled,
  onRestoreLocal,
  canRestoreLocal,
  syncPrompt,
  serverSynced,
  generationAction,
}: {
  roomKey: string;
  toolbar: HTMLElement | null;
  triggerRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  canSummarize: boolean;
  hasChapters: boolean;
  importing: boolean;
  onImportingChange: (importing: boolean) => void;
  onImport: (novel: ImportedNovel) => Promise<void>;
  onImportWorkspace: (novel: Novel) => Promise<void>;
  onDownload: () => void;
  onDownloadWorkspace: () => void;
  onDownloadDrafts?: () => void;
  onFork: () => Promise<string>;
  onOpenContext: () => void;
  onOpenSearch: () => void;
  onOpenStoryBible: () => void;
  onSaveToServer: () => Promise<void>;
  onSyncFromServer: () => Promise<void>;
  onRestoreVersion: (number: number) => Promise<void>;
  restoreVersionDisabled: boolean;
  onRestoreLocal: () => Promise<string | null>;
  canRestoreLocal: boolean;
  syncPrompt: NovelSyncDivergence | null;
  serverSynced: boolean;
  generationAction?: { label: string; onSelect: () => void };
  onSummarize: () => void;
}) {
  const router = useRouter();
  const [versionsOpen, setVersionsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const workspaceFileRef = useRef<HTMLInputElement>(null);
  const openContextAfterMenuClose = useRef(false);
  const openSearchAfterMenuClose = useRef(false);
  const openStoryBibleAfterMenuClose = useRef(false);
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<"" | "save" | "load" | "restore">("");
  const [forking, setForking] = useState(false);
  const syncActions = useRef({ onSaveToServer, onSyncFromServer });
  useEffect(() => {
    syncActions.current = { onSaveToServer, onSyncFromServer };
  }, [onSaveToServer, onSyncFromServer]);
  async function fork() {
    setError("");
    setForking(true);
    try {
      const id = await onFork();
      router.push(`/agent/creation/${id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "无法复制小说。");
      setForking(false);
    }
  }
  const run = useCallback(
    (
      kind: "save" | "load" | "restore",
      action: () => Promise<string | null> | Promise<void>,
    ) => {
      setError("");
      setSyncError("");
      setNotice("");
      setPending(kind);
      void action()
        .then((next) => {
          if (kind === "restore" && next) setNotice(next);
        })
        .catch((error) => {
          const message =
            error instanceof Error ? error.message : "同步小说失败。";
          if (kind === "restore") setError(message);
          else setSyncError(message);
        })
        .finally(() => setPending(""));
    },
    [],
  );
  const syncPromptId = `novel-sync-prompt:${roomKey}`;
  const syncActionsDisabled = disabled || forking || Boolean(pending);
  const syncProgress =
    pending === "save"
      ? "正在保存到服务器…"
      : pending === "load"
        ? "正在从服务器同步…"
        : null;
  useEffect(() => {
    if (!isDevelopment || (!syncProgress && !syncPrompt && !syncError)) {
      toast.dismiss(syncPromptId);
      return;
    }
    const canDismiss = !syncProgress && !syncPrompt;
    const options = {
      id: syncPromptId,
      duration: Infinity,
      closeButton: canDismiss,
      dismissible: canDismiss,
    };
    if (syncProgress) {
      toast.loading(syncProgress, { ...options, description: null });
      return;
    }
    const description = (
      <>
        {syncError ? <span className="block">{syncError}</span> : null}
        {syncPrompt ? (
          <>
            <span className="block">{syncPromptText(syncPrompt)}</span>
            <span className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={syncActionsDisabled}
                onClick={() => run("save", syncActions.current.onSaveToServer)}
              >
                保存到服务器
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={syncActionsDisabled}
                onClick={() =>
                  run("load", syncActions.current.onSyncFromServer)
                }
              >
                从服务器同步
              </Button>
            </span>
          </>
        ) : null}
      </>
    );
    if (syncError) {
      toast.error("同步小说失败", { ...options, description });
    } else {
      toast.warning("小说正文待同步", { ...options, description });
    }
  }, [
    run,
    syncActionsDisabled,
    syncError,
    syncProgress,
    syncPrompt,
    syncPromptId,
  ]);
  useEffect(
    () => () => {
      toast.dismiss(syncPromptId);
    },
    [syncPromptId],
  );
  return (
    <>
      {toolbar
        ? createPortal(
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={triggerRef}
                  size="sm"
                  variant="outline"
                  aria-label="小说文件"
                  title="小说文件"
                >
                  {importing ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <DsIcon
                      name="folder-open"
                      size="md"
                      data-icon="inline-start"
                    />
                  )}
                  <span className="hidden sm:inline">文件</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                data-creation-menu=""
                align="end"
                className="min-w-52"
                onCloseAutoFocus={(event) => {
                  if (openContextAfterMenuClose.current) {
                    openContextAfterMenuClose.current = false;
                    event.preventDefault();
                    onOpenContext();
                    return;
                  }
                  if (openSearchAfterMenuClose.current) {
                    openSearchAfterMenuClose.current = false;
                    event.preventDefault();
                    onOpenSearch();
                    return;
                  }
                  if (openStoryBibleAfterMenuClose.current) {
                    openStoryBibleAfterMenuClose.current = false;
                    event.preventDefault();
                    onOpenStoryBible();
                  }
                }}
              >
                <DropdownMenuGroup>
                  {generationAction ? (
                    <DropdownMenuItem onSelect={generationAction.onSelect}>
                      <DsIcon name="file-text" size="md" />
                      {generationAction.label}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    disabled={disabled || importing || forking}
                    onSelect={() => fileRef.current?.click()}
                  >
                    <DsIcon name="upload" size="md" />
                    {importing ? "正在导入…" : "导入小说"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={
                      disabled || importing || forking || Boolean(pending)
                    }
                    onSelect={() => void fork()}
                  >
                    <GitFork />
                    {forking ? "正在复制…" : "复制整本小说"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={disabled}
                    onSelect={() => {
                      openContextAfterMenuClose.current = true;
                    }}
                  >
                    <Minimize2 />
                    上下文
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!hasChapters}
                    onSelect={() => {
                      openSearchAfterMenuClose.current = true;
                    }}
                  >
                    <DsIcon name="search" size="md" />
                    全文查找与替换
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={disabled || !canSummarize || !hasChapters}
                    onSelect={() => {
                      openStoryBibleAfterMenuClose.current = true;
                    }}
                  >
                    <Sparkles />
                    同步设定建议
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    disabled={!hasChapters}
                    onSelect={onDownload}
                  >
                    <DsIcon name="file-text" size="md" />
                    导出整本 TXT
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={onDownloadWorkspace}>
                    <Download />
                    导出工作区备份 (.json)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={disabled || importing || forking}
                    onSelect={() => workspaceFileRef.current?.click()}
                  >
                    <DsIcon name="upload" size="md" />
                    恢复工作区备份 (.json)
                  </DropdownMenuItem>
                  {onDownloadDrafts ? (
                    <DropdownMenuItem onSelect={onDownloadDrafts}>
                      <DsIcon name="file-text" size="md" />
                      导出待确认草稿
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    disabled={
                      disabled || !canSummarize || !hasChapters || forking
                    }
                    onSelect={onSummarize}
                  >
                    <Download />
                    总结并导出背景
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                {isDevelopment && !serverSynced ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem
                        disabled={!hasChapters || forking || Boolean(pending)}
                        onSelect={() => run("save", onSaveToServer)}
                      >
                        <HardDrive />
                        {pending === "save" ? "正在保存…" : "保存到服务器"}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={forking || Boolean(pending)}
                        onSelect={() => run("load", onSyncFromServer)}
                      >
                        <HardDriveDownload />
                        {pending === "load" ? "正在同步…" : "从服务器同步"}
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </>
                ) : null}
                <DropdownMenuItem onSelect={() => setVersionsOpen(true)}>
                  <DsIcon name="history" size="md" />
                  作品版本
                </DropdownMenuItem>
                {canRestoreLocal ? (
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={disabled || forking || Boolean(pending)}
                      onSelect={() => run("restore", onRestoreLocal)}
                    >
                      <DsIcon name="history" size="md" />
                      {pending === "restore" ? "正在恢复…" : "恢复本地备份"}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>,
            toolbar,
          )
        : null}
      {versionsOpen && (
        <BookVersionsDialog
          roomKey={roomKey}
          onClose={() => setVersionsOpen(false)}
          onRestore={onRestoreVersion}
          disabled={
            restoreVersionDisabled || Boolean(pending) || forking || importing
          }
        />
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".txt,.md,text/plain,text/markdown"
        className="hidden"
        disabled={disabled || importing || forking}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file || disabled || importing || forking) return;
          setError("");
          onImportingChange(true);
          try {
            if (file.size > maxNovelFileBytes)
              throw new Error("小说文件不能超过 2 MB。");
            await onImport(parseNovelFile(await file.text(), file.name));
          } catch (error) {
            setError(error instanceof Error ? error.message : "小说导入失败。");
          } finally {
            onImportingChange(false);
          }
        }}
      />
      <input
        ref={workspaceFileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        disabled={disabled || importing || forking}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file || disabled || importing || forking) return;
          setError("");
          onImportingChange(true);
          try {
            if (file.size > maxWorkspaceSnapshotBytes)
              throw new Error("工作区备份文件不能超过 16 MB。");
            await onImportWorkspace(parseNovelWorkspace(await file.text()));
          } catch (error) {
            setError(
              error instanceof Error ? error.message : "工作区备份恢复失败。",
            );
          } finally {
            onImportingChange(false);
          }
        }}
      />
      {error ? (
        <Alert>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <p className="text-sm text-muted-foreground">{notice}</p>
      ) : null}
    </>
  );
}

function NovelBackgroundSummaryStatus({ onStop }: { onStop: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <NovelActionButton
        hint={localActionHint("停止当前背景总结。")}
        size="sm"
        variant="outline"
        onClick={onStop}
      >
        <Square data-icon="inline-start" />
        停止总结
      </NovelActionButton>
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner size="md" />
        正在总结剧情背景…
      </span>
    </div>
  );
}

function NovelBackgroundPreview({ exported }: { exported: NovelBackground }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          《{exported.source.title}》· 前 {exported.source.chapterCount}{" "}
          章背景总结
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => downloadBackground(exported)}
        >
          <Download data-icon="inline-start" />
          再次导出总结
        </Button>
      </div>
      <UnifiedMarkdown content={exported.summary} />
    </div>
  );
}

export function NovelReadingStatus({
  writer,
  plotOpen,
}: {
  writer: ReturnType<typeof useNovel>;
  plotOpen: boolean;
}) {
  const summarizing = writer.summarizingBackground;
  const summary = writer.compressing ? writer.compressionText : writer.preview;
  return (
    <>
      {writer.missingLocal ? (
        <Alert>
          <AlertDescription>
            本机还没有同步过这部作品的正文，但服务器上已有存档。可从「文件」导入，或与服务器对账后再继续写。
          </AlertDescription>
        </Alert>
      ) : null}
      {writer.syncReadFailed ? (
        <Alert>
          <AlertDescription>
            未能读取服务器 TXT。本机存档可正常使用。
          </AlertDescription>
        </Alert>
      ) : null}
      {summarizing && writer.busy ? (
        <NovelBackgroundSummaryStatus onStop={writer.stop} />
      ) : null}
      {writer.backgroundExport ? (
        <NovelBackgroundPreview exported={writer.backgroundExport} />
      ) : null}
      {!plotOpen && writer.error ? (
        <Alert>
          <AlertDescription>{writer.error}</AlertDescription>
        </Alert>
      ) : null}
      {summarizing && !plotOpen && summary ? (
        <article className="flex flex-col gap-4 rounded-lg border border-border p-5">
          <h3 className="font-serif text-lg">
            背景总结 · {writer.busy ? "生成中" : "未完成草稿"}
          </h3>
          <UnifiedMarkdown content={summary} hasNextChunk={writer.busy} />
        </article>
      ) : null}
    </>
  );
}
