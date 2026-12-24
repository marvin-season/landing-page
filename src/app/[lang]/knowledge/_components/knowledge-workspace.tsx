"use client";

import { Button, DsIcon } from "@landing-page/design-system";
import { Trans, useLingui } from "@lingui/react/macro";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { DocumentChat } from "./document/chat";
import {
  DOCUMENT_FILE_ACCEPT,
  type DocumentQuote,
  documentContentFromSource,
  formatFileSize,
  type KnowledgeDocument,
} from "./document/model";
import { DocumentPreview } from "./document/preview";
import { SAMPLE_DOCUMENTS, sampleFormatLabel } from "./document/samples";
import { useDocumentSession } from "./use-document-session";
import type { KnowledgeChatHandle } from "./use-knowledge-chat";

function KnowledgeDocumentPanes({
  source,
  notice,
  onDocumentError,
}: {
  source: KnowledgeDocument;
  notice?: string;
  onDocumentError: (message: string) => void;
}) {
  const [locateQuote, setLocateQuote] = useState<DocumentQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const chatRef = useRef<KnowledgeChatHandle>(null);
  const onQuote = useCallback((quote: DocumentQuote) => {
    chatRef.current?.setQuote(quote);
  }, []);
  const onPrompt = useCallback((quote: DocumentQuote, text: string) => {
    chatRef.current?.ask(text, quote);
  }, []);
  const onLocate = useCallback((quote: DocumentQuote) => {
    setLocateQuote({ ...quote });
  }, []);

  return (
    <div className="flex min-h-0 w-full flex-auto flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div
        id="knowledge-panel-document"
        className="relative h-[65dvh] w-full shrink-0 border-b border-border/60 lg:h-auto lg:min-h-0 lg:w-1/2 lg:border-r lg:border-b-0 lg:border-border/60"
      >
        <div className="absolute inset-0 flex flex-col">
          <DocumentPreview
            document={source}
            onError={onDocumentError}
            onQuote={onQuote}
            onPrompt={onPrompt}
            locateQuote={locateQuote}
            busy={busy}
          />
        </div>
      </div>
      <div
        id="knowledge-panel-chat"
        className="flex h-full w-full flex-col lg:min-h-0 lg:w-1/2"
      >
        <DocumentChat
          ref={chatRef}
          document={source}
          notice={notice}
          onLocate={onLocate}
          onBusyChange={setBusy}
        />
      </div>
    </div>
  );
}

export function KnowledgeWorkspace() {
  const { t } = useLingui();
  const reducedMotion = useReducedMotion();
  const {
    source,
    uploadError,
    documentError,
    reading,
    dragging,
    inputRef,
    onDocumentError,
    upload,
    openSample,
    removeDocument,
    dropTargetProps,
  } = useDocumentSession();
  const content = source ? documentContentFromSource(source) : null;
  const notice =
    documentError ??
    (content && !content.text
      ? t`No selectable text was found. Scanned PDFs need OCR before text-based questions can be answered.`
      : content?.truncated
        ? t`This is a long document. The first 60,000 characters are prepared for chat; quote a specific passage to include text from later pages.`
        : undefined);

  return (
    <section
      aria-label={t`Default workspace`}
      className="relative flex min-h-0 flex-1 flex-col"
      {...dropTargetProps}
    >
      <input
        ref={inputRef}
        type="file"
        accept={DOCUMENT_FILE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label={t`Upload document`}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length) void upload(files);
        }}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-card/70">
            <DsIcon name="folder-open" size="md" className="text-primary" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-medium">
              <Trans>Default workspace</Trans>
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              <Trans>No account needed · PDF & Markdown</Trans>
            </p>
          </div>
        </div>
        {source ? (
          <div className="flex max-w-full items-center gap-2">
            <span
              className="max-w-40 truncate text-xs text-muted-foreground"
              title={source.file.name}
            >
              {source.file.name}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatFileSize(source.file.size)}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={reading}
            >
              <DsIcon name="replace" size="sm" />
              <Trans>Replace</Trans>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={t`Remove document`}
              onClick={removeDocument}
            >
              <DsIcon name="x" size="md" />
            </Button>
          </div>
        ) : null}
      </div>

      {uploadError ? (
        <p
          className="mb-4 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive shrink-0 max-h-24 overflow-y-auto"
          role="alert"
        >
          {uploadError}
        </p>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        {source ? (
          <motion.div
            key={source.id}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex min-h-[75dvh] max-h-full w-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card/70 shadow-sm"
          >
            <KnowledgeDocumentPanes
              source={source}
              notice={notice}
              onDocumentError={onDocumentError}
            />
          </motion.div>
        ) : (
          <motion.div
            key="upload"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={reading}
              className="group flex min-h-100 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-14 text-center transition-colors duration-300 hover:border-primary/50 hover:bg-primary/3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait motion-reduce:transition-none"
            >
              <span className="mb-6 flex size-14 items-center justify-center rounded-2xl border border-primary/10 bg-primary/5 text-primary transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transform-none motion-reduce:transition-none">
                {reading ? (
                  <DsIcon
                    name="loader-circle"
                    className="size-6 animate-spin motion-reduce:animate-none"
                  />
                ) : (
                  <DsIcon name="upload" className="size-6" />
                )}
              </span>
              <span className="text-xl font-medium">
                <Trans>Bring a document. Start a conversation.</Trans>
              </span>
              <span className="mt-3 text-sm leading-6 text-muted-foreground">
                <Trans>
                  Drop a PDF or Markdown file here, or click to browse.
                </Trans>
              </span>
              <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-muted/70 px-3 py-1.5 text-xs text-muted-foreground">
                <DsIcon name="file-text" className="size-3.5" />
                <Trans>PDF up to 20 MB · Markdown up to 1 MB</Trans>
              </span>
            </button>
            <div className="mt-4 space-y-3">
              <h3 className="text-xs font-medium text-muted-foreground">
                <Trans>Try a sample document</Trans>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {SAMPLE_DOCUMENTS.map((sample) => (
                  <button
                    key={sample.path}
                    type="button"
                    disabled={reading}
                    onClick={() => void openSample(sample)}
                    className="flex min-w-0 items-center gap-3 rounded-xl border border-border/60 bg-card/50 p-4 text-left transition-colors duration-200 hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none"
                  >
                    <DsIcon
                      name="file-text"
                      className="size-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 space-y-1">
                      <span
                        className="block truncate text-sm font-medium"
                        title={sample.title}
                      >
                        {sample.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {sample.name}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary">
                      {sampleFormatLabel(sample.kind)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {dragging ? (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-background/90 backdrop-blur-sm">
          <p className="flex items-center gap-3 text-sm font-medium text-primary">
            <DsIcon name="upload" size="lg" />
            <Trans>Drop to open this document</Trans>
          </p>
        </div>
      ) : null}
      {reading && source ? (
        <p
          className="mt-3 flex items-center gap-2 text-xs text-muted-foreground shrink-0"
          role="status"
        >
          <DsIcon
            name="loader-circle"
            size="sm"
            className="animate-spin motion-reduce:animate-none"
          />
          <Trans>Reading document…</Trans>
        </p>
      ) : null}
    </section>
  );
}
