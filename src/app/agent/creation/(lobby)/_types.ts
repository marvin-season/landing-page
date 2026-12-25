import type { ReactNode } from "react";

export interface CreationHomeViewProps {
  title: string;
  description: string;
  worksHref: string;
  worksLabel: string;
  templatesHref: string;
  templatesLabel: string;
  sampleChapterLabel: string;
  sampleTitle: string;
  sampleNote: string;
  footnote: string;
  excerptSlot: ReactNode;
}
