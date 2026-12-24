import { DsIcon } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import type { ReactNode } from "react";

type ChatMessageRole = "user" | "assistant";

const ROLE_STYLES: Record<
  ChatMessageRole,
  {
    row: string;
    bubble: string;
    avatar: string;
    icon: ReactNode;
  }
> = {
  user: {
    row: "justify-end",
    bubble:
      "max-w-[85%] rounded-2xl bg-muted px-4 py-3 text-sm leading-relaxed",
    avatar:
      "flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground",
    icon: <DsIcon name="user" size="md" />,
  },
  assistant: {
    row: "",
    bubble: "min-w-0 max-w-[85%] text-sm leading-relaxed",
    avatar:
      "flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground",
    icon: <DsIcon name="bot" size="md" />,
  },
};

export function ChatMessageShell({
  role,
  children,
  className,
  bubbleClassName,
}: {
  role: ChatMessageRole;
  children: ReactNode;
  className?: string;
  bubbleClassName?: string;
}) {
  const styles = ROLE_STYLES[role];

  return (
    <div className={cn("mb-4 flex gap-3", styles.row, className)}>
      {role === "assistant" ? (
        <div className={styles.avatar} aria-hidden>
          {styles.icon}
        </div>
      ) : null}
      <div className={cn(styles.bubble, bubbleClassName)}>{children}</div>
      {role === "user" ? (
        <div className={styles.avatar} aria-hidden>
          {styles.icon}
        </div>
      ) : null}
    </div>
  );
}
