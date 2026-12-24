import { cn } from "@landing-page/utils";
import { DsIcon, type DsIconProps } from "./icons/ds-icon";

export type SpinnerProps = Omit<DsIconProps, "name">;

export function Spinner({ size = "md", className, ...props }: SpinnerProps) {
  return (
    <DsIcon
      name="loader-circle"
      size={size}
      data-slot="spinner"
      className={cn("animate-spin motion-reduce:animate-none", className)}
      {...props}
    />
  );
}
