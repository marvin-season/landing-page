import { PencilRuler } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { creationHomePath } from "@/lib/creation-paths";
import { CreationLobbyNav } from "../_components/creation-lobby-nav";
import { CreationPageFrame } from "../_components/creation-page-frame";
import { CreationSignOutButton } from "../_components/creation-sign-out-button";

export default async function CreationLobbyLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  const signedIn = Boolean(session?.user?.id);

  return (
    <div lang="zh-CN" className="flex h-full min-h-0 flex-col text-foreground">
      <header className="shrink-0 overflow-hidden pt-3 scrollbar-gutter-stable">
        <CreationPageFrame>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-xl border border-(--board-line) bg-background px-3 py-2 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:px-4">
            <Link
              href={creationHomePath}
              aria-label="返回创作首页"
              className="col-start-1 row-start-1 flex w-fit items-center gap-2 rounded-md px-1.5 py-1 font-(family-name:--board-script) text-xl font-semibold hover:bg-(--board-hover) hover:text-(--board-ink)"
            >
              <PencilRuler className="size-5 -rotate-6 text-(--board-ink)" />
              创作
            </Link>
            <CreationLobbyNav signedIn={signedIn} />
            {signedIn ? (
              <CreationSignOutButton className="col-start-2 row-start-1 justify-self-end sm:col-start-3" />
            ) : null}
          </div>
        </CreationPageFrame>
      </header>
      {children}
    </div>
  );
}
