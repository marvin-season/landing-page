import type { ReactNode } from "react";

export interface HomeNavCardItem {
  href: string;
  target?: "_blank";
  analyticsId: string;
  title: ReactNode;
  description: ReactNode;
  badge: string;
  iconSlot: ReactNode;
  external: boolean;
  featured: boolean;
  actionLabel: ReactNode;
}

export interface HomeHeroViewModel {
  eyebrowIcon: ReactNode;
  eyebrow: ReactNode;
  name: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  summary: ReactNode;
  primaryCtaSlot: ReactNode;
  secondaryCtaSlot: ReactNode;
  avatarSlot: ReactNode;
}

export interface HomeViewProps {
  hero: HomeHeroViewModel;
  navigationTitle: ReactNode;
  navigationCarouselSlot: ReactNode;
}
