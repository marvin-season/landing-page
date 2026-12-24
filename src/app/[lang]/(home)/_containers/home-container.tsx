import "server-only";

import { DsIcon } from "@landing-page/design-system";
import { Trans } from "@lingui/react/macro";
import { Sparkles } from "lucide-react";
import { Link } from "@/components/link/link";
import { defaultHomeProfile, navLinks } from "../_services/home-data";
import type { HomeNavCardItem } from "../_types";
import { HomeNavCardView, HomeView } from "../_views/home-view";
import { NavigationCarouselViewport } from "./navigation-carousel";

export function HomeContainer() {
  const navItems: HomeNavCardItem[] = navLinks.map((item) => {
    const external = item.href.startsWith("http");
    return {
      ...item,
      external,
      featured: item.href === "/knowledge",
      actionLabel: external ? (
        <Trans>Open reference</Trans>
      ) : (
        <Trans>Open page</Trans>
      ),
    };
  });

  return (
    <HomeView
      hero={{
        eyebrowIcon: (
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
        ),
        eyebrow: defaultHomeProfile.eyebrow,
        name: defaultHomeProfile.name,
        title: defaultHomeProfile.title,
        subtitle: defaultHomeProfile.subtitle,
        summary: defaultHomeProfile.summary,
        primaryCtaSlot: (
          <Link
            href="/knowledge"
            eventName="Home Hero CTA Click"
            eventProperties={{ target: "knowledge", location: "hero" }}
          >
            <Trans>Try Knowledge</Trans>
            <DsIcon name="arrow-right" size="md" />
          </Link>
        ),
        secondaryCtaSlot: (
          <Link
            href={defaultHomeProfile.action.href}
            eventName="Home Hero CTA Click"
            eventProperties={{
              target: defaultHomeProfile.action.analyticsId,
              location: "hero",
            }}
            target={defaultHomeProfile.action.external ? "_blank" : undefined}
            rel={defaultHomeProfile.action.external ? "noreferrer" : undefined}
          >
            {defaultHomeProfile.action.label}
          </Link>
        ),
        avatarSlot: (
          <div
            aria-hidden="true"
            className="size-46 rounded-full border border-border/60"
          />
        ),
      }}
      navigationTitle={<Trans>Navigation</Trans>}
      navigationCarouselSlot={
        <NavigationCarouselViewport itemCount={navItems.length}>
          {navItems.map((item) => (
            <HomeNavCardView
              key={item.href}
              item={item}
              linkWrapper={(card) => (
                <Link
                  href={item.href}
                  eventName="Home Navigation Click"
                  eventProperties={{
                    target: item.analyticsId,
                    href: item.href,
                    location: "home_navigation",
                    external: item.external,
                  }}
                  target={item.target ?? (item.external ? "_blank" : undefined)}
                  rel={
                    item.external || item.target === "_blank"
                      ? "noreferrer"
                      : undefined
                  }
                  prefetch={item.target === "_blank" ? false : undefined}
                  className="block h-full rounded-ds-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {card}
                </Link>
              )}
            />
          ))}
        </NavigationCarouselViewport>
      }
    />
  );
}
