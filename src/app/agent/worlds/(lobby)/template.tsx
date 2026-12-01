import type { ReactNode } from "react";

export default function WorldLobbyTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable">
      <div className="mx-auto w-full max-w-7xl px-5 py-6 sm:px-8 lg:px-12 motion-safe:animate-in motion-safe:fade-in-80 motion-safe:duration-150">
        {children}
      </div>
    </div>
  );
}
