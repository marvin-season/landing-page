"use client";

import { SearchInput as BaseSearchInput } from "@landing-page/biz-ui";
import { useLingui } from "@lingui/react/macro";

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
    <BaseSearchInput
      value={value}
      onValueChange={onChange}
      aria-label={label}
      placeholder={label}
      clearLabel={t`清空搜索`}
      autoComplete="off"
      containerClassName="min-w-0"
      className="h-11 w-full rounded-lg border-border/60 bg-background pr-12 pl-9 text-base shadow-none placeholder:text-sm"
    />
  );
}
