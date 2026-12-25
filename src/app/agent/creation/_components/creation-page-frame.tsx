import type { ReactNode } from "react";

export function CreationPageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 xl:max-w-[100rem]">
      {children}
    </div>
  );
}
