export type IterationStage =
  | "figma_design"
  | "ai_generated"
  | "logic_wired"
  | "ready_for_qa";

export type IterationPriority = "high" | "medium" | "low";

export type PreviewScenario = "live" | "loading" | "empty" | "error" | "stress";

export interface IterationTask {
  id: string;
  title: string;
  moduleName: string;
  owner: string;
  stage: IterationStage;
  priority: IterationPriority;
  figmaNodeUrl: string;
  tokenCoverage: number;
  componentHits: number;
  uiReviewRounds: number;
  updatedAt: string;
  notes: string;
}

export interface CreateIterationInput {
  title: string;
  moduleName: string;
  owner: string;
  priority: IterationPriority;
  figmaNodeUrl: string;
  notes: string;
}

export interface IterationSummary {
  totalCount: number;
  avgTokenCoverage: number;
  avgUiReviewRounds: number;
}

export interface IterationBoardViewProps {
  items: IterationTask[];
  summary: IterationSummary;
  searchQuery: string;
  stageFilter: IterationStage | "all";
  isLoading: boolean;
  errorMessage: string | null;
  selectedTask: IterationTask | null;
  isCreateOpen: boolean;
  isCreating: boolean;
  isAdvancingId: string | null;
  figmaTokensEnabled: boolean;
  previewScenario: PreviewScenario;
  onSearchChange: (value: string) => void;
  onStageFilterChange: (stage: IterationStage | "all") => void;
  onSelectTask: (taskId: string) => void;
  onCloseDetail: () => void;
  onAdvanceStage: (taskId: string) => void;
  onOpenCreate: () => void;
  onCloseCreate: () => void;
  onCreateTask: (input: CreateIterationInput) => void;
  onRetry: () => void;
  onResetFilters: () => void;
  onToggleFigmaTokens: (enabled: boolean) => void;
  onPreviewScenarioChange: (scenario: PreviewScenario) => void;
}
