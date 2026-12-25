import type { DsIconName } from "@landing-page/design-system";

export interface ThreadCapabilityItem {
  readonly icon: DsIconName;
  readonly title: string;
  readonly description: string;
}

export interface ThreadPresetItem {
  readonly label: string;
  readonly text: string;
  readonly icon: DsIconName;
}

export interface ThreadEmptyViewProps {
  title: string;
  description: string;
  capabilities: readonly ThreadCapabilityItem[];
  presets: readonly ThreadPresetItem[];
  loading: boolean;
  onSelectPreset: (text: string) => void;
}
