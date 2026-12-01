"use client";

import { cn } from "@landing-page/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  worldsHomePath,
  worldsTemplatesPath,
  worldsWorksPath,
} from "@/lib/worlds-paths";

const items = [
  {
    href: worldsHomePath,
    label: "首页",
  },
  {
    href: worldsWorksPath,
    label: "我的作品",
  },
  {
    href: worldsTemplatesPath,
    label: "预设模板",
  },
] as const;

export function WorldLobbyNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  return (
    <nav
      className="col-span-2 row-start-2 grid grid-cols-3 rounded-lg bg-muted p-1 sm:col-span-1 sm:col-start-2 sm:row-start-1"
      aria-label="开放世界分区"
    >
      {items.map((item) => {
        const active = item.href === pathname;
        return (
          <Link
            key={item.href}
            href={item.href}
            scroll={false}
            prefetch={!active && (signedIn || item.href === worldsHomePath)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors sm:min-w-24",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
