import {
  Button,
  Card,
  CardContent,
  DsIcon,
  Tag,
} from "@landing-page/design-system";
import type { ChangelogViewProps } from "../_types";

export function ChangelogView({
  releases,
  eyebrowLabel,
  heading,
  description,
  versionsHeading,
  currentBadgeLabel,
  backLinkSlot,
  ctaLinkSlot,
}: ChangelogViewProps) {
  return (
    <main
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:py-20">
        <Button variant="text" size="sm" asChild className="w-fit px-0">
          {backLinkSlot}
        </Button>

        <header className="flex flex-col items-start gap-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <DsIcon name="history" size="sm" className="text-primary" />
            {eyebrowLabel}
          </span>
          <h1 className="text-4xl font-semibold leading-tight text-foreground sm:text-5xl">
            {heading}
          </h1>
          <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
            {description}
          </p>
        </header>

        <nav>
          <h2 className="sr-only">{versionsHeading}</h2>
          <ul className="flex flex-wrap gap-2">
            {releases.map((release) => (
              <li key={release.version}>
                <Button variant="outline" size="sm" asChild>
                  <a href={`#${release.version}`}>
                    {release.version}
                    <span className="sr-only"> {release.branch}</span>
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        </nav>

        <ol className="relative space-y-8 border-l border-border pl-6 sm:pl-8">
          {releases.map((release) => (
            <li
              key={release.version}
              id={release.version}
              className="relative scroll-mt-8"
            >
              <span
                aria-hidden="true"
                className="absolute top-5 -left-9.5 flex size-7 items-center justify-center rounded-full border border-border bg-background text-primary sm:-left-11.5"
              >
                <DsIcon name={release.icon} size="sm" />
              </span>
              <Card>
                <CardContent className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag size="compact">{release.version}</Tag>
                    {release.current ? (
                      <Tag size="compact">{currentBadgeLabel}</Tag>
                    ) : null}
                    <time
                      dateTime={release.date}
                      className="text-xs text-muted-foreground"
                    >
                      {release.date}
                    </time>
                    <code className="text-xs text-muted-foreground">
                      {release.branch}
                    </code>
                  </div>
                  <h2 className="mt-4 text-xl font-semibold text-foreground">
                    {release.title}
                  </h2>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">
                    {release.summary}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {release.highlights.map((highlight, index) => (
                      <li
                        key={index}
                        className="flex gap-2 text-sm leading-7 text-foreground"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                        />
                        {highlight}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>

        <Button variant="default" size="lg" asChild className="w-fit">
          {ctaLinkSlot}
        </Button>
      </div>
    </main>
  );
}
