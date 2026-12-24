import type { Metadata } from "next";
import type { PropsWithChildren } from "react";
import TankQueryClientProvider from "@/components/trpc/provider";

export const metadata: Metadata = {
  title: "Admin",
  description: "Internal tools and experiments",
  robots: { index: false, follow: false, noarchive: true },
};

export default function AdminLayout({ children }: PropsWithChildren) {
  return (
    <TankQueryClientProvider>
      <div
        data-figma-tokens="synced"
        className="min-h-dvh bg-background text-foreground"
      >
        <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 py-8 sm:px-2">
          {children}
        </main>
      </div>
    </TankQueryClientProvider>
  );
}
