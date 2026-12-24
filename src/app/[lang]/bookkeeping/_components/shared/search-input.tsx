"use client";

import { Button, DsIcon, Input } from "@landing-page/design-system";
import { useLingui } from "@lingui/react/macro";
import { X } from "lucide-react";

export function SearchInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const { t } = useLingui();
  return (
    <div className="relative min-w-0">
      <DsIcon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        className="h-11 w-full rounded-lg bg-background pr-12 pl-9 text-base placeholder:text-sm border-border/60 shadow-none"
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-0 right-0 size-11 rounded-lg"
          aria-label={t`清空搜索`}
          onClick={() => onChange("")}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
