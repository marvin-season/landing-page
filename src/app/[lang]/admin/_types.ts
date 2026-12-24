import type { ReactNode } from "react";

export interface AdminToolItem {
  href: string;
  title: ReactNode;
  description: ReactNode;
  linkWrapper: (card: ReactNode) => ReactNode;
}

export interface AdminHomeViewProps {
  heading: ReactNode;
  tools: AdminToolItem[];
}
