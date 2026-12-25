"use client";

import {
  Button,
  DsIcon,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { signOut } from "next-auth/react";
import { Link } from "@/components/link/link";

export type AgentUser = {
  id: string;
  name?: string | null;
  email?: string | null;
};

export function DesktopRailButton({
  label,
  onClick,
  children,
  disabled,
  className,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("size-10", className)}
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function DesktopRailLink({
  href,
  label,
  active,
  children,
}: {
  href: string;
  label: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={href}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
            active && "bg-primary/10 text-primary",
          )}
        >
          {children}
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function getInitials(user: AgentUser) {
  const source = user.name?.trim() || user.email?.trim() || user.id || "?";
  return source.slice(0, 1).toUpperCase();
}

function UserAvatar({
  user,
  className,
}: {
  user: AgentUser;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground",
        className,
      )}
      aria-hidden
    >
      {getInitials(user)}
    </span>
  );
}

export function UserFooter({
  user,
  compact = false,
  className,
}: {
  user: AgentUser;
  compact?: boolean;
  className?: string;
}) {
  const displayName = user.name || user.email || user.id || "用户";
  const showEmail = Boolean(user.email && user.email !== displayName);

  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center overflow-hidden rounded-lg transition-colors hover:bg-muted/60",
            compact
              ? "size-10 justify-center p-0"
              : "w-full gap-2 px-2 py-1.5 text-left",
            className,
          )}
          aria-label={compact ? "账户" : undefined}
        >
          <UserAvatar
            user={user}
            className={compact ? "size-10 text-sm" : "size-8"}
          />
          {compact ? null : (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {displayName}
              </span>
              {showEmail ? (
                <span className="block truncate text-[11px] leading-4 text-muted-foreground">
                  {user.email}
                </span>
              ) : null}
            </span>
          )}
        </button>
      </HoverCardTrigger>
      <HoverCardContent
        side={compact ? "right" : "top"}
        align={compact ? "end" : "start"}
        sideOffset={8}
        className="w-56"
      >
        <div className="flex items-center gap-2.5">
          <UserAvatar user={user} className="size-10 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-none">
              {displayName}
            </p>
            {user.email ? (
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            ) : null}
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
          onClick={() => signOut({ callbackUrl: "/auth" })}
        >
          <DsIcon name="external-link" size="md" />
          退出登录
        </Button>
      </HoverCardContent>
    </HoverCard>
  );
}
