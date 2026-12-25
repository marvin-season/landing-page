"use client";

import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { PenLine } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export function ComposerDock({
  composer,
  children,
}: {
  composer: ReactNode;
  children: ReactNode;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const [dockNode, setDockNode] = useState<HTMLElement | null>(null);
  const setDock = useCallback((footer: HTMLElement | null) => {
    setDockNode(footer);
  }, []);

  useLayoutEffect(() => {
    const container = pane.current;
    if (!container || !dockNode) return;

    const syncHeight = () => {
      container.style.setProperty(
        "--composer-dock-height",
        `${dockNode.offsetHeight}px`,
      );
    };
    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(dockNode, { box: "border-box" });
    return () => observer.disconnect();
  }, [dockNode]);

  return (
    <div ref={pane} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {children}
      {composer ? (
        <footer
          ref={setDock}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pt-1 pb-4 sm:px-6 sm:pb-6"
        >
          {composer}
        </footer>
      ) : null}
    </div>
  );
}

export function FloatingComposer({
  label,
  draft,
  badge,
  forceOpen = false,
  requestOpen = 0,
  expandRequest = 0,
  onFocusInput,
  children,
}: {
  label: string;
  draft?: string;
  badge?: string;
  forceOpen?: boolean;
  requestOpen?: number;
  /** Opens the composer without moving focus, so a text selection can stay put. */
  expandRequest?: number;
  onFocusInput: () => void;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const focusInput = useRef(onFocusInput);
  focusInput.current = onFocusInput;
  const open = expanded || forceOpen;

  useLayoutEffect(() => {
    if (!requestOpen) return;
    setExpanded(true);
    requestAnimationFrame(() => focusInput.current());
  }, [requestOpen]);

  useLayoutEffect(() => {
    if (!expandRequest) return;
    setExpanded(true);
  }, [expandRequest]);

  useEffect(() => {
    if (!open || forceOpen) return;

    function collapseIfOutside(target: EventTarget | null) {
      if (!(target instanceof Node)) return;
      if (root.current?.contains(target)) return;
      setExpanded(false);
    }

    // 点到浮窗外：收起。用 pointerdown 覆盖「失焦到不可聚焦区域」。
    function onPointerDown(event: PointerEvent) {
      collapseIfOutside(event.target);
    }

    // Tab 等焦点挪出浮窗：收起。不在展开瞬间误伤，因为焦点仍在内部或刚移入。
    function onFocusIn(event: Event) {
      collapseIfOutside(event.target);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (document.querySelector("[role='listbox'], [role='dialog']")) return;
      setExpanded(false);
    }

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [forceOpen, open]);

  return (
    <div ref={root}>
      <Collapsible
        open={open}
        onOpenChange={(next) => {
          if (!next && forceOpen) return;
          setExpanded(next);
          if (next) requestAnimationFrame(() => focusInput.current());
        }}
        className={cn(
          "relative mx-auto min-h-11 w-full rounded-(--board-paper-radius) border border-(--board-line) bg-card/95 shadow-(--board-paper-shadow) transition-[max-width] duration-200 ease-out motion-reduce:transition-none pointer-events-auto backdrop-blur-sm focus-within:border-(--board-ink)",
          open ? "max-w-3xl" : "max-w-sm",
        )}
      >
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={label}
            className={cn(
              "absolute inset-x-0 top-0 h-11 w-full min-w-0 justify-start gap-2.5 rounded-(--board-paper-radius) px-3.5 text-sm font-normal hover:bg-(--board-hover) transition-opacity duration-150 motion-reduce:transition-none",
              open && "invisible pointer-events-none opacity-0",
            )}
          >
            <PenLine data-icon="inline-start" className="text-(--board-ink)" />
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-left",
                !draft && "text-muted-foreground",
              )}
            >
              {draft || label}
            </span>
            {badge ? (
              <span className="shrink-0 rounded-md bg-(--board-selected) px-1.5 py-0.5 text-[11px] font-medium text-(--board-ink)">
                {badge}
              </span>
            ) : null}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent
          variant="collapse"
          inert={!open}
          className="data-[state=open]:[&>[data-slot=collapsible-body]]:overflow-visible"
        >
          <div className="relative flex flex-col gap-3 p-3 sm:px-4">
            {children}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
