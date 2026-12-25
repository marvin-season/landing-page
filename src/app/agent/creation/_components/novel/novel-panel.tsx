"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useUnsavedNavigation } from "@/app/agent/_components/use-unsaved-navigation";
import type { CreationRoom } from "@/lib/creation/model";
import { CreationRoomSkeleton } from "../creation-room-skeleton";
import { ComposerDock, FloatingComposer } from "../floating-composer";
import {
  downloadBackground,
  NovelFileControls,
  NovelReadingStatus,
} from "./background-controls";
import type { ChapterDraftBackup } from "./chapter-draft-backup";
import { observeChapterEditorDrafts } from "./chapter-editor-drafts";
import {
  ChapterGenerationForm,
  type ChapterGenerationOptions,
  EmptyNovelContinuation,
} from "./chapter-generation-form";
import type { ChapterIndexEntry } from "./chapter-index";
import { ChapterFooterNavigation } from "./chapter-index";
import { useRegisterPromptReuse } from "./chapter-prompt-reuse";
import { ChapterReadingToolbar } from "./chapter-reading-toolbar";
import { ChapterReading } from "./chapter-rewrite";
import { type ChapterTextRange, replaceTextRange } from "./chapter-text";
import {
  type Chapter,
  chapterTitle,
  continuationIndex,
  firstChapterGoal,
  type Novel,
  type NovelWritingContext,
  removeChapter,
} from "./model";
import { NewChapterDraftActions } from "./new-chapter-draft-actions";
import { useNovelConfirm } from "./novel-confirm-dialog";
import {
  downloadNovelDraftsTxt,
  downloadNovelEpub,
  downloadNovelMarkdown,
  downloadNovelTxt,
  downloadNovelWorkspace,
  type EditingChapterState,
  NovelEditingBridge,
} from "./novel-editing-bridge";
import type { HistoryPlan } from "./novel-history-apply";
import { stageNovelHistoryDraft } from "./novel-history-staging";
import { NovelReadError } from "./novel-state";
import { NovelComposerThinking } from "./novel-tool-trace";
import { useNovelTypography } from "./novel-typography";
import { NovelChapterWait } from "./novel-waiting-dots";
import { NovelWorkspaceDialogs } from "./novel-workspace-dialogs";
import type { PlotMode, PlotSelection } from "./plot-edit";
import { PlotSheet } from "./plot-sheet";
import { readReadingChapterId, writeReadingChapterId } from "./reading-chapter";
import { usePublishThinkingHistory } from "./thinking-history-context";
import { useChapterNavigation } from "./use-chapter-navigation";
import { useNovel } from "./use-novel";
import {
  useNovelNotifications,
  visibleBackgroundTask,
} from "./use-novel-notifications";
import { selectedWritingSkillIds } from "./writing-skills";

export type NovelContextBridge = {
  settled: boolean;
  context: NovelWritingContext | null;
  canRename: boolean;
  save: (
    context: NovelWritingContext | Pick<NovelWritingContext, "title">,
  ) => Promise<boolean>;
};

export function NovelPanel({
  room,
  fileToolbar,
  onBusyChange,
  onEditingChange,
  onScrollTopChange,
  onContext,
  onChapterStatus,
  onRoomUpdated,
}: {
  room: CreationRoom;
  fileToolbar: HTMLElement | null;
  onBusyChange: (busy: boolean) => void;
  onEditingChange: (editing: boolean) => void;
  onScrollTopChange: (scrollTop: number) => void;
  onContext?: (value: NovelContextBridge | null) => void;
  onChapterStatus?: (status: {
    count: number;
    totalWords: number;
    saving: boolean;
  }) => void;
  onRoomUpdated?: (room: CreationRoom) => void;
}) {
  const confirm = useNovelConfirm();
  const { typography, updateTypography } = useNovelTypography();
  const roomKey = `${room.ownerId}:${room.id}`;
  const [selected, setSelected] = useState<string | null>(null);
  useLayoutEffect(() => {
    setSelected(readReadingChapterId(roomKey));
  }, [roomKey]);
  const [importing, setImporting] = useState(false);
  const [editingChapter, setEditingChapter] =
    useState<EditingChapterState | null>(null);
  const [readingDuringGeneration, setReadingDuringGeneration] = useState(false);
  const [newChapterDraft, setNewChapterDraft] =
    useState<ChapterDraftBackup | null>(null);
  const [discardingDraft, setDiscardingDraft] = useState(false);
  const [plotRestore, setPlotRestore] = useState<{
    mode: PlotMode;
    ids: PlotSelection;
    requirements: string;
  } | null>(null);
  const isEditing = editingChapter !== null && !readingDuringGeneration;
  const [draftTexts, setDraftTexts] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );
  useEffect(() => {
    if (isEditing) return;
    const subscription = observeChapterEditorDrafts(roomKey).subscribe({
      next: setDraftTexts,
      error: () => setDraftTexts(new Map()),
    });
    return () => subscription.unsubscribe();
  }, [isEditing, roomKey]);
  const [thinkingChapter, setThinkingChapter] = useState<Chapter | null>(null);
  const [rewriteRequirements, setRewriteRequirements] = useState("");
  const [compactContext, setCompactContext] = useState(false);
  const [minimalContext, setMinimalContext] = useState(false);
  const readingPanel = useRef<HTMLDivElement>(null);
  const chapterGoalInput = useRef<HTMLTextAreaElement>(null);
  const readingScroll = useRef<number | null>(null);
  const [plotOpen, setPlotOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [storyBibleOpen, setStoryBibleOpen] = useState(false);
  const fileMenuTrigger = useRef<HTMLButtonElement>(null);
  const [composerRequest, setComposerRequest] = useState(0);
  const [polishComposerRequest, setPolishComposerRequest] = useState(0);
  const writer = useNovel(
    room,
    (busy) => {
      if (!busy) setThinkingChapter(null);
      onBusyChange(busy);
    },
    downloadBackground,
    (restored) => {
      setNewChapterDraft(restored);
      setSelected(restored.chapter.id);
    },
    (pending) => {
      if (pending.kind === "selection") {
        setSelected(pending.chapterId);
        setEditingChapter({
          chapter: {
            id: pending.chapterId,
            title: pending.chapterTitle,
            text: pending.savedText ?? pending.baseText,
          },
          mode: "rewrite",
          rewriteRange: pending.range,
          rewriteBaseText:
            pending.savedText !== undefined ? pending.baseText : undefined,
          initialText: replaceTextRange(
            pending.baseText,
            pending.preview,
            pending.range,
          ),
        });
        return;
      }
      setPlotRestore({
        mode: pending.mode,
        ids: pending.ids,
        requirements: pending.requirements,
      });
      setPlotOpen(true);
    },
    (restored) => {
      if (restored.kind === "plot") {
        setPlotRestore(restored);
        setPlotOpen(true);
        return;
      }
      if (restored.kind === "rewrite") {
        setSelected(restored.chapter.id);
        setEditingChapter({
          chapter: restored.chapter,
          mode: "rewrite",
          rewriteRange: restored.range,
          rewriteBaseText: restored.baseText,
        });
        return;
      }
      const { chapter, afterChapterId } = restored.draft;
      setSelected(chapter.id);
      setEditingChapter({ chapter, mode: "chapter", afterChapterId });
    },
  );
  const { novel, ready, loadFailed } = writer;
  useLayoutEffect(() => {
    onEditingChange(ready && isEditing);
  }, [isEditing, onEditingChange, ready]);
  useLayoutEffect(() => {
    const panel = readingPanel.current;
    if (!ready || isEditing || thinkingChapter || !panel) return;
    if (readingScroll.current !== null) {
      panel.scrollTop = readingScroll.current;
      readingScroll.current = null;
    }
    onScrollTopChange(panel.scrollTop);
  }, [isEditing, thinkingChapter, onScrollTopChange, ready]);
  const plotPending = Boolean(writer.activePlotMode || writer.plotDraft);
  const backgroundTask = visibleBackgroundTask(writer, {
    plotOpen,
    contextOpen,
    isEditing,
    chapterTitle: readingDuringGeneration
      ? editingChapter?.chapter.title
      : undefined,
  });
  const openGeneration = useCallback(() => {
    if (backgroundTask?.view === "plot") return setPlotOpen(true);
    if (backgroundTask?.view === "context") return setContextOpen(true);
    readingScroll.current = readingPanel.current?.scrollTop ?? 0;
    setEditingChapter((current) =>
      current ? { ...current, initialText: undefined } : current,
    );
    setReadingDuringGeneration(false);
  }, [backgroundTask?.view]);
  const editorHasDraft = useRef(false);
  const setEditorHasDraft = useCallback((blocked: boolean) => {
    editorHasDraft.current = blocked;
  }, []);
  const stageHistory = useRef(stageHistoryDraft);
  stageHistory.current = stageHistoryDraft;
  const restoreVersionRef = useRef(writer.restoreBookVersion);
  restoreVersionRef.current = writer.restoreBookVersion;
  const restoreVersionDisabled =
    !writer.ready ||
    writer.busy ||
    writer.saving ||
    importing ||
    readingDuringGeneration ||
    Boolean(
      writer.plotDraft ||
        newChapterDraft ||
        writer.rewriteReady ||
        draftTexts.size,
    );
  const historyWorkspace = useMemo(
    () => ({
      roomKey,
      book: novel,
      lineage: writer.lineage,
      error: writer.historyError,
      stage: (source: Novel, plan: HistoryPlan, question: string) =>
        stageHistory.current(source, plan, question),
      restoreVersion: (number: number) => restoreVersionRef.current(number),
      restoreVersionDisabled,
    }),
    [
      novel,
      restoreVersionDisabled,
      roomKey,
      writer.historyError,
      writer.lineage,
    ],
  );
  usePublishThinkingHistory(historyWorkspace);

  const generationAction = useNovelNotifications({
    roomKey,
    generationTitle: backgroundTask?.title ?? null,
    generating: writer.busy,
    onOpenGeneration: openGeneration,
    serverSynced: writer.serverSynced,
  });
  const totalWords = useMemo(
    () => novel.chapters.reduce((sum, item) => sum + item.text.length, 0),
    [novel.chapters],
  );
  useEffect(() => {
    if (!ready) return;
    onChapterStatus?.({
      count: novel.chapters.length,
      totalWords,
      saving: writer.saving,
    });
  }, [
    novel.chapters.length,
    onChapterStatus,
    ready,
    totalWords,
    writer.saving,
  ]);
  const publishContext = useRef(onContext);
  const saveContext = useRef(writer.updateContext);
  publishContext.current = onContext;
  saveContext.current = writer.updateContext;
  const canRename =
    ready &&
    !writer.busy &&
    !writer.saving &&
    !writer.rewriteReady &&
    !writer.plotDraft &&
    !importing;
  useEffect(() => {
    if (!ready && !loadFailed) return;
    publishContext.current?.({
      settled: true,
      canRename,
      context: ready
        ? {
            title: novel.title,
            style: novel.style,
            outline: novel.outline,
            skills: selectedWritingSkillIds(novel.skills),
          }
        : null,
      save: (next) => saveContext.current(next),
    });
  }, [
    canRename,
    loadFailed,
    novel.outline,
    novel.skills,
    novel.style,
    novel.title,
    ready,
  ]);
  const [appliedRewrite, setAppliedRewrite] = useState<{
    chapterId: string;
    length: number;
  }>();
  const waitingForText = Boolean(thinkingChapter);
  useUnsavedNavigation(
    !isEditing && !writer.busy && writer.rewriteReady,
    "草稿尚未应用，确定离开吗？",
  );
  const chapterMenuTrigger = useRef<HTMLButtonElement>(null);
  const selectedIndex = novel.chapters.findIndex(
    (item) => item.id === selected,
  );
  const chapterIndex =
    selectedIndex < 0 ? novel.chapters.length - 1 : selectedIndex;
  const chapter = novel.chapters[chapterIndex];
  const chapterSwitchLocked = importing;
  const showingThinkingChapter =
    thinkingChapter && selected === thinkingChapter.id;
  useEffect(() => {
    if (isEditing || !novel.chapters.length) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "f"
      ) {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEditing, novel.chapters.length]);
  const draftChapterIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of novel.chapters) {
      const text = draftTexts.get(item.id);
      if (text !== undefined && text !== item.text) ids.add(item.id);
    }
    return ids;
  }, [draftTexts, novel.chapters]);
  function hasDraft(chapter: Chapter) {
    return draftChapterIds.has(chapter.id);
  }
  const chapterEntries: ChapterIndexEntry[] = novel.chapters.map((item) => ({
    id: item.id,
    title: item.title,
    hasDraft: hasDraft(item),
  }));
  if (newChapterDraft) {
    const index =
      continuationIndex(novel, newChapterDraft.afterChapterId) ??
      novel.chapters.length;
    chapterEntries.splice(index, 0, {
      id: newChapterDraft.chapter.id,
      title: newChapterDraft.chapter.title,
      hasDraft: true,
    });
  }
  if (thinkingChapter) {
    chapterEntries.push({
      id: thinkingChapter.id,
      title: thinkingChapter.title,
      pending: true,
    });
  }
  const showingNewDraft = newChapterDraft?.chapter.id === selected;
  const readingChapterId =
    showingNewDraft || showingThinkingChapter ? selected : chapter?.id;
  const readingIndex = chapterEntries.findIndex(
    ({ id }) => id === readingChapterId,
  );
  const previousChapter = chapterEntries[readingIndex - 1];
  const nextChapter = chapterEntries[readingIndex + 1];
  const followNewChapter = useRef(true);
  const selectChapter = useCallback(
    (id: string) => {
      if (thinkingChapter) followNewChapter.current = id === thinkingChapter.id;
      setAppliedRewrite(undefined);
      setSelected(id);
    },
    [thinkingChapter],
  );
  useEffect(() => {
    if (!selected || !novel.chapters.some((item) => item.id === selected))
      return;
    writeReadingChapterId(roomKey, selected);
  }, [novel.chapters, roomKey, selected]);
  const { chapterAnchor, goToChapter } = useChapterNavigation({
    readingPanel,
    chapterId: readingChapterId ?? undefined,
    previousId: previousChapter?.id,
    nextId: nextChapter?.id,
    keyboardDisabled: isEditing || chapterSwitchLocked,
    onSelect: selectChapter,
  });
  const continuationHint = chapter
    ? `续写位置：「${chapter.title || chapterTitle(chapterIndex)}」之后，生成${chapterTitle(chapterIndex + 1)}。${chapterIndex < novel.chapters.length - 1 ? "会插入新章，参考前文及紧接着一章的开头。" : "参考范围：当前章及之前。"}`
    : "续写位置：第1章。参考范围：世界和小说设定。";
  const hasPlotPair = novel.chapters.some(({ text }, index) =>
    Boolean(text.trim() && novel.chapters[index + 1]?.text.trim()),
  );
  const disabled =
    !writer.ready || writer.busy || importing || readingDuringGeneration;
  const ended = room.status === "ended";
  const chapterActionsLocked =
    disabled || writer.saving || Boolean(writer.plotDraft);
  const newChapterLocked = chapterActionsLocked || Boolean(newChapterDraft);
  async function stageHistoryDraft(
    source: Novel,
    plan: HistoryPlan,
    question: string,
  ) {
    await stageNovelHistoryDraft({
      roomKey,
      roomVersion: room.version,
      source,
      plan,
      question,
      writer,
      chapterActionsLocked,
      ended,
      editorHasDraft: editorHasDraft.current,
      newChapterDraft,
      readingPanel,
      readingScroll,
      setEditingChapter,
      setNewChapterDraft,
      setPlotRestore,
      setPlotOpen,
      setSelected,
      setAppliedRewrite,
      setReadingDuringGeneration,
    });
  }

  function reuseChapterGoal(text: string) {
    if (newChapterLocked || ended) return false;
    void writer.updateChapterGoal(text);
    setComposerRequest((count) => count + 1);
    return true;
  }
  useRegisterPromptReuse(isEditing ? null : reuseChapterGoal);
  const generationOptions = {
    chapterGoal: novel.chapterGoal,
    words: novel.words,
  };
  function updateGenerationOptions(options: ChapterGenerationOptions) {
    writer.update({ ...novel, ...options }, { inputOnly: true });
  }
  function updateWritingSkills(skills: string[]) {
    writer.update({ ...novel, skills }, { versionLabel: "修改写作技法" });
  }
  function generateNextChapter() {
    if (newChapterLocked) return;
    const afterChapterId = chapter?.id ?? null;
    const next: Chapter = {
      id: crypto.randomUUID(),
      title: chapterTitle(chapterIndex + 1),
      text: "",
    };
    followNewChapter.current = true;
    if (
      !writer.generateChapter(next, afterChapterId, () => {
        setThinkingChapter(null);
        setReadingDuringGeneration(!followNewChapter.current);
        setEditingChapter({ chapter: next, mode: "chapter", afterChapterId });
      })
    )
      return;
    readingScroll.current = readingPanel.current?.scrollTop ?? 0;
    setSelected(next.id);
    setThinkingChapter(next);
  }
  function startNextChapterManually() {
    if (newChapterLocked) return;
    const afterChapterId = chapter?.id ?? null;
    const next: Chapter = {
      id: crypto.randomUUID(),
      title: chapterTitle(chapterIndex + 1),
      text: "",
    };
    readingScroll.current = readingPanel.current?.scrollTop ?? 0;
    writer.discardRewrite();
    writer.startManualChapter(next, afterChapterId);
    setEditingChapter({
      chapter: next,
      mode: "chapter",
      afterChapterId,
      manualNext: true,
    });
  }
  function resumeNewChapterDraft() {
    if (!newChapterDraft || chapterActionsLocked || discardingDraft) return;
    readingScroll.current = readingPanel.current?.scrollTop ?? 0;
    writer.discardRewrite();
    setEditingChapter({
      chapter: newChapterDraft.chapter,
      mode: "chapter",
      initialText: newChapterDraft.text,
      afterChapterId: newChapterDraft.afterChapterId,
      manualNext: newChapterDraft.manual,
    });
  }
  async function discardNewChapterDraft() {
    if (!newChapterDraft || chapterActionsLocked || discardingDraft) return;
    if (
      !(await confirm({
        title: "丢弃新章草稿",
        description: "确定丢弃这份新章草稿吗？",
        confirmLabel: "丢弃草稿",
        destructive: true,
      }))
    )
      return;
    setDiscardingDraft(true);
    try {
      if (!(await writer.clearDraftBackup())) return;
      setNewChapterDraft(null);
      setSelected(newChapterDraft.afterChapterId ?? null);
    } finally {
      setDiscardingDraft(false);
    }
  }
  function beginChapterRewrite(
    chapterId: string,
    range?: ChapterTextRange,
    draftText?: string,
    sourceDraftText?: string,
  ) {
    if (
      !writer.rewrite(chapterId, rewriteRequirements, {
        compactContext: Boolean(range) || compactContext,
        minimalContext: Boolean(range) && minimalContext,
        range,
        draftText,
        sourceDraftText,
      })
    )
      return false;
    setEditingChapter((current) =>
      current
        ? {
            ...current,
            mode: "rewrite",
            rewriteRange: range,
            rewriteBaseText:
              sourceDraftText !== undefined
                ? sourceDraftText
                : draftText !== undefined
                  ? current.rewriteBaseText
                  : undefined,
          }
        : current,
    );
    return true;
  }
  async function deleteChapter() {
    if (chapterActionsLocked || !chapter) return;
    if (
      !(await confirm({
        title: "删除章节",
        description: `删除“${chapter.title}”？删除前的正文可从「历史与版本」找回。`,
        confirmLabel: "删除章节",
        destructive: true,
      }))
    )
      return;
    const index = novel.chapters.findIndex((item) => item.id === chapter.id);
    const next = removeChapter(novel, chapter.id);
    if (
      await writer.update(next, {
        persistFirst: true,
        backupPrevious: true,
        expectedNovel: novel,
        versionLabel: `删除章节 · ${chapter.title}`,
      })
    )
      setSelected(next.chapters[Math.max(0, index - 1)]?.id ?? null);
  }
  const download = () => downloadNovelTxt(novel);
  const downloadMarkdown = () => downloadNovelMarkdown(novel);
  const downloadEpub = () => downloadNovelEpub(novel);
  const downloadWorkspace = () => downloadNovelWorkspace(novel);
  function downloadDrafts() {
    downloadNovelDraftsTxt({
      novel,
      draftTexts,
      conflictedPlot: writer.conflictedPlot,
      newChapterDraft,
    });
  }
  async function saveToServer() {
    if (
      !(await confirm({
        title: "保存到服务器",
        description:
          "用本地正文覆盖服务器文件。服务器上现在的正文会保留为唯一备份，更早的备份会被删除。",
        confirmLabel: "确认覆盖",
      }))
    )
      return;
    await writer.saveToServer();
  }
  async function syncFromServer() {
    if (newChapterDraft) throw new Error("请先保存草稿。");
    if (
      !(await confirm({
        title: "从服务器同步",
        description:
          "用服务器正文覆盖本地书名和章节。当前版本可从「历史与版本」恢复。文风和大纲会保留。",
        confirmLabel: "确认同步",
      }))
    )
      return;
    await writer.syncFromServer();
  }
  if (!ready) {
    return loadFailed ? (
      <NovelReadError
        title="小说存档读取失败"
        message={writer.error}
        onRetry={() => window.location.reload()}
      />
    ) : (
      <CreationRoomSkeleton />
    );
  }
  if (editingChapter && isEditing) {
    return (
      <NovelEditingBridge
        roomKey={roomKey}
        editingChapter={editingChapter}
        novel={novel}
        writer={writer}
        ended={ended}
        generationOptions={generationOptions}
        compactContext={compactContext}
        minimalContext={minimalContext}
        rewriteRequirements={rewriteRequirements}
        polishComposerRequest={polishComposerRequest}
        onCompactContextChange={setCompactContext}
        onMinimalContextChange={setMinimalContext}
        onRewriteRequirementsChange={setRewriteRequirements}
        onUpdateGenerationOptions={updateGenerationOptions}
        onUpdateWritingSkills={updateWritingSkills}
        onHistoryBlockedChange={setEditorHasDraft}
        onRequestPolishComposer={() =>
          setPolishComposerRequest((count) => count + 1)
        }
        onBeginChapterRewrite={beginChapterRewrite}
        onSetEditingChapter={setEditingChapter}
        onSetSelected={setSelected}
        onSetNewChapterDraft={setNewChapterDraft}
        onSetAppliedRewrite={setAppliedRewrite}
        onSetReadingDuringGeneration={setReadingDuringGeneration}
        onResetPolishComposerRequest={() => setPolishComposerRequest(0)}
      />
    );
  }
  const continueLocked = disabled || ended || Boolean(writer.plotDraft);
  const composerThinking =
    Boolean(showingThinkingChapter) ||
    (writer.busy &&
      writer.task === "chapter" &&
      !writer.compressing &&
      !writer.activePlotMode &&
      !readingDuringGeneration &&
      !waitingForText);
  const showComposerTrace =
    composerThinking ||
    (writer.task === "chapter" && writer.toolCalls.length > 0);
  const selectedSkillCount = selectedWritingSkillIds(novel.skills).length;
  const composer = newChapterDraft ? null : (
    <FloatingComposer
      label="继续创作下一章"
      badge={selectedSkillCount ? `${selectedSkillCount} 技法` : undefined}
      forceOpen={composerThinking}
      draft={generationOptions.chapterGoal.trim()}
      requestOpen={composerRequest}
      onFocusInput={() =>
        chapterGoalInput.current?.focus({ preventScroll: true })
      }
    >
      {showComposerTrace ? (
        <NovelComposerThinking
          active={composerThinking}
          label={
            writer.compressing
              ? "正在压缩模型上下文…"
              : composerThinking
                ? thinkingChapter
                  ? `${thinkingChapter.title}正在构思…`
                  : "正在构思…"
                : "本次构思过程"
          }
          tools={writer.toolCalls}
          phase={writer.runPhase}
          hasProse={Boolean(writer.preview.trim())}
          compact={Boolean(writer.preview.trim()) || !composerThinking}
        />
      ) : null}
      <ChapterGenerationForm
        embedded
        inputRef={chapterGoalInput}
        hint={continuationHint}
        options={generationOptions}
        skills={novel.skills}
        disabled={continueLocked || composerThinking}
        submitDisabled={!novel.title.trim() || composerThinking}
        submitLabel={composerThinking ? "构思中…" : "AI 续写"}
        onChange={updateGenerationOptions}
        onSkillsChange={updateWritingSkills}
        onGenerate={generateNextChapter}
        manualDisabled={newChapterLocked || composerThinking}
        onWriteManually={startNextChapterManually}
      />
    </FloatingComposer>
  );
  return (
    <ComposerDock composer={composer}>
      <div
        ref={readingPanel}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-gutter-stable @container-size"
        onScroll={(event) => onScrollTopChange(event.currentTarget.scrollTop)}
      >
        <div className="mx-auto flex w-full max-w-5xl xl:max-w-7xl flex-col gap-6 px-5 py-6 sm:px-8 [--reading-bottom-padding:calc(var(--composer-dock-height,0px)+1.5rem)] pb-(--reading-bottom-padding)">
          <NovelWorkspaceDialogs
            room={room}
            novel={novel}
            writer={writer}
            draftChapterIds={draftChapterIds}
            chapterActionsLocked={chapterActionsLocked}
            hasNewChapterDraft={Boolean(newChapterDraft)}
            ended={ended}
            fileMenuTrigger={fileMenuTrigger}
            contextOpen={contextOpen}
            onContextOpenChange={setContextOpen}
            searchOpen={searchOpen}
            onSearchOpenChange={setSearchOpen}
            outlineOpen={outlineOpen}
            onOutlineOpenChange={setOutlineOpen}
            reviewOpen={reviewOpen}
            onReviewOpenChange={setReviewOpen}
            reviewChapter={chapter}
            reviewChapterIndex={chapterIndex}
            onApplyReviewSuggestion={(targetChapter, suggestion) => {
              readingScroll.current = readingPanel.current?.scrollTop ?? 0;
              writer.discardRewrite();
              setRewriteRequirements(suggestion);
              setEditingChapter({ chapter: targetChapter, mode: "manual" });
              setPolishComposerRequest((count) => count + 1);
            }}
            storyBibleOpen={storyBibleOpen}
            onStoryBibleOpenChange={setStoryBibleOpen}
            onSelectChapter={goToChapter}
            onUsePlanForNext={(plan) => {
              reuseChapterGoal(
                plan.title ? `【${plan.title}】\n${plan.brief}` : plan.brief,
              );
            }}
            onRoomUpdated={onRoomUpdated}
          />
          <NovelFileControls
            roomKey={roomKey}
            toolbar={fileToolbar}
            triggerRef={fileMenuTrigger}
            disabled={chapterActionsLocked}
            canSummarize={!ended && Boolean(novel.title.trim())}
            hasChapters={novel.chapters.length > 0}
            importing={importing}
            onImportingChange={setImporting}
            onImport={async (imported) => {
              if (newChapterDraft) throw new Error("请先保存草稿。");
              if (
                !(await confirm({
                  title: "导入小说并覆盖",
                  description: `即将用 ${imported.chapters.length} 章覆盖当前 ${novel.chapters.length} 章、创作设置和剧情摘要。覆盖前的版本会保留为本地备份。`,
                  confirmLabel: "确认导入",
                  destructive: true,
                }))
              )
                return;
              const id = await writer.importNovel(imported);
              if (!id) return;
              setAppliedRewrite(undefined);
              setCompactContext(false);
              setSelected(id);
            }}
            onImportWorkspace={async (restoredNovel) => {
              if (newChapterDraft) throw new Error("请先保存草稿。");
              if (
                !(await confirm({
                  title: "恢复工作区备份",
                  description: `即将用备份中的《${restoredNovel.title || "未命名小说"}》（${restoredNovel.chapters.length} 章、含文风/大纲/技法与摘要）覆盖当前作品。覆盖前的版本会保留在作品版本中。`,
                  confirmLabel: "确认恢复",
                  destructive: true,
                }))
              )
                return;
              const saved = await writer.update(restoredNovel, {
                persistFirst: true,
                backupPrevious: true,
                restoreCheckpoint: true,
                expectedNovel: novel,
                versionLabel: "恢复工作区备份",
              });
              if (!saved) return;
              setAppliedRewrite(undefined);
              setCompactContext(false);
              setSelected(restoredNovel.chapters[0]?.id ?? null);
            }}
            onDownload={download}
            onDownloadMarkdown={downloadMarkdown}
            onDownloadEpub={downloadEpub}
            onDownloadWorkspace={downloadWorkspace}
            onDownloadDrafts={
              draftTexts.size || newChapterDraft || writer.conflictedPlot
                ? downloadDrafts
                : undefined
            }
            onFork={writer.createFork}
            onOpenContext={() => setContextOpen(true)}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenStoryBible={() => setStoryBibleOpen(true)}
            onSaveToServer={saveToServer}
            onSyncFromServer={syncFromServer}
            syncPrompt={writer.syncPrompt}
            serverSynced={writer.serverSynced}
            generationAction={generationAction}
          />
          <NovelReadingStatus writer={writer} plotOpen={plotOpen} />
          {chapter || thinkingChapter || showingNewDraft ? (
            <section
              ref={chapterAnchor}
              className="flex flex-col gap-4 min-h-[calc(100cqh-var(--reading-bottom-padding))]"
            >
              <ChapterReadingToolbar
                chapter={chapter}
                chapterEntries={chapterEntries}
                chapterId={readingChapterId ?? ""}
                readingIndex={readingIndex}
                thinking={Boolean(showingThinkingChapter)}
                showingNewDraft={showingNewDraft}
                hasDraft={Boolean(chapter && hasDraft(chapter))}
                switchLocked={chapterSwitchLocked}
                actionsLocked={chapterActionsLocked}
                plotLocked={
                  chapterActionsLocked || ended || Boolean(newChapterDraft)
                }
                deleteLocked={
                  chapterActionsLocked ||
                  newChapterDraft?.afterChapterId === chapter?.id
                }
                menuTrigger={chapterMenuTrigger}
                typography={typography}
                onTypographyChange={updateTypography}
                onOpenSearch={() => setSearchOpen(true)}
                onOpenOutline={() => setOutlineOpen(true)}
                onSelectChapter={goToChapter}
                onStop={writer.stop}
                onEditChapter={(chapter) => {
                  readingScroll.current = readingPanel.current?.scrollTop ?? 0;
                  writer.discardRewrite();
                  setEditingChapter({ chapter, mode: "manual" });
                }}
                onOpenPlot={() => {
                  if (!plotPending) writer.discardRewrite();
                  setPlotOpen(true);
                }}
                onOpenReview={() => setReviewOpen(true)}
                onDeleteChapter={() => void deleteChapter()}
              />
              {thinkingChapter && showingThinkingChapter ? (
                <NovelChapterWait
                  title={thinkingChapter.title}
                  compressing={writer.compressing}
                />
              ) : showingNewDraft && newChapterDraft ? (
                <NewChapterDraftActions
                  title={newChapterDraft.chapter.title}
                  disabled={chapterActionsLocked || discardingDraft}
                  backupFailed={writer.draftBackupFailed}
                  onEdit={resumeNewChapterDraft}
                  onDiscard={() => void discardNewChapterDraft()}
                />
              ) : chapter ? (
                <>
                  <PlotSheet
                    chapters={novel.chapters}
                    currentChapterId={chapter.id}
                    hasPlotPair={hasPlotPair}
                    open={plotOpen}
                    onOpenChange={(open) => {
                      setPlotOpen(open);
                      if (!open && !writer.busy) setPlotRestore(null);
                    }}
                    onCloseAutoFocus={(event) => {
                      event.preventDefault();
                      chapterMenuTrigger.current?.focus();
                    }}
                    writer={writer}
                    restored={plotRestore}
                    onApplied={(id) => {
                      setAppliedRewrite(undefined);
                      setSelected(id);
                      setPlotRestore(null);
                    }}
                  />
                  <ChapterReading
                    key={chapter.id}
                    title={chapter.title}
                    text={chapter.text}
                    brief={chapter.brief}
                    chapterPosition={chapterIndex + 1}
                    totalChapters={novel.chapters.length}
                    typography={typography}
                    reuseDisabled={continueLocked || Boolean(newChapterDraft)}
                    renameDisabled={chapterActionsLocked}
                    onRename={(title) => {
                      void writer.renameChapter(chapter.id, title);
                    }}
                    onReuseBrief={reuseChapterGoal}
                    appliedLength={
                      appliedRewrite?.chapterId === chapter.id
                        ? appliedRewrite.length
                        : undefined
                    }
                  />
                  <ChapterFooterNavigation
                    previousChapter={previousChapter}
                    nextChapter={nextChapter}
                    currentPosition={
                      readingIndex >= 0 ? readingIndex + 1 : undefined
                    }
                    totalChapters={chapterEntries.length}
                    disabled={chapterSwitchLocked}
                    onSelect={goToChapter}
                  />
                </>
              ) : null}
            </section>
          ) : (
            <EmptyNovelContinuation
              showQuickStarts={writer.showQuickStarts}
              disabled={disabled}
              onOpen={() => {
                if (!novel.chapterGoal.trim())
                  void writer.updateChapterGoal(firstChapterGoal);
                setComposerRequest((count) => count + 1);
              }}
              onSelectExample={reuseChapterGoal}
            />
          )}
        </div>
      </div>
    </ComposerDock>
  );
}
