import type { DsIconName } from "@landing-page/design-system";
import type { ReactNode } from "react";

export interface ChangelogReleaseItem {
  version: string;
  branch: string;
  date: string;
  current?: boolean;
  icon: DsIconName;
  title: ReactNode;
  summary: ReactNode;
  highlights: ReactNode[];
}

export interface ChangelogViewProps {
  releases: ChangelogReleaseItem[];
  eyebrowLabel: ReactNode;
  heading: ReactNode;
  description: ReactNode;
  versionsHeading: ReactNode;
  currentBadgeLabel: ReactNode;
  backLinkSlot: ReactNode;
  ctaLinkSlot: ReactNode;
}
