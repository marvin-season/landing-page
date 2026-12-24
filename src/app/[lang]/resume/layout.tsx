import { msg } from "@lingui/core/macro";
import type { PropsWithChildren } from "react";
import { FireworksBackground } from "@/components/ui/shadcn-io/fireworks-background";
import { getI18nInstance, type PageLangParam } from "@/lib/i18n/appRouterI18n";
import SceneLayout from "../_components/scene-layout";

export async function generateMetadata(props: PageLangParam) {
  const { lang } = await props.params;
  const i18n = getI18nInstance(lang);

  return {
    title: i18n._(msg`Resume`),
    description: i18n._(msg`My professional experience and skills`),
    robots: { index: false, follow: false, noarchive: true },
  };
}

export default async function ResumeLayout({
  children,
  params,
}: PropsWithChildren<PageLangParam>) {
  const { lang } = await params;
  const i18n = getI18nInstance(lang);
  return (
    <div data-figma-tokens="synced" className="min-h-dvh bg-background">
      <FireworksBackground className="" population={1}>
        <SceneLayout
          lang={lang}
          badge="Resume"
          title={i18n._(msg`Professional Experience & Skills`)}
          description={i18n._(
            msg`A comprehensive overview of my work experience, projects, and technical expertise.`,
          )}
          className="flex flex-col gap-10"
        >
          {children}
        </SceneLayout>
      </FireworksBackground>
    </div>
  );
}
