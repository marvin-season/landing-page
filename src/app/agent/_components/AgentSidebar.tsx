"use client";

import {
  Button,
  DsIcon,
  Sheet,
  SheetContent,
  SheetTrigger,
  Spinner,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { isCreationPath } from "./agent-paths";
import {
  type AgentUser,
  DesktopRailButton,
  DesktopRailLink,
  UserFooter,
} from "./agent-sidebar-chrome";
import { ThreadListContent, useCreateThread } from "./thread-list-content";
import { WorkspaceNav } from "./workspace-nav";

function DesktopCollapsedContent({
  user,
  onExpand,
}: {
  user?: AgentUser;
  onExpand: () => void;
}) {
  const createMutation = useCreateThread();

  return (
    <div className="flex h-full w-full animate-in fade-in-0 flex-col items-center py-3 duration-200">
      <div className="flex w-full flex-col items-center gap-2">
        <DesktopRailButton label="展开侧边栏" onClick={onExpand}>
          <DsIcon name="chevron-right" size="md" />
        </DesktopRailButton>
        <DesktopRailLink href="/agent" label="对话" active>
          <DsIcon name="message-square" size="md" />
        </DesktopRailLink>
        <DesktopRailLink href="/agent/creation" label="创作" active={false}>
          <DsIcon name="book-open" size="md" />
        </DesktopRailLink>
        <DesktopRailButton
          label="新建对话"
          onClick={() => createMutation.mutate(undefined)}
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? (
            <Spinner size="md" />
          ) : (
            <DsIcon name="plus" size="md" />
          )}
        </DesktopRailButton>
      </div>

      <div className="mt-auto flex w-full flex-col items-center">
        {user ? (
          <UserFooter user={user} compact />
        ) : (
          <DesktopRailButton
            label="退出登录"
            onClick={() => signOut({ callbackUrl: "/auth" })}
          >
            <DsIcon name="external-link" size="md" />
          </DesktopRailButton>
        )}
      </div>
    </div>
  );
}

type AgentSidebarProps = {
  user?: AgentUser;
};

export function AgentSidebar({ user }: AgentSidebarProps) {
  const pathname = usePathname();
  const isAgentRoute = pathname.startsWith("/agent");
  const isCreation = isCreationPath(pathname);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  if (isCreation) {
    return null;
  }
  const closeSheet = () => setOpen(false);
  const listContent = (onItemClick?: () => void) => (
    <ThreadListContent onItemClick={onItemClick} className="flex-1" />
  );

  const desktopSidebar = (
    <aside
      className={cn(
        "hidden h-full shrink-0 overflow-hidden border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out md:flex",
        collapsed ? "w-14" : "w-60",
      )}
      data-collapsed={collapsed}
    >
      {collapsed ? (
        <DesktopCollapsedContent
          user={user}
          onExpand={() => setCollapsed(false)}
        />
      ) : (
        <div className="flex h-full w-60 animate-in fade-in-0 flex-col duration-200">
          <div className="flex h-12 shrink-0 items-center gap-1 border-b px-2">
            <WorkspaceNav className="min-w-0 flex-1" />
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              onClick={() => setCollapsed(true)}
              aria-label="收起侧边栏"
            >
              <DsIcon name="chevron-left" size="md" />
            </Button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">{listContent()}</div>
          <div className="shrink-0 border-t p-2">
            <div className="mb-2">
              <ThemeSwitcher className="w-full" />
            </div>
            {user ? (
              <UserFooter user={user} />
            ) : (
              <Button
                variant="ghost"
                className="w-full justify-start gap-2 text-muted-foreground"
                onClick={() => signOut({ callbackUrl: "/auth" })}
              >
                <DsIcon name="external-link" size="md" />
                退出登录
              </Button>
            )}
          </div>
        </div>
      )}
    </aside>
  );

  const mobileHeader = (
    <header className="flex h-12 shrink-0 items-center border-b bg-background px-3 md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9"
            aria-label="打开菜单"
          >
            <DsIcon name="layers" size="lg" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="flex w-72 flex-col bg-sidebar p-0 text-sidebar-foreground"
        >
          <div className="shrink-0 border-b p-2">
            <WorkspaceNav onNavigate={closeSheet} />
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            {listContent(closeSheet)}
          </div>
          <div className="shrink-0 border-t p-2">
            <div className="mb-2">
              <ThemeSwitcher />
            </div>
            {user ? (
              <UserFooter user={user} />
            ) : (
              <Button
                variant="ghost"
                className="w-full justify-start gap-2 text-muted-foreground"
                onClick={() => signOut({ callbackUrl: "/auth" })}
              >
                <DsIcon name="external-link" size="md" />
                退出登录
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <span className="ml-2 text-sm font-semibold">对话</span>
    </header>
  );

  return (
    <>
      {isAgentRoute && desktopSidebar}
      {isAgentRoute && mobileHeader}
    </>
  );
}
