"use client";

import { Button, Input } from "@landing-page/design-system";
import {
  ArrowLeft,
  Check,
  LoaderCircle,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Settings2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { type Ref, useState } from "react";
import { worldsWorksPath } from "@/lib/worlds-paths";
import { maxNovelTitleLength } from "../novel/model";
import { NovelThinkingHistoryButton } from "../novel/thinking-history-panel";

function focusNovelTitle(input: HTMLInputElement | null) {
  input?.focus();
  input?.select();
}

function RoomTitle({
  title,
  onRename,
  disabled,
}: {
  title: string;
  onRename?: (title: string) => Promise<boolean>;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    const next = draft?.trim();
    if (!next || !onRename || disabled || saving) return;
    if (next === title) {
      setDraft(null);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      if (await onRename(next)) setDraft(null);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  if (draft !== null) {
    return (
      <div>
        <div className="flex min-w-0 items-center gap-1">
          <Input
            ref={focusNovelTitle}
            aria-label="小说名称"
            className="h-8 w-56 max-w-full font-book"
            maxLength={maxNovelTitleLength}
            readOnly={saving}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setFailed(false);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                void save();
              } else if (event.key === "Escape" && !saving) {
                event.preventDefault();
                setDraft(null);
              }
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label="保存小说名称"
            title="保存小说名称"
            disabled={saving || disabled || !draft.trim()}
            onClick={() => void save()}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Check />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label="取消重命名"
            title="取消重命名"
            disabled={saving}
            onClick={() => setDraft(null)}
          >
            <X />
          </Button>
        </div>
        {failed ? (
          <p className="text-xs text-destructive" role="alert">
            书名未能保存，请重试。
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <h1 className="truncate font-(family-name:--board-script) text-xl font-normal">
      {onRename ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 max-w-full justify-start gap-1.5 rounded-md px-1.5 text-lg font-normal disabled:opacity-100"
          aria-label={`重命名小说：${title}`}
          title="重命名小说"
          disabled={disabled}
          onClick={() => {
            setFailed(false);
            setDraft(title);
          }}
        >
          <span className="truncate">{title}</span>
          <Pencil className="size-3.5 shrink-0 text-muted-foreground" />
        </Button>
      ) : (
        title
      )}
    </h1>
  );
}

export function RoomHeader({
  title,
  onRename,
  renameDisabled = false,
  running,
  ended,
  phase,
  paused,
  reason,
  actionPending,
  onOpenNotes,
  notesSidebarOpen,
  onToggleNotesSidebar,
  onEdit,
  fileToolbarRef,
  showThinkingHistory = false,
}: {
  title: string;
  onRename?: (title: string) => Promise<boolean>;
  renameDisabled?: boolean;
  running: boolean;
  ended: boolean;
  phase: string;
  paused: boolean;
  reason?: string;
  actionPending: boolean;
  onOpenNotes: () => void;
  notesSidebarOpen: boolean;
  onToggleNotesSidebar: () => void;
  onEdit: () => void;
  fileToolbarRef?: Ref<HTMLDivElement>;
  showThinkingHistory?: boolean;
}) {
  const notesSidebarLabel = notesSidebarOpen ? "收起世界侧栏" : "展开世界侧栏";
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
      <div className="flex min-w-0 max-w-full items-center gap-2 rounded-xl border border-(--board-line) bg-card px-2 py-1.5 shadow-sm">
        <Button asChild variant="ghost" size="icon">
          <Link href={worldsWorksPath} aria-label="返回我的作品">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0">
          <RoomTitle
            title={title}
            onRename={onRename}
            disabled={renameDisabled}
          />
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {running ? <LoaderCircle className="size-3 animate-spin" /> : null}
            {ended
              ? "故事已结束"
              : running
                ? phase
                : paused
                  ? reason || "已暂停"
                  : reason || "故事尚未开始"}
          </p>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl border border-(--board-line) bg-card p-1.5 shadow-sm">
        {fileToolbarRef ? (
          <div
            ref={fileToolbarRef}
            className="flex items-center gap-2"
            inert={actionPending}
          />
        ) : null}
        {showThinkingHistory ? <NovelThinkingHistoryButton /> : null}
        <Button
          variant="ghost"
          size="sm"
          onClick={onOpenNotes}
          className="xl:hidden"
        >
          <Users data-icon="inline-start" />
          世界
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="hidden size-8 aria-expanded:bg-(--board-selected) xl:inline-flex"
          onClick={onToggleNotesSidebar}
          aria-expanded={notesSidebarOpen}
          aria-label={notesSidebarLabel}
          title={notesSidebarLabel}
        >
          {notesSidebarOpen ? <PanelRightClose /> : <PanelRightOpen />}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={running || actionPending}
          onClick={onEdit}
        >
          <Settings2 data-icon="inline-start" />
          设定
        </Button>
      </div>
    </header>
  );
}
