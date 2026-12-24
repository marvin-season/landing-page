"use client";

import { cn } from "@landing-page/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const tagVariants = cva(
  "inline-flex items-center rounded-ds-tag border border-border bg-secondary text-secondary-foreground font-medium transition-colors",
  {
    variants: {
      size: {
        compact: "px-1.5 py-0.5 text-xs",
        normal: "px-3 py-1 text-sm",
      },
    },
    defaultVariants: {
      size: "normal",
    },
  },
);

export interface TagProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof tagVariants> {
  children: React.ReactNode;
}

export function Tag({ children, size, className, ...props }: TagProps) {
  return (
    <span
      data-slot="tag"
      className={cn(tagVariants({ size }), className)}
      {...props}
    >
      {children}
    </span>
  );
}

export default Tag;
