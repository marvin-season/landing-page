"use client";

import { Button, Textarea } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  confirmAgentNavigation,
  useUnsavedNavigation,
} from "@/app/agent/_components/use-unsaved-navigation";
import { ComposerDock, FloatingComposer } from "../floating-composer";
import { ChapterDiffView } from "./chapter-diff-view";
import { writeChapterEditorDraft } from "./chapter-editor-drafts";
import { ChapterEditorHeader } from "./chapter-editor-header";
import { ChapterRewriteForm } from "./chapter-generation-form";
import { useRegisterPromptReuse } from "./chapter-prompt-reuse";
import {
  type ChapterTextRange,
  type ChapterTextSelection,
  replaceTextRange,
  textareaSelectionRange,
} from "./chapter-text";
import { type Chapter, maxChapterLength } from "./model";
import { useNovelConfirm } from "./novel-confirm-dialog";
import { NovelComposerThinking } from "./novel-tool-trace";
import { editorProseClasses, useNovelTypography } from "./novel-typography";
import { useCaretHighlight } from "./use-caret-highlight";
import { useChapterEditorDraft } from "./use-chapter-editor-draft";
import type { useNovel } from "./use-novel";
import { useTextReveal } from "./use-text-reveal";

export function ChapterEditor({
  roomKey,
  base,
  chapters,
  initialText,
  generation,
  writer,
  ended,
  compactContext,
  onCompactContextChange,
  minimalContext,
  onMinimalContextChange,
  onSave,
  onSelectChapter,
  onExit,
  rewriteRequirements,
  onRewriteRequirementsChange,
  skills,
  onSkillsChange,
  composerRequest,
  onRequestComposer,
  onBeginChapterRewrite,
  onDiscardRewrite,
  onHistoryBlockedChange,
}: {
  roomKey: string;
  base: Chapter;
  chapters: readonly Chapter[];
  initialText?: string;
  generation?:
    | {
        kind: "chapter";
        onGenerate: () => boolean;
        onResume?: (existingText: string) => boolean;
        renderForm: (props: {
          disabled: boolean;
          onGenerate: () => void;
          onResume?: () => void;
        }) => ReactNode;
      }
    | { kind: "rewrite"; range?: ChapterTextRange; baseText?: string };
  writer: Pick<
    ReturnType<typeof useNovel>,
    | "busy"
    | "generationStopped"
    | "draftIncomplete"
    | "draftBackupFailed"
    | "backupDraftText"
    | "error"
    | "stop"
    | "preview"
    | "toolCalls"
    | "runPhase"
    | "task"
  >;
  ended: boolean;
  compactContext: boolean;
  onCompactContextChange: (checked: boolean) => void;
  minimalContext: boolean;
  onMinimalContextChange: (checked: boolean) => void;
  onSave: (chapter: Chapter) => Promise<boolean>;
  onSelectChapter: (id: string) => void;
  onExit: () => void | Promise<void>;
  skills?: string[];
  onSkillsChange?: (skills: string[]) => void;
  rewriteRequirements: string;
  onRewriteRequirementsChange: (requirements: string) => void;
  composerRequest: number;
  onDiscardRewrite: () => void;
  onHistoryBlockedChange: (blocked: boolean) => void;
  onRequestComposer: () => void;
  onBeginChapterRewrite: (
    range?: ChapterTextRange,
    draftText?: string,
    sourceDraftText?: string,
  ) => boolean;
}) {
  const confirm = useNovelConfirm();
  const { typography } = useNovelTypography();
  const proseTypography = editorProseClasses(typography);
  const [draft, setDraft] = useState(() =>
    initialText === undefined ? base : { ...base, text: initialText },
  );
  // 本轮 AI 续写或润色的多版本候稿（最多保留 3 份，切换对比不丢上一稿）。
  const [candidates, setCandidates] = useState<
    Array<{ id: string; text: string }>
  >([]);
  const [useGeneratedText, setUseGeneratedText] = useState(
    initialText === undefined,
  );
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [draftConflict, setDraftConflict] = useState(false);
  const [showDiff, setShowDiff] = useState(false);
  const [target, setTarget] = useState<ChapterTextSelection | null>(null);
  const [appliedRange, setAppliedRange] = useState<ChapterTextRange | null>(
    null,
  );
  const editor = useRef<HTMLTextAreaElement>(null);
  const polishInput = useRef<HTMLTextAreaElement>(null);
  const seenSelection = useRef("");
  const [selectionExpand, setSelectionExpand] = useState(0);
  const focusedNewChapter = useRef(false);
  const generatedScrollTop = useRef<number | null>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const pendingSelection = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingCaret = useRef<number | null>(null);
  const generatingDraft = Boolean(generation);
  const isRewrite = generation?.kind === "rewrite";
  const rewriteRange = isRewrite ? generation.range : undefined;
  const rewriteSourceText =
    isRewrite && generation.baseText !== undefined
      ? generation.baseText
      : base.text;
  const isNewChapter = !chapters.some((chapter) => chapter.id === base.id);
  const waitingForRewrite =
    isRewrite && useGeneratedText && !writer.preview.trim();
  const rewriteThinking = writer.busy && waitingForRewrite;
  const showingPreview =
    generatingDraft && useGeneratedText && !waitingForRewrite;
  const draftText = showingPreview
    ? replaceTextRange(rewriteSourceText, writer.preview, rewriteRange)
    : draft.text;
  const draftStatus = useChapterEditorDraft(
    roomKey,
    base.id,
    !isNewChapter && !waitingForRewrite,
    draftText === base.text ? undefined : draftText,
    base.text,
    (text, conflict) => {
      setDraft((current) => ({ ...current, text }));
      setDraftConflict(conflict);
    },
  );
  const draftLoading = draftStatus === "loading";
  const draftReadFailed = draftStatus === "read-error";
  const draftUnavailable = draftLoading || draftReadFailed;
  const draftWriting = draftStatus === "saving";
  const draftWriteFailed = draftStatus === "write-error";
  const currentDraft = generation ? { ...base, text: draftText } : draft;
  const { visibleLength, visibleText, revealPending, resetReveal } =
    useTextReveal({
      baseText: rewriteSourceText,
      draftText,
      preview: writer.preview,
      showingPreview,
      isRewrite,
      rewriteRange,
      generationStopped: writer.generationStopped,
    });
  const editorText = draftLoading ? "" : visibleText;
  const editorBusy = writer.busy || revealPending;
  const canReturnWhileGenerating = generatingDraft && writer.busy;
  const dirty =
    draftText !== base.text &&
    (!generatingDraft || !useGeneratedText || Boolean(draftText.trim()));
  useLayoutEffect(() => {
    onHistoryBlockedChange(dirty || draftUnavailable || draftWriting || saving);
    return () => onHistoryBlockedChange(false);
  }, [dirty, draftUnavailable, draftWriting, onHistoryBlockedChange, saving]);
  const exceedsSoftLimit = draftText.length > maxChapterLength;
  const selectedRange =
    target ??
    (!showingPreview && !appliedRange && draftText === base.text
      ? rewriteRange
      : undefined);
  const highlight = draftLoading
    ? null
    : showingPreview && rewriteRange
      ? { start: rewriteRange.start, end: rewriteRange.start + visibleLength }
      : (selectedRange ?? appliedRange);
  const hasHighlight = Boolean(highlight);
  const cannotSave =
    !dirty ||
    draftUnavailable ||
    saving ||
    editorBusy ||
    ((generatingDraft || isNewChapter) && !draftText.trim());
  const isPassage = Boolean(target || rewriteRange);
  const polishLabel = isPassage ? "润色选段" : "润色本章";
  const polishAvailable = !showDiff && (!generation || isRewrite);
  const polishNeedsSave = !generatingDraft && isNewChapter;
  useUnsavedNavigation(
    !canReturnWhileGenerating &&
      (draftWriting || (dirty && (isNewChapter || draftWriteFailed))),
    isNewChapter
      ? "新章尚未保存为正文，确定离开吗？"
      : draftWriting
        ? "正在将草稿保存到本机，确定离开吗？"
        : "草稿未能保存到本机，确定离开吗？",
  );
  useRegisterPromptReuse((text) => {
    if (editorBusy || ended || saving || showDiff || !polishAvailable)
      return false;
    onRewriteRequirementsChange(text);
    if (polishAvailable) onRequestComposer();
    return true;
  });

  useLayoutEffect(() => {
    if (focusedNewChapter.current || generation || !isNewChapter) return;
    focusedNewChapter.current = true;
    editor.current?.focus({ preventScroll: true });
  }, [generation, isNewChapter]);

  useLayoutEffect(() => {
    const input = editor.current;
    if (!showingPreview || !visibleText || !input) return;
    // Updating the textarea value can move the viewport to the caret.
    input.scrollTop = generatedScrollTop.current ?? input.scrollHeight;
  }, [showingPreview, visibleText]);

  useLayoutEffect(() => {
    if (!isRewrite || editorBusy || !useGeneratedText) return;
    if (showingPreview) {
      setDraft({ ...base, text: draftText });
      if (rewriteRange)
        setAppliedRange({
          start: rewriteRange.start,
          end: rewriteRange.start + writer.preview.length,
        });
    }
    setUseGeneratedText(false);
  }, [
    base,
    draftText,
    editorBusy,
    isRewrite,
    rewriteRange,
    showingPreview,
    useGeneratedText,
    writer.preview,
  ]);

  useLayoutEffect(() => {
    const caret = pendingCaret.current;
    const input = editor.current;
    if (target || caret === null || !input) return;
    pendingCaret.current = null;
    input.focus({ preventScroll: true });
    input.setSelectionRange(caret, caret);
  }, [target]);

  const syncMirror = useCallback(() => {
    const input = editor.current;
    const layer = mirror.current;
    if (!input || !layer) return;
    layer.style.width = `${input.clientWidth}px`;
    layer.scrollTop = input.scrollTop;
  }, []);

  const {
    caretMirrorRef: caretMirror,
    caretBarRef: caretBar,
    placeCaretBar,
  } = useCaretHighlight({
    editorRef: editor,
    enabled: !showDiff,
    textVersion: editorText,
  });

  useLayoutEffect(() => {
    const input = editor.current;
    if (!hasHighlight || showDiff || !input) return;
    const observer = new ResizeObserver(syncMirror);
    observer.observe(input);
    return () => observer.disconnect();
  }, [hasHighlight, showDiff, syncMirror]);

  // Keep the highlight aligned after a streamed update changes the textarea's scroll position.
  // biome-ignore lint/correctness/useExhaustiveDependencies: visibleText is the committed mirror and textarea text
  useLayoutEffect(() => {
    if (hasHighlight && !showDiff) syncMirror();
  }, [hasHighlight, showDiff, syncMirror, visibleText]);

  useEffect(() => () => clearTimeout(pendingSelection.current), []);

  const saveRef = useRef<() => void>(() => {});
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current();
      } else if (event.key === "Escape" && showDiff && !editorBusy && !saving) {
        event.preventDefault();
        setShowDiff(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorBusy, saving, showDiff]);

  const selectionKey = target ? `${target.start}:${target.end}` : "";
  useLayoutEffect(() => {
    if (selectionKey && selectionKey !== seenSelection.current)
      setSelectionExpand((count) => count + 1);
    seenSelection.current = selectionKey;
  }, [selectionKey]);

  function closeRewrite() {
    if (writer.busy) return;
    clearTimeout(pendingSelection.current);
    setTarget(null);
  }

  async function save() {
    if (cannotSave) return;
    if (
      draftConflict &&
      !(await confirm({
        title: "覆盖当前正文",
        description: "这份草稿基于旧正文。确定用它替换现在的章节正文？",
        confirmLabel: "确认替换",
      }))
    )
      return;
    clearTimeout(pendingSelection.current);
    if (!isRewrite) closeRewrite();
    setSaving(true);
    setSaveFailed(false);
    if (generation) {
      setDraft(currentDraft);
      setUseGeneratedText(false);
    }
    try {
      const saved = await onSave(currentDraft);
      setSaveFailed(!saved);
      if (saved) {
        setCandidates([]);
        setDraftConflict(false);
        setAppliedRange(null);
        setShowDiff(false);
      }
    } finally {
      setSaving(false);
    }
  }
  saveRef.current = () => void save();

  async function discardDraft() {
    if (
      dirty &&
      !(await confirm({
        title: "放弃草稿",
        description: "放弃草稿，恢复已保存的正文？",
        confirmLabel: "放弃草稿",
        destructive: true,
      }))
    )
      return;
    setSaving(true);
    try {
      await writeChapterEditorDraft(roomKey, base.id, undefined);
      onDiscardRewrite();
      setDraft(base);
      setCandidates([]);
      setDraftConflict(false);
      setUseGeneratedText(false);
      setShowDiff(false);
      setSaveFailed(false);
      setAppliedRange(null);
      closeRewrite();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  function deleteSelection() {
    if (!target || editorBusy) return;
    const { start, end } = target;
    const before = draft.text.slice(0, start);
    pendingCaret.current = before.replace(/\r\n?/g, "\n").length;
    const text = before + draft.text.slice(end);
    if (isNewChapter) writer.backupDraftText(text);
    setDraft({ ...draft, text });
    setAppliedRange(null);
    closeRewrite();
  }

  function stashCandidate(text: string, preserveId?: string) {
    if (!text.trim()) return;
    setCandidates((current) => {
      if (current.some((item) => item.text === text)) return current;
      const nextItem = { id: crypto.randomUUID(), text };
      if (current.length < 3) return [...current, nextItem];
      const evictIndex = current.findIndex((item) => item.id !== preserveId);
      const remaining =
        evictIndex >= 0
          ? current.filter((_, index) => index !== evictIndex)
          : current.slice(1);
      return [...remaining, nextItem];
    });
  }

  function submitPolish() {
    if (
      (generation && !isRewrite) ||
      saving ||
      ended ||
      editorBusy ||
      draftUnavailable ||
      polishNeedsSave
    )
      return;
    const range = isRewrite ? rewriteRange : (target ?? undefined);
    const activeSource = isRewrite ? draftText : draft.text;
    if (
      !(
        range && !isRewrite
          ? activeSource.slice(range.start, range.end)
          : draftText
      ).trim()
    )
      return;
    const sourceDraftText =
      !isRewrite && draft.text !== base.text ? draft.text : undefined;
    if (isRewrite && draftText.trim()) stashCandidate(draftText);
    if (
      !onBeginChapterRewrite(
        range,
        isRewrite ? draftText : undefined,
        sourceDraftText,
      )
    )
      return;
    clearTimeout(pendingSelection.current);
    generatedScrollTop.current = range
      ? (editor.current?.scrollTop ?? 0)
      : null;
    setTarget(null);
    resetReveal();
    setUseGeneratedText(true);
    setSaveFailed(false);
  }

  const polishThinking =
    polishAvailable &&
    writer.busy &&
    (rewriteThinking ||
      writer.task === "rewrite" ||
      Boolean(writer.toolCalls.length));
  const showPolishTrace =
    polishThinking ||
    (polishAvailable &&
      writer.task === "rewrite" &&
      writer.toolCalls.length > 0);
  const showChapterTrace =
    generation?.kind === "chapter" &&
    (writer.busy || writer.toolCalls.length > 0);
  const polishComposer = (
    <FloatingComposer
      label={polishLabel}
      badge={target ? `已选 ${target.end - target.start} 字` : undefined}
      forceOpen={polishThinking}
      draft={rewriteRequirements.trim()}
      requestOpen={composerRequest}
      expandRequest={selectionExpand}
      onFocusInput={() => polishInput.current?.focus({ preventScroll: true })}
    >
      {showPolishTrace ? (
        <NovelComposerThinking
          active={polishThinking}
          label={
            polishThinking
              ? rewriteThinking
                ? writer.toolCalls.length
                  ? "挂载技法中…"
                  : "思考中…"
                : "正在润色…"
              : "本次构思过程"
          }
          tools={writer.toolCalls}
          phase={writer.runPhase}
          hasProse={Boolean(writer.preview.trim())}
          compact={Boolean(writer.preview.trim()) || !polishThinking}
        />
      ) : null}
      <ChapterRewriteForm
        embedded
        isPassage={isPassage}
        inputRef={polishInput}
        requirements={rewriteRequirements}
        onChange={onRewriteRequirementsChange}
        skills={skills}
        onSkillsChange={onSkillsChange}
        compactContext={compactContext}
        onCompactContextChange={onCompactContextChange}
        minimalContext={minimalContext}
        onMinimalContextChange={onMinimalContextChange}
        disabled={
          ended ||
          saving ||
          editorBusy ||
          draftUnavailable ||
          (target
            ? !draft.text.slice(target.start, target.end).trim()
            : !draftText.trim())
        }
        submitDisabled={polishNeedsSave || polishThinking}
        submitLabel={
          rewriteThinking
            ? "思考中…"
            : editorBusy
              ? "正在润色…"
              : isRewrite
                ? "继续润色草稿"
                : polishNeedsSave
                  ? "保存章节后可润色"
                  : polishLabel
        }
        onGenerate={submitPolish}
        onDelete={target ? deleteSelection : undefined}
      />
    </FloatingComposer>
  );

  const statusLabel =
    generation && editorBusy
      ? rewriteThinking
        ? writer.toolCalls.length
          ? "挂载技法中…"
          : "思考中…"
        : draftText
          ? "正在生成…"
          : "等待输出…"
      : saving
        ? "保存中…"
        : draftLoading
          ? "读取草稿中…"
          : draftReadFailed
            ? "草稿读取失败"
            : draftWriteFailed
              ? "草稿未能保存到本机"
              : saveFailed
                ? "保存章节失败"
                : draftWriting
                  ? "保存草稿中…"
                  : dirty && !isNewChapter
                    ? "草稿已存本机"
                    : generatingDraft || dirty
                      ? "未保存"
                      : "已保存";

  return (
    <ComposerDock composer={polishAvailable ? polishComposer : null}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <ChapterEditorHeader
          base={base}
          chapters={chapters}
          isNewChapter={isNewChapter}
          isRewrite={isRewrite}
          hasGeneration={Boolean(generation)}
          writerBusy={writer.busy}
          editorBusy={editorBusy}
          saving={saving}
          ended={ended}
          dirty={dirty}
          showDiff={showDiff}
          canReturnWhileGenerating={canReturnWhileGenerating}
          draftWriting={draftWriting}
          draftWriteFailed={draftWriteFailed}
          statusError={Boolean(
            draftReadFailed || draftWriteFailed || (dirty && saveFailed),
          )}
          statusLabel={statusLabel}
          visibleLength={visibleText.length}
          selectedLength={target ? target.end - target.start : undefined}
          exceedsSoftLimit={exceedsSoftLimit}
          cannotSave={cannotSave}
          onExit={async () => {
            if (canReturnWhileGenerating) {
              await onExit();
              return;
            }
            if (!isNewChapter && !confirmAgentNavigation()) return;
            if (isNewChapter) setSaving(true);
            try {
              await onExit();
            } finally {
              if (isNewChapter) setSaving(false);
            }
          }}
          onSelectChapter={(value) => {
            closeRewrite();
            setShowDiff(false);
            onSelectChapter(value);
          }}
          onDiscardDraft={() => void discardDraft()}
          onStopGeneration={writer.stop}
          onToggleDiff={(next) => {
            if (next && target) closeRewrite();
            setShowDiff(next);
          }}
          onSave={() => void save()}
        />
        {draftConflict ? (
          <p role="alert" className="px-5 py-2 text-sm text-muted-foreground">
            正文已更新，这份草稿基于旧版本。保存前请查看修改。
          </p>
        ) : null}
        {showDiff ? (
          <section className="flex min-h-0 flex-1 flex-col gap-3 p-4 pt-3">
            {saveFailed && writer.error ? (
              <p role="alert" className="text-xs text-destructive">
                {writer.error}
              </p>
            ) : null}
            <ChapterDiffView base={base} draft={currentDraft} />
          </section>
        ) : (
          <div className="mx-auto flex min-h-0 w-full flex-1 flex-col px-5 py-4 sm:px-8">
            <section className="mx-auto flex min-h-0 min-w-0 w-full max-w-3xl xl:max-w-4xl flex-1 flex-col gap-2 rounded-(--board-paper-radius) border border-(--board-line) bg-card p-1 shadow-(--board-paper-shadow) sm:p-4">
              {candidates.length > 0 && !editorBusy ? (
                <div className="flex flex-wrap items-center gap-1.5 border-b border-dashed border-(--board-line) px-2 pb-2 text-xs">
                  <span className="text-muted-foreground">本轮候稿：</span>
                  {candidates.map((candidate, index) => {
                    const active = draftText === candidate.text;
                    return (
                      <Button
                        key={candidate.id}
                        type="button"
                        size="sm"
                        variant={active ? "soft" : "ghost"}
                        className="h-6 px-2 text-xs tabular-nums"
                        onClick={() => {
                          stashCandidate(draftText, candidate.id);
                          setUseGeneratedText(false);
                          if (isNewChapter)
                            writer.backupDraftText(candidate.text);
                          setDraft({ ...draft, text: candidate.text });
                        }}
                      >
                        候稿 {index + 1}（{candidate.text.length}字）
                      </Button>
                    );
                  })}
                  {!candidates.some((item) => item.text === draftText) &&
                  draftText.trim() ? (
                    <span className="rounded-md bg-(--board-selected) px-2 py-0.5 text-xs font-medium text-(--board-ink) tabular-nums">
                      当前稿（{draftText.length}字）
                    </span>
                  ) : null}
                </div>
              ) : null}
              <div
                className={cn(
                  "relative flex min-h-48 flex-1 overflow-clip",
                  polishAvailable &&
                    "[--editor-bottom-padding:calc(var(--composer-dock-height,0px)+1.5rem)]",
                )}
              >
                <div
                  ref={caretBar}
                  aria-hidden
                  className="pointer-events-none absolute top-px right-px left-px bg-foreground/5"
                  style={{ visibility: "hidden" }}
                />
                <div
                  ref={caretMirror}
                  aria-hidden
                  className={cn(
                    "pointer-events-none invisible absolute inset-px overflow-clip wrap-break-word whitespace-pre-wrap px-3 pt-2",
                    proseTypography,
                  )}
                />
                {highlight ? (
                  <div
                    ref={mirror}
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute inset-px overflow-hidden wrap-break-word whitespace-pre-wrap px-3 pt-2 text-transparent",
                      proseTypography,
                      polishAvailable ? "pb-(--editor-bottom-padding)" : "pb-2",
                    )}
                  >
                    {visibleText.slice(0, highlight.start)}
                    <mark className="text-transparent bg-primary/25">
                      {visibleText.slice(highlight.start, highlight.end)}
                    </mark>
                    {visibleText.slice(highlight.end)}
                    {"\u200b"}
                  </div>
                ) : null}
                <Textarea
                  ref={editor}
                  variant="plain"
                  aria-label="章节正文"
                  readOnly={editorBusy || saving || draftUnavailable}
                  value={editorText}
                  onScroll={(event) => {
                    const { scrollTop } = event.currentTarget;
                    if (generatingDraft && useGeneratedText) {
                      const { scrollHeight, clientHeight } =
                        event.currentTarget;
                      generatedScrollTop.current =
                        !rewriteRange &&
                        scrollHeight - clientHeight - scrollTop <= 2
                          ? null
                          : scrollTop;
                    }
                    syncMirror();
                    placeCaretBar(scrollTop);
                  }}
                  onBlur={() => clearTimeout(pendingSelection.current)}
                  onPointerDown={() => clearTimeout(pendingSelection.current)}
                  onChange={(event) => {
                    clearTimeout(pendingSelection.current);
                    if (target) closeRewrite();
                    setAppliedRange(null);
                    setUseGeneratedText(false);
                    if (isNewChapter)
                      writer.backupDraftText(event.target.value);
                    setDraft({ ...draft, text: event.target.value });
                  }}
                  onSelect={(event) => {
                    if (
                      generatingDraft ||
                      saving ||
                      draftUnavailable ||
                      writer.busy
                    )
                      return;
                    const input = event.currentTarget;
                    clearTimeout(pendingSelection.current);
                    pendingSelection.current = setTimeout(() => {
                      if (document.activeElement !== input) return;
                      const {
                        selectionStart,
                        selectionEnd,
                        selectionDirection,
                      } = input;
                      const selection = textareaSelectionRange(
                        draft.text,
                        selectionStart,
                        selectionEnd,
                        selectionDirection,
                      );
                      if (!selection) {
                        if (target) closeRewrite();
                        return;
                      }
                      if (
                        target?.start === selection.start &&
                        target.end === selection.end
                      )
                        return;
                      setAppliedRange(null);
                      setTarget(selection);
                      if (!compactContext) onCompactContextChange(true);
                    }, 100);
                  }}
                  className={cn(
                    "relative min-h-48 flex-1 resize-none focus:border-transparent",
                    proseTypography,
                    polishAvailable && "pb-(--editor-bottom-padding)",
                    selectedRange && "selection:bg-transparent",
                  )}
                />
              </div>
              {isNewChapter && writer.draftBackupFailed ? (
                <p role="alert" className="text-xs text-destructive">
                  草稿未能保存到本机，请重试或先保存章节。
                </p>
              ) : null}
              {generation || target || saveFailed || writer.error ? (
                <>
                  {writer.error ? (
                    <p
                      role={writer.draftIncomplete ? "status" : "alert"}
                      className={cn(
                        "text-xs",
                        writer.draftIncomplete
                          ? "text-muted-foreground"
                          : "text-destructive",
                      )}
                    >
                      {writer.error}
                    </p>
                  ) : null}
                  {generation?.kind === "chapter" ? (
                    <div className="flex flex-col gap-2">
                      {showChapterTrace ? (
                        <NovelComposerThinking
                          active={writer.busy}
                          label={
                            writer.busy
                              ? writer.preview.trim()
                                ? "正在生成…"
                                : writer.toolCalls.length
                                  ? "挂载技法中…"
                                  : "思考中…"
                              : "本次构思过程"
                          }
                          tools={writer.toolCalls}
                          phase={writer.runPhase}
                          hasProse={Boolean(writer.preview.trim())}
                          compact={
                            Boolean(writer.preview.trim()) || !writer.busy
                          }
                        />
                      ) : null}
                      {generation.renderForm({
                        disabled: ended || saving || editorBusy,
                        onResume:
                          generation.onResume &&
                          draftText.trim() &&
                          (writer.draftIncomplete || writer.generationStopped)
                            ? () => {
                                if (generation.onResume?.(draftText)) {
                                  generatedScrollTop.current = null;
                                  resetReveal(draftText.length);
                                  setUseGeneratedText(true);
                                  setSaveFailed(false);
                                }
                              }
                            : undefined,
                        onGenerate: () => {
                          void (async () => {
                            if (
                              dirty &&
                              !(await confirm({
                                title: "重新生成草稿",
                                description:
                                  "重新生成后会保留当前稿在「本轮候稿」中供切换对比，确定继续吗？",
                                confirmLabel: "重新生成",
                              }))
                            )
                              return;
                            if (draftText.trim()) stashCandidate(draftText);
                            if (generation.onGenerate()) {
                              generatedScrollTop.current = null;
                              resetReveal();
                              setUseGeneratedText(true);
                              setSaveFailed(false);
                            }
                          })();
                        },
                      })}
                    </div>
                  ) : null}
                </>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </ComposerDock>
  );
}
