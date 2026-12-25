import type { DsIconName } from "@landing-page/design-system";
import type { ReactNode } from "react";

export interface ProfileSignalItem {
  label: string;
  value: string;
}

export interface AiProspectItem {
  index: string;
  tag: string;
  title: string;
  summary: string;
  detail: string;
}

export interface FutureHorizonItem {
  id: string;
  tabLabel: string;
  timeframe: string;
  headline: string;
  summary: string;
  shifts: string[];
  signal: string;
}

export interface PrincipleGroup {
  icon: DsIconName;
  label: string;
  title: string;
  items: string[];
}

export interface ResumeViewProps {
  backLinkSlot: ReactNode;
  eyebrow: string;
  authorName: string;
  authorRole: string;
  headline: string;
  lead: string;
  signals: ProfileSignalItem[];
  prospectsHeading: string;
  prospectsLead: string;
  prospects: AiProspectItem[];
  horizonsHeading: string;
  horizonsLead: string;
  horizons: FutureHorizonItem[];
  principlesHeading: string;
  principlesLead: string;
  principles: PrincipleGroup[];
  closingQuote: string;
  closingNote: string;
  actionSlots: ReactNode[];
}
