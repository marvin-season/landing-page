import type { ReactNode } from "react";
import { auth } from "@/auth";
import { WorldLobbyNav } from "../_components/world-lobby-nav";
import { WorldSignOutButton } from "../_components/world-sign-out-button";

export default async function WorldLobbyLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const signedIn = Boolean(session?.user?.id);

  return (
    <div
      lang="zh-CN"
      className="flex h-full min-h-0 flex-col bg-background text-foreground"
    >
      <header className="shrink-0 border-b border-border">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:px-8 lg:px-12">
          <span className="col-start-1 row-start-1 font-serif text-lg">
            开放世界
          </span>
          <WorldLobbyNav signedIn={signedIn} />
          {signedIn ? (
            <WorldSignOutButton className="col-start-2 row-start-1 justify-self-end sm:col-start-3" />
          ) : null}
        </div>
      </header>
      {children}
    </div>
  );
}
