import type { ReactNode } from "react";
import { WorldPageFrame } from "../_components/world-page-frame";

export default function WorldLobbyTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable">
      <WorldPageFrame>
        <div className="py-8 lg:py-12 motion-safe:animate-in motion-safe:fade-in-80 motion-safe:duration-150">
          {children}
        </div>
      </WorldPageFrame>
    </div>
  );
}
