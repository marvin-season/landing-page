"use client";

import { Button, DsIcon, Input } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import type * as React from "react";

export interface SearchInputProps
  extends Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  clearLabel?: string;
  containerClassName?: string;
}

export function SearchInput({
  value,
  onValueChange,
  clearLabel = "Clear search",
  containerClassName,
  className,
  ...props
}: SearchInputProps) {
  return (
    <div
      data-slot="search-input"
      className={cn("relative flex items-center", containerClassName)}
    >
      <DsIcon
        name="search"
        size="sm"
        className="pointer-events-none absolute left-3 text-muted-foreground"
      />
      <Input
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn("pl-8", value ? "pr-8" : undefined, className)}
        {...props}
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={clearLabel}
          onClick={() => onValueChange("")}
          className="absolute right-1 size-6 text-muted-foreground hover:text-foreground"
        >
          <DsIcon name="x" size="sm" />
        </Button>
      ) : null}
    </div>
  );
}
