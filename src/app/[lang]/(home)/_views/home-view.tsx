import { Button, Card, CardContent, Tag } from "@landing-page/design-system";
import type { CSSProperties, ReactNode } from "react";
import type { HomeNavCardItem, HomeViewProps } from "../_types";

const getRevealStyle = (delay: number): CSSProperties =>
  ({ "--home-reveal-delay": `${delay}ms` }) as CSSProperties;

export function HomeNavCardView({
  item,
  linkWrapper,
}: {
  item: HomeNavCardItem;
  linkWrapper: (children: ReactNode) => ReactNode;
}) {
  return (
    <div className="flex shrink-0 pr-4">
      {linkWrapper(
        <Card
          data-featured={item.featured || undefined}
          className="group relative flex h-full w-64 shrink-0 flex-col overflow-hidden transition-all duration-300 ease-out hover:z-10 hover:-translate-y-1 hover:scale-[1.02] hover:border-primary/40 hover:shadow-lg motion-reduce:transform-none data-[featured=true]:border-primary/40 data-[featured=true]:bg-linear-to-br data-[featured=true]:from-primary/10 data-[featured=true]:via-card data-[featured=true]:to-chart-2/10 data-[featured=true]:ring-1 data-[featured=true]:ring-primary/25"
        >
          <CardContent className="flex h-full flex-col p-4">
            <div className="mb-3 flex items-start justify-between gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-primary/5 text-primary transition-colors duration-300 group-hover:bg-primary/10">
                {item.iconSlot}
              </span>
              <Tag size="compact">{item.badge}</Tag>
            </div>
            <h3 className="text-sm font-semibold leading-snug text-foreground transition-colors duration-300 group-hover:text-primary">
              {item.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {item.description}
            </p>
            <span className="mt-auto block pt-3 text-xs font-medium text-primary opacity-60 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100 group-focus-visible:opacity-100">
              {item.actionLabel}
            </span>
          </CardContent>
        </Card>,
      )}
    </div>
  );
}

export function HomeView({
  hero,
  navigationTitle,
  navigationCarouselSlot,
}: HomeViewProps) {
  return (
    <main
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-5 py-10 sm:px-8 sm:py-14 lg:py-20">
        <section className="grid min-h-[62dvh] items-center gap-10 md:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.75fr)]">
          <div className="home-reveal flex flex-col items-start">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
              {hero.eyebrowIcon}
              {hero.eyebrow}
            </span>
            <h1 className="max-w-3xl text-xl font-semibold leading-none tracking-normal text-foreground sm:text-6xl lg:text-7xl">
              {hero.name}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
              {hero.title}
              <span className="mx-2 text-border">/</span>
              {hero.subtitle}
            </p>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {hero.summary}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button variant="default" size="lg" asChild>
                {hero.primaryCtaSlot}
              </Button>
              <Button variant="outline" size="lg" asChild>
                {hero.secondaryCtaSlot}
              </Button>
            </div>
          </div>

          <div
            className="home-reveal relative mx-auto flex aspect-square w-full max-w-85 items-center justify-center md:ml-auto"
            style={getRevealStyle(120)}
          >
            {hero.avatarSlot}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div
            className="home-reveal select-none text-sm font-semibold uppercase tracking-widest text-muted-foreground"
            style={getRevealStyle(180)}
          >
            {navigationTitle}
          </div>
          <div
            className="home-reveal flex flex-col gap-3"
            style={getRevealStyle(260)}
          >
            {navigationCarouselSlot}
          </div>
        </section>
      </div>
    </main>
  );
}
