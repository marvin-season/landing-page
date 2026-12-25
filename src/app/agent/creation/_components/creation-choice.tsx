import { Button } from "@landing-page/design-system";
import type { ReactNode } from "react";

export function CreationChoice({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      aria-pressed={selected}
      onClick={onSelect}
      className="justify-start gap-2 rounded-md px-3 text-sm aria-pressed:bg-(--board-selected) aria-pressed:text-(--board-ink)"
    >
      {children}
    </Button>
  );
}
