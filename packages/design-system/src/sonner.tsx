"use client";

import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { DsIcon } from "./icons/ds-icon";

// shadcn/ui Sonner, with theme supplied by the app to keep this package portable.
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <DsIcon name="circle-check" size="md" />,
        info: <DsIcon name="info" size="md" />,
        warning: <DsIcon name="triangle-alert" size="md" />,
        error: <DsIcon name="octagon-x" size="md" />,
        loading: (
          <DsIcon name="loader-circle" size="md" className="animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--ds-toaster-radius, var(--radius))",
        } as CSSProperties
      }
      {...props}
    />
  );
}
