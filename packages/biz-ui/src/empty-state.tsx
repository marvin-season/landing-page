import { DsIcon, type DsIconName } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import type * as React from "react";

export interface EmptyStateProps
  extends Omit<React.ComponentProps<"div">, "title"> {
  icon?: DsIconName;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  children,
  ...props
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-ds-card border border-dashed border-border bg-card px-6 py-10 text-center",
        className,
      )}
      {...props}
    >
      {icon ? (
        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <DsIcon name={icon} size="lg" />
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description ? (
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
      {children}
    </div>
  );
}
