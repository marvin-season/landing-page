import { Button, DsIcon } from "@landing-page/design-system";
import Link from "next/link";
import type { CreationHomeViewProps } from "../_types";

export function CreationHomeView({
  title,
  description,
  worksHref,
  worksLabel,
  templatesHref,
  templatesLabel,
  sampleChapterLabel,
  sampleTitle,
  sampleNote,
  footnote,
  excerptSlot,
}: CreationHomeViewProps) {
  return (
    <div className="grid items-center gap-10 py-4 md:grid-cols-[0.85fr_1.15fr] md:gap-14 md:py-14">
      <section>
        <h1 className="font-(family-name:--board-script) text-5xl leading-tight font-semibold sm:text-6xl">
          {title}
        </h1>
        <p className="mt-5 max-w-sm text-base leading-8 text-muted-foreground">
          {description}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <Button asChild size="lg">
            <Link href={worksHref}>
              {worksLabel}
              <DsIcon name="arrow-right" size="md" data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={templatesHref}>{templatesLabel}</Link>
          </Button>
        </div>
      </section>
      <section aria-label="创作片段示例" className="relative">
        <article className="rounded-(--board-paper-radius) border border-(--board-line) bg-card px-5 pt-8 pb-7 shadow-(--board-paper-shadow) sm:px-8">
          <p className="mb-2 text-xs text-muted-foreground">
            {sampleChapterLabel}
          </p>
          <h2 className="font-(family-name:--board-script) text-3xl font-semibold">
            {sampleTitle}
          </h2>
          <div className="mt-5 min-h-44 border-t border-dashed border-(--board-line) pt-4 font-book leading-8">
            {excerptSlot}
          </div>
        </article>
        <aside className="relative mx-3 -mt-2 ml-auto flex w-fit max-w-[90%] rotate-1 items-start gap-2 rounded-sm bg-(--board-note) px-4 py-3 text-sm shadow-sm">
          <DsIcon name="notebook-pen" size="md" className="shrink-0" />
          {sampleNote}
        </aside>
      </section>
      <p className="border-l-2 border-(--board-line) pl-3 text-xs leading-6 text-muted-foreground md:col-span-2">
        {footnote}
      </p>
    </div>
  );
}
