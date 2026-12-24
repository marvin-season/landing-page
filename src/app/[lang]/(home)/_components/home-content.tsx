import { Trans } from "@lingui/react/macro";
import { homeProfiles, navLinks } from "../data/home-data";
import { HomeHero } from "./home-hero";
import { NavigationCarousel, Section } from "./index";

export function HomeContent() {
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-5 py-10 sm:px-8 sm:py-14 lg:py-20">
        <HomeHero profile={homeProfiles.default} />

        <Section title={<Trans>Navigation</Trans>} delay={180}>
          <NavigationCarousel items={navLinks} />
        </Section>
      </div>
    </main>
  );
}
