import type { DsIconName } from "@landing-page/design-system";

export type CatalogFilter = "all" | "synced" | "unlinked";

export type ComponentCategory =
  | "基础操作"
  | "表单输入"
  | "数据展示"
  | "反馈与浮层"
  | "导航与容器"
  | "组合块";

export interface TokenSwatchItem {
  name: string;
  value: string;
}

export interface IconCatalogItem {
  name: DsIconName;
  syncedFromFigma: boolean;
  nodeId: string | null;
}

export interface ComponentCatalogItem {
  id: string;
  tier: "atom" | "block";
  figmaName: string;
  exportName: string;
  description: string;
  category: ComponentCategory;
  sourceFile: string;
  syncedFromFigma: boolean;
  syncStatus: "added" | "modified" | "unchanged" | "unlinked";
  nodeId: string | null;
  figmaNodeUrl: string | null;
  variantCount: number | null;
  variantAxes: Record<string, string[]> | null;
}

export interface DesignSystemCatalogData {
  fileKey: string | null;
  prototypeFrameId: string | null;
  prototypeFrameName: string;
  prototypeFrameUrl: string | null;
  syncedAt: string | null;
  lightTokens: TokenSwatchItem[];
  darkTokens: TokenSwatchItem[];
  icons: IconCatalogItem[];
  components: ComponentCatalogItem[];
  blocks: ComponentCatalogItem[];
}

export interface DesignSystemOverviewViewProps {
  catalog: DesignSystemCatalogData;
  visibleComponents: ComponentCatalogItem[];
  visibleBlocks: ComponentCatalogItem[];
  visibleIcons: IconCatalogItem[];
  syncedComponentCount: number;
  syncedBlockCount: number;
  syncedIconCount: number;
  filter: CatalogFilter;
  searchQuery: string;
  darkPreviewEnabled: boolean;
  copiedIconName: DsIconName | null;
  onFilterChange: (filter: CatalogFilter) => void;
  onSearchChange: (query: string) => void;
  onToggleDarkPreview: (enabled: boolean) => void;
  onCopyIconSnippet: (name: DsIconName) => void;
  onResetFilters: () => void;
}
