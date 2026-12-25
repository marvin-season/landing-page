"use client";

import { Button, DsIcon, Input, Spinner } from "@landing-page/design-system";
import {
  PanelRightClose,
  PanelRightOpen,
  Settings2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { type Ref, useState } from "react";
import { creationWorksPath } from "@/lib/creation-paths";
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
            {saving ? <Spinner size="md" /> : <DsIcon name="check" size="md" />}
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
            <DsIcon name="x" size="md" />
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
          <DsIcon
            name="pencil"
            size="sm"
            className="shrink-0 text-muted-foreground"
          />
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
  reason,
  actionPending,
  onOpenNotes,
  notesSidebarOpen,
  onToggleNotesSidebar,
  onEdit,
  fileToolbarRef,
}: {
  title: string;
  onRename?: (title: string) => Promise<boolean>;
  renameDisabled?: boolean;
  running: boolean;
  ended: boolean;
  phase: string;
  reason?: string;
  actionPending: boolean;
  onOpenNotes: () => void;
  notesSidebarOpen: boolean;
  onToggleNotesSidebar: () => void;
  onEdit: () => void;
  fileToolbarRef?: Ref<HTMLDivElement>;
}) {
  const notesSidebarLabel = notesSidebarOpen ? "收起设定侧栏" : "展开设定侧栏";
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
      <div className="flex min-w-0 max-w-full items-center gap-2 rounded-xl border border-(--board-line) bg-card px-2 py-1.5 shadow-sm">
        <Button asChild variant="ghost" size="icon">
          <Link href={creationWorksPath} aria-label="返回我的作品">
            <DsIcon name="arrow-left" size="md" />
          </Link>
        </Button>
        <div className="min-w-0">
          <RoomTitle
            title={title}
            onRename={onRename}
            disabled={renameDisabled}
          />
          <p className="flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
            {running ? <Spinner size="sm" /> : null}
            {ended ? "AI 创作已结束" : running ? phase : reason || "章节创作"}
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
        <NovelThinkingHistoryButton />
        <Button
          variant="ghost"
          size="sm"
          onClick={onOpenNotes}
          className="xl:hidden"
        >
          <Users data-icon="inline-start" />
          角色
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
