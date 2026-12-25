import { Button, Card, CardContent, DsIcon } from "@landing-page/design-system";
import type { ThreadEmptyViewProps } from "../_types";

export function ThreadEmptyView({
  title,
  description,
  capabilities,
  presets,
  loading,
  onSelectPreset,
}: ThreadEmptyViewProps) {
  return (
    <div className="flex min-h-full items-center justify-center py-8">
      <div className="w-full max-w-3xl space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
            <DsIcon name="bot" size="lg" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {capabilities.map((item) => (
            <Card key={item.title}>
              <CardContent className="p-4">
                <DsIcon
                  name={item.icon}
                  size="lg"
                  className="mb-3 text-muted-foreground"
                />
                <h2 className="text-sm font-medium">{item.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="p-3">
            <div className="mb-2 flex items-center gap-2 px-1 text-xs font-medium text-muted-foreground">
              <DsIcon name="sparkles" size="sm" />
              Try a prompt
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {presets.map((preset) => (
                <Button
                  key={preset.text}
                  type="button"
                  variant="ghost"
                  disabled={loading}
                  onClick={() => onSelectPreset(preset.text)}
                  className="h-auto justify-start px-3 py-3 text-left text-xs"
                >
                  <DsIcon name={preset.icon} size="md" className="shrink-0" />
                  <span className="min-w-0 whitespace-normal">
                    {preset.label}
                  </span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
