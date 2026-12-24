import { Card, CardContent, DsIcon } from "@landing-page/design-system";
import type { AdminHomeViewProps } from "../_types";

export function AdminHomeView({ heading, tools }: AdminHomeViewProps) {
  return (
    <>
      <header>
        <h1 className="text-xl font-semibold text-foreground">{heading}</h1>
      </header>
      <ul className="mt-8 flex flex-col gap-3">
        {tools.map((tool) => (
          <li key={tool.href}>
            {tool.linkWrapper(
              <Card className="transition-colors hover:bg-muted/60">
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {tool.title}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {tool.description}
                    </p>
                  </div>
                  <DsIcon
                    name="arrow-up-right"
                    size="md"
                    className="text-muted-foreground"
                  />
                </CardContent>
              </Card>,
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
