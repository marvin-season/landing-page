import {
  Button,
  Card,
  CardContent,
  DsIcon,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tag,
} from "@landing-page/design-system";
import type { ResumeViewProps } from "../_types";

export function ResumeView({
  backLinkSlot,
  eyebrow,
  authorName,
  authorRole,
  headline,
  lead,
  signals,
  prospectsHeading,
  prospectsLead,
  prospects,
  horizonsHeading,
  horizonsLead,
  horizons,
  principlesHeading,
  principlesLead,
  principles,
  closingQuote,
  closingNote,
  actionSlots,
}: ResumeViewProps) {
  const defaultHorizonId = horizons[0]?.id ?? "";

  return (
    <main
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-20 px-5 pt-14 pb-20 sm:px-8 sm:pt-16 lg:gap-24 lg:py-24">
        <header className="flex flex-col gap-10">
          <div className="flex flex-wrap items-center justify-between gap-4 pr-24 sm:pr-28">
            <Button variant="text" size="sm" asChild className="w-fit px-0">
              {backLinkSlot}
            </Button>
            <span className="inline-flex items-center gap-2 text-xs font-medium tracking-wider text-muted-foreground">
              <DsIcon name="brain-circuit" size="sm" className="text-primary" />
              {eyebrow}
            </span>
          </div>

          <div className="grid gap-10 border-t border-border pt-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-6 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold tracking-tight text-foreground">
                  {authorName}
                </span>
                <span aria-hidden="true" className="text-border">
                  /
                </span>
                <span className="text-sm text-muted-foreground">
                  {authorRole}
                </span>
              </div>

              <h1 className="text-balance text-3xl font-semibold leading-snug tracking-tight text-foreground sm:text-4xl lg:text-5xl lg:leading-tight">
                {headline}
              </h1>

              <p className="max-w-2xl text-base leading-8 text-muted-foreground">
                {lead}
              </p>
            </div>

            <aside className="flex flex-col justify-between gap-6 border-t border-border pt-6 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              {signals.map((signal) => (
                <div key={signal.label} className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium tracking-wider text-primary">
                    {signal.label}
                  </span>
                  <p className="text-sm leading-6 text-foreground">
                    {signal.value}
                  </p>
                </div>
              ))}
            </aside>
          </div>
        </header>

        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {prospectsHeading}
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {prospectsLead}
            </p>
          </div>

          <ol className="divide-y divide-border border-y border-border">
            {prospects.map((item) => (
              <li
                key={item.index}
                className="grid gap-5 py-8 sm:py-10 lg:grid-cols-12 lg:gap-8"
              >
                <div className="flex flex-col gap-3 lg:col-span-5">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold tabular-nums text-primary">
                      {item.index}
                    </span>
                    <Tag size="compact">{item.tag}</Tag>
                  </div>
                  <h3 className="text-lg font-semibold leading-snug text-foreground sm:text-xl">
                    {item.title}
                  </h3>
                </div>

                <div className="flex flex-col gap-3 lg:col-span-7">
                  <p className="text-sm leading-7 text-foreground sm:text-base">
                    {item.summary}
                  </p>
                  <p className="text-sm leading-7 text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {horizonsHeading}
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {horizonsLead}
            </p>
          </div>

          <Tabs defaultValue={defaultHorizonId} className="gap-6">
            <TabsList className="max-w-full overflow-x-auto">
              {horizons.map((horizon) => (
                <TabsTrigger key={horizon.id} value={horizon.id}>
                  {horizon.tabLabel}
                </TabsTrigger>
              ))}
            </TabsList>

            {horizons.map((horizon) => (
              <TabsContent key={horizon.id} value={horizon.id}>
                <Card>
                  <CardContent className="flex flex-col gap-6 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                      <span className="text-xs font-semibold tracking-widest text-primary tabular-nums">
                        {horizon.timeframe}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {horizon.signal}
                      </span>
                    </div>

                    <div className="flex flex-col gap-3">
                      <h3 className="text-xl font-semibold leading-snug text-foreground sm:text-2xl">
                        {horizon.headline}
                      </h3>
                      <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                        {horizon.summary}
                      </p>
                    </div>

                    <ul className="grid gap-3 pt-1">
                      {horizon.shifts.map((shift) => (
                        <li
                          key={shift}
                          className="flex items-start gap-3 text-sm leading-7 text-foreground"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary"
                          />
                          <span>{shift}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </section>

        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {principlesHeading}
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {principlesLead}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {principles.map((group) => (
              <Card key={group.label} className="h-full">
                <CardContent className="flex h-full flex-col gap-5 p-6">
                  <div className="flex items-center justify-between gap-3">
                    <Tag size="compact">{group.label}</Tag>
                    <DsIcon
                      name={group.icon}
                      size="md"
                      className="text-primary"
                    />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {group.title}
                  </h3>
                  <ul className="flex flex-col gap-3">
                    {group.items.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm leading-7 text-muted-foreground"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2.5 size-1.5 shrink-0 rounded-full bg-border"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <footer className="flex flex-col gap-8 border-t border-border pt-12">
          <blockquote className="max-w-3xl border-l-2 border-primary pl-5 text-lg font-medium leading-8 text-foreground sm:text-xl sm:leading-9">
            {closingQuote}
          </blockquote>

          <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
            {closingNote}
          </p>

          <div className="flex flex-wrap gap-3">
            {actionSlots.map((slot, index) => (
              <div key={index}>{slot}</div>
            ))}
          </div>
        </footer>
      </div>
    </main>
  );
}
