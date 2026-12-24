"use client";

import { cn } from "@landing-page/utils";
import * as React from "react";

interface RadioGroupContextValue {
  value: string;
  disabled?: boolean;
  onValueChange: (next: string) => void;
}

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(
  null,
);

function useRadioGroupContext() {
  const ctx = React.useContext(RadioGroupContext);
  if (!ctx) {
    throw new Error("RadioGroupItem must be rendered inside <RadioGroup>.");
  }
  return ctx;
}

export interface RadioGroupProps extends React.ComponentProps<"div"> {
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  onValueChange?: (value: string) => void;
}

export function RadioGroup({
  value,
  defaultValue = "",
  disabled,
  onValueChange,
  className,
  ...props
}: RadioGroupProps) {
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const currentValue = value !== undefined ? value : internalValue;

  const handleChange = React.useCallback(
    (next: string) => {
      if (disabled) return;
      if (value === undefined) {
        setInternalValue(next);
      }
      onValueChange?.(next);
    },
    [disabled, value, onValueChange],
  );

  const ctx = React.useMemo(
    () => ({ value: currentValue, disabled, onValueChange: handleChange }),
    [currentValue, disabled, handleChange],
  );

  return (
    <RadioGroupContext.Provider value={ctx}>
      <div
        role="radiogroup"
        data-slot="radio-group"
        className={cn("flex flex-wrap items-center gap-2", className)}
        {...props}
      />
    </RadioGroupContext.Provider>
  );
}

export interface RadioGroupItemProps extends React.ComponentProps<"button"> {
  value: string;
  showIndicator?: boolean;
}

export function RadioGroupItem({
  value,
  showIndicator = true,
  disabled,
  className,
  children,
  onClick,
  ...props
}: RadioGroupItemProps) {
  const ctx = useRadioGroupContext();
  const checked = ctx.value === value;
  const isDisabled = Boolean(disabled || ctx.disabled);

  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      data-slot="radio-group-item"
      data-state={checked ? "checked" : "unchecked"}
      disabled={isDisabled}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2 rounded-ds-radio border px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-primary bg-background text-foreground"
          : "border-border bg-background text-muted-foreground hover:text-foreground",
        className,
      )}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && !isDisabled) {
          ctx.onValueChange(value);
        }
      }}
      {...props}
    >
      {showIndicator ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-4 shrink-0 items-center justify-center rounded-full border",
            checked ? "border-primary" : "border-input",
          )}
        >
          {checked ? <span className="size-2 rounded-full bg-primary" /> : null}
        </span>
      ) : null}
      {children}
    </button>
  );
}
