import {
  Button,
  Card,
  CardContent,
  DsIcon,
  Spinner,
} from "@landing-page/design-system";
import type { AgentHomeViewProps } from "../_types";

export function AgentHomeView({
  title,
  description,
  ctaLabel,
  notes,
  creating,
  onCreateConversation,
}: AgentHomeViewProps) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-6 md:py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
            <DsIcon name="bot" size="lg" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              {title}
            </h1>
            <p className="mx-auto max-w-lg text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          </div>
        </div>

        <Button
          size="md"
          onClick={onCreateConversation}
          disabled={creating}
          className="gap-2 px-5"
        >
          {creating ? <Spinner size="md" /> : <DsIcon name="plus" size="md" />}
          {ctaLabel}
        </Button>

        <div className="grid w-full gap-2 sm:grid-cols-3">
          {notes.map((note) => (
            <Card key={note.title} className="text-left">
              <CardContent className="p-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium">
                  <DsIcon name="arrow-right" size="sm" />
                  {note.title}
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  {note.text}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
