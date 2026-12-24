"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  DsIcon,
  type DsIconName,
} from "@landing-page/design-system";
import { useEffect, useState } from "react";
import { type Theme, themeNames, useTheme } from "@/hooks/use-theme";

const themeIcons: Record<Theme, DsIconName> = {
  light: "sun",
  dark: "moon",
  system: "monitor",
};

const themeShortNames: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export function ThemePicker({
  display = "short",
}: {
  display?: "short" | "label";
}) {
  const { theme, themes, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const resolvedTheme = mounted ? theme : "system";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Theme"
          className="cursor-pointer bg-transparent p-0 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
        >
          {(display === "label" ? themeNames : themeShortNames)[resolvedTheme]}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuRadioGroup
          value={mounted ? theme : undefined}
          onValueChange={(value) => setTheme(value as Theme)}
        >
          {themes.map((themeValue) => (
            <DropdownMenuRadioItem key={themeValue} value={themeValue}>
              <DsIcon name={themeIcons[themeValue]} size="md" />
              {themeNames[themeValue]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
