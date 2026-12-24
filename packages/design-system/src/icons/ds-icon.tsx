import { cn } from "@landing-page/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { DS_ICON_DEFINITIONS, type DsIconName } from "./icons.generated";

const dsIconVariants = cva("inline-block shrink-0 align-middle", {
  variants: {
    size: {
      xs: "size-3",
      sm: "size-3.5",
      md: "size-4",
      lg: "size-5",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

export interface DsIconProps
  extends Omit<React.SVGProps<SVGSVGElement>, "children">,
    VariantProps<typeof dsIconVariants> {
  name: DsIconName;
}

export function DsIcon({
  name,
  size,
  className,
  strokeWidth,
  ...props
}: DsIconProps) {
  const definition = DS_ICON_DEFINITIONS[name];

  return (
    <svg
      data-slot="ds-icon"
      data-icon-name={name}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={definition.viewBox}
      fill={definition.fill}
      stroke={definition.stroke}
      strokeWidth={strokeWidth ?? definition.strokeWidth}
      strokeLinecap={definition.strokeLinecap}
      strokeLinejoin={definition.strokeLinejoin}
      aria-hidden="true"
      className={cn(dsIconVariants({ size }), className)}
      {...props}
    >
      {definition.render()}
    </svg>
  );
}
