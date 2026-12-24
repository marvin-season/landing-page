import { Button, DsIcon } from "@landing-page/design-system";
import type { KnowledgeOverviewViewProps } from "../_types";

export function KnowledgeOverviewView({
  backLinkSlot,
  badgeLabel,
  title,
  subtitle,
  featuresAriaLabel,
  features,
  footnote,
}: KnowledgeOverviewViewProps) {
  return (
    <>
      <Button variant="text" size="sm" asChild className="w-fit px-0">
        {backLinkSlot}
      </Button>

      <header className="flex flex-col items-start gap-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground">
          <DsIcon name="book-open" size="sm" className="text-primary" />
          {badgeLabel}
        </span>
        <h1 className="text-4xl font-semibold leading-tight text-foreground sm:text-5xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
          {subtitle}
        </p>
      </header>

      <section
        className="grid gap-5 border-t border-border/60 pt-8 sm:grid-cols-3 sm:gap-8"
        aria-label={featuresAriaLabel}
      >
        {features.map((feature) => (
          <article key={feature.id} className="space-y-3">
            <DsIcon name={feature.icon} size="lg" className="text-primary" />
            <h2 className="text-base font-medium">{feature.title}</h2>
            <p className="text-sm leading-7 text-muted-foreground">
              {feature.description}
            </p>
          </article>
        ))}
      </section>

      <p className="max-w-3xl text-xs leading-6 text-muted-foreground">
        {footnote}
      </p>
    </>
  );
}
