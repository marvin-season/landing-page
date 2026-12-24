"use client";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DsIcon,
} from "@landing-page/design-system";
import { ThemeSwitcher } from "./theme-switcher";

export function ThemeMenu() {
  return (
    <div className="fixed top-3 right-3 z-50 sm:top-4 sm:right-4">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Theme">
            <DsIcon name="palette" size="md" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 p-3">
          <ThemeSwitcher />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
