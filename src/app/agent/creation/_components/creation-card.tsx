import { cn } from "@landing-page/utils";
import type { ReactNode } from "react";

export function CreationGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-5">
      {children}
    </div>
  );
}

export function CreationCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group relative flex items-start gap-3 min-w-0 border border-(--board-line) rounded-(--board-paper-radius) bg-card p-5 shadow-(--board-paper-shadow) flex-col has-[a:focus-visible]:border-(--board-ink) has-[a:hover]:border-(--board-ink)",
        className,
      )}
    >
      {children}
    </article>
  );
}

export function CreationCardFooter({ children }: { children: ReactNode }) {
  return (
    <div className="mt-auto flex w-full items-center justify-between gap-3 border-t border-dashed border-(--board-line) pt-3">
      {children}
    </div>
  );
}
