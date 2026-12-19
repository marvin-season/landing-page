import { PencilRuler } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { worldsHomePath } from "@/lib/worlds-paths";
import { WorldLobbyNav } from "../_components/world-lobby-nav";
import { WorldPageFrame } from "../_components/world-page-frame";
import { WorldSignOutButton } from "../_components/world-sign-out-button";

export default async function WorldLobbyLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const signedIn = Boolean(session?.user?.id);

  return (
    <div lang="zh-CN" className="flex h-full min-h-0 flex-col text-foreground">
      <header className="shrink-0 overflow-hidden pt-3 scrollbar-gutter-stable">
        <WorldPageFrame>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-xl border border-(--board-line) bg-background px-3 py-2 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:px-4">
            <Link
              href={worldsHomePath}
              aria-label="返回开放世界首页"
              className="col-start-1 row-start-1 flex w-fit items-center gap-2 rounded-md px-1.5 py-1 font-(family-name:--board-script) text-xl font-semibold hover:bg-(--board-hover) hover:text-(--board-ink)"
            >
              <PencilRuler className="size-5 -rotate-6 text-(--board-ink)" />
              开放世界
            </Link>
            <WorldLobbyNav signedIn={signedIn} />
            {signedIn ? (
              <WorldSignOutButton className="col-start-2 row-start-1 justify-self-end sm:col-start-3" />
            ) : null}
          </div>
        </WorldPageFrame>
      </header>
      {children}
    </div>
  );
}
