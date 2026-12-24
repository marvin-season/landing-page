import type { DsIconName } from "@landing-page/design-system";
import type { ReactNode } from "react";

export interface KnowledgeFeatureItem {
  id: string;
  icon: DsIconName;
  title: string;
  description: string;
}

export interface KnowledgeOverviewViewProps {
  backLinkSlot: ReactNode;
  badgeLabel: string;
  title: string;
  subtitle: string;
  featuresAriaLabel: string;
  features: KnowledgeFeatureItem[];
  footnote: string;
}
