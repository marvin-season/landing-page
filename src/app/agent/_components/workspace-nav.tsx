"use client";

import { DsIcon, type DsIconName } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { usePathname } from "next/navigation";
import { Link } from "@/components/link/link";
import { isCreationPath } from "./agent-paths";

const items: ReadonlyArray<{
  href: string;
  label: string;
  creation: boolean;
  icon: DsIconName;
}> = [
  { href: "/agent", label: "对话", creation: false, icon: "message-square" },
  { href: "/agent/creation", label: "创作", creation: true, icon: "book-open" },
];

export function WorkspaceNav({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const isCreation = isCreationPath(pathname);

  return (
    <nav
      className={cn("grid grid-cols-2 rounded-lg bg-muted p-0.5", className)}
      aria-label="工作区"
    >
      {items.map((item) => {
        const active = item.creation === isCreation;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <DsIcon
              name={item.icon}
              size="sm"
              className="shrink-0"
              aria-hidden
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
