"use client";

import { cn } from "@landing-page/utils";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-ds-button text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      variant: {
        default:
          "bg-ds-button-bg text-ds-button-fg shadow-lg shadow-primary/20 hover:bg-ds-button-bg/90",
        outline:
          "border border-ds-button-outline-border bg-ds-button-outline-bg text-ds-button-outline-fg shadow-sm hover:shadow-md hover:bg-card hover:text-foreground",
        ghost:
          "bg-transparent text-foreground hover:bg-muted hover:text-foreground",
        soft: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        subtle:
          "bg-accent text-accent-foreground hover:bg-accent/80 hover:text-accent-foreground",
        text: "bg-transparent text-foreground/80 hover:text-foreground",
      },
      size: {
        sm: "h-ds-button-h-sm px-ds-button-px-sm text-ds-button-sm",
        md: "h-ds-button-h px-ds-button-px text-ds-button",
        lg: "h-ds-button-h-lg px-ds-button-px-lg text-ds-button-lg",
        icon: "size-ds-button-h-icon",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  ref?: React.RefObject<HTMLButtonElement | null>;
}

const Button: React.FC<ButtonProps> = ({
  asChild = false,
  className,
  variant,
  size,
  ...props
}: ButtonProps) => {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      data-button-variant={variant ?? "default"}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
};
Button.displayName = "Button";

export { Button, buttonVariants };
