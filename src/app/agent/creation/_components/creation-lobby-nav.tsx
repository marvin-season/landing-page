"use client";

import { cn } from "@landing-page/utils";
import { LayoutTemplate, LibraryBig, PanelsTopLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  creationHomePath,
  creationTemplatesPath,
  creationWorksPath,
} from "@/lib/creation-paths";

const items = [
  {
    href: creationHomePath,
    label: "首页",
    icon: PanelsTopLeft,
  },
  {
    href: creationWorksPath,
    label: "我的作品",
    icon: LibraryBig,
  },
  {
    href: creationTemplatesPath,
    label: "模板",
    icon: LayoutTemplate,
  },
] as const;

export function CreationLobbyNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  return (
    <nav
      className="col-span-2 row-start-2 grid grid-cols-3 gap-1 sm:col-span-1 sm:col-start-2 sm:row-start-1"
      aria-label="创作分区"
    >
      {items.map((item) => {
        const active = item.href === pathname;
        return (
          <Link
            key={item.href}
            href={item.href}
            scroll={false}
            prefetch={!active && (signedIn || item.href === creationHomePath)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors sm:min-w-24",
              active
                ? "bg-(--board-selected) text-(--board-ink)"
                : "text-muted-foreground hover:bg-(--board-hover) hover:text-(--board-ink)",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
