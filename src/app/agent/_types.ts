export interface AgentHomeNote {
  readonly title: string;
  readonly text: string;
}

export interface AgentHomeViewProps {
  title: string;
  description: string;
  ctaLabel: string;
  notes: readonly AgentHomeNote[];
  creating: boolean;
  onCreateConversation: () => void;
}
