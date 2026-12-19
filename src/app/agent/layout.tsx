import type { Metadata } from "next";
import "@/styles/globals.css";
import { Toaster } from "@landing-page/design-system";
import { AgentSidebar } from "@/app/agent/_components/AgentSidebar";
import { auth } from "@/auth";
import { LocatorRuntime } from "@/components/locator-runtime";
import { ThemeProvider } from "@/components/theme/theme-provider";
import TankQueryClientProvider from "@/components/trpc/provider";
import { jetbrainsMono } from "@/lib/fonts";
import { brandedTitle, SITE_NAME, siteFavicons } from "@/lib/site";

export const metadata: Metadata = {
  title: brandedTitle(`Agent · ${SITE_NAME}`),
  icons: siteFavicons,
  description: "Ask, think, and act",
};

export default async function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${jetbrainsMono.variable} ${jetbrainsMono.className} h-dvh overflow-hidden bg-background font-sans text-foreground antialiased bg-none`}
      >
        <ThemeProvider>
          <TankQueryClientProvider>
            <div className="flex h-full flex-col md:flex-row">
              <AgentSidebar user={session?.user ?? { id: "" }} />
              <LocatorRuntime />
              <main className="relative min-h-0 min-w-0 flex-1 overflow-auto md:flex-1">
                {children}
              </main>
            </div>
            <Toaster
              position="bottom-right"
              expand
              toastOptions={{ closeButtonAriaLabel: "关闭通知" }}
            />
          </TankQueryClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
