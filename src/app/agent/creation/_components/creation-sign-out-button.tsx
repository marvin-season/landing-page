"use client";

import { Button, DsIcon } from "@landing-page/design-system";
import { signOut } from "next-auth/react";

export function CreationSignOutButton({ className }: { className?: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={className}
      onClick={() => signOut({ callbackUrl: "/auth" })}
    >
      <DsIcon name="external-link" size="md" data-icon="inline-start" />
      退出登录
    </Button>
  );
}
