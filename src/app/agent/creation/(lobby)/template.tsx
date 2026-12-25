import type { ReactNode } from "react";
import { CreationPageFrame } from "../_components/creation-page-frame";

export default function CreationLobbyTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable">
      <CreationPageFrame>
        <div className="py-8 lg:py-12 motion-safe:animate-in motion-safe:fade-in-80 motion-safe:duration-150">
          {children}
        </div>
      </CreationPageFrame>
    </div>
  );
}
