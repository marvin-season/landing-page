import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DS_ICON_NAMES } from "@landing-page/design-system";
import type {
  SyncManifest,
  VariantContractsManifest,
} from "../../../../../scripts/pull-figma-ds";
import type { IconManifest } from "../../../../../scripts/sync-figma-icons";
import {
  type FigmaTokensSchema,
  resolveTokenValue,
} from "../../../../../scripts/sync-figma-tokens";
import type {
  ComponentCatalogItem,
  ComponentCategory,
  DesignSystemCatalogData,
  IconCatalogItem,
  TokenSwatchItem,
} from "../_types";

interface BuiltinComponentSpec {
  id: string;
  figmaName: string;
  exportName: string;
  description: string;
  category: ComponentCategory;
  sourceFile: string;
  slugs: string[];
}

const DESIGN_SYSTEM_SPECS: BuiltinComponentSpec[] = [
  {
    id: "button",
    figmaName: "DS/Button",
    exportName: "Button",
    description:
      "核心操作按钮，支持 6 种视觉变体与 4 种尺寸，已接入 --ds-button-* Figma 变量。",
    category: "基础操作",
    sourceFile: "packages/design-system/src/button.tsx",
    slugs: ["button"],
  },
  {
    id: "input",
    figmaName: "DS/Input",
    exportName: "Input",
    description: "单行文本输入框，支持常规态、聚焦环与禁用态。",
    category: "表单输入",
    sourceFile: "packages/design-system/src/input.tsx",
    slugs: ["input"],
  },
  {
    id: "textarea",
    figmaName: "DS/Textarea",
    exportName: "Textarea",
    description: "多行文本域，提供 subtle 与 plain 两种视觉变体。",
    category: "表单输入",
    sourceFile: "packages/design-system/src/textarea.tsx",
    slugs: ["textarea"],
  },
  {
    id: "select",
    figmaName: "DS/Select",
    exportName: "Select",
    description: "基于 Radix Select 的下拉选择器，支持 default 与 sm 尺寸。",
    category: "表单输入",
    sourceFile: "packages/design-system/src/select.tsx",
    slugs: ["select"],
  },
  {
    id: "label",
    figmaName: "DS/Label",
    exportName: "Label",
    description: "表单字段标签原子，统一字号、字重与禁用态样式。",
    category: "表单输入",
    sourceFile: "packages/design-system/src/label.tsx",
    slugs: ["label"],
  },
  {
    id: "radio-group",
    figmaName: "DS/RadioGroup",
    exportName: "RadioGroup",
    description: "单选选项组原子，支持选中/未选中双态与预设语义边框。",
    category: "表单输入",
    sourceFile: "packages/design-system/src/radio-group.tsx",
    slugs: ["radio-group"],
  },
  {
    id: "switch",
    figmaName: "DS/Switch",
    exportName: "Switch",
    description: "布尔状态切换开关，支持受控切换与禁用态。",
    category: "表单输入",
    sourceFile: "packages/design-system/src/switch.tsx",
    slugs: ["switch"],
  },
  {
    id: "card",
    figmaName: "DS/Card",
    exportName: "Card",
    description:
      "内容分组容器，包含 Header、Title、Description、Content、Footer 插槽。",
    category: "数据展示",
    sourceFile: "packages/design-system/src/card.tsx",
    slugs: ["card"],
  },
  {
    id: "tag",
    figmaName: "DS/Tag",
    exportName: "Tag",
    description: "状态与分类标签，提供 normal 与 compact 两种紧凑度。",
    category: "数据展示",
    sourceFile: "packages/design-system/src/tag.tsx",
    slugs: ["tag", "badge"],
  },
  {
    id: "progress",
    figmaName: "DS/Progress",
    exportName: "Progress",
    description: "线性进度条，基于 Radix Progress 实现平滑过渡。",
    category: "数据展示",
    sourceFile: "packages/design-system/src/progress.tsx",
    slugs: ["progress"],
  },
  {
    id: "alert",
    figmaName: "DS/Alert",
    exportName: "Alert",
    description:
      "内联提示与异常告警容器，组合 AlertTitle 与 AlertDescription。",
    category: "反馈与浮层",
    sourceFile: "packages/design-system/src/alert.tsx",
    slugs: ["alert"],
  },
  {
    id: "dialog",
    figmaName: "DS/Dialog",
    exportName: "Dialog",
    description: "模态弹窗容器，适用于新建表单与二次确认流程。",
    category: "反馈与浮层",
    sourceFile: "packages/design-system/src/dialog.tsx",
    slugs: ["dialog", "modal"],
  },
  {
    id: "sheet",
    figmaName: "DS/Sheet",
    exportName: "Sheet",
    description: "侧边抽屉面板，适用于详情查看与配置编辑。",
    category: "反馈与浮层",
    sourceFile: "packages/design-system/src/sheet.tsx",
    slugs: ["sheet", "drawer"],
  },
  {
    id: "dropdown-menu",
    figmaName: "DS/DropdownMenu",
    exportName: "DropdownMenu",
    description: "下拉操作菜单，支持分组、分隔线与快捷键提示。",
    category: "反馈与浮层",
    sourceFile: "packages/design-system/src/dropdown-menu.tsx",
    slugs: ["dropdown-menu", "dropdown"],
  },
  {
    id: "tooltip",
    figmaName: "DS/Tooltip",
    exportName: "Tooltip",
    description: "悬浮轻量文字提示，用于图标按钮或截断文本解释。",
    category: "反馈与浮层",
    sourceFile: "packages/design-system/src/tooltip.tsx",
    slugs: ["tooltip"],
  },
  {
    id: "spinner",
    figmaName: "DS/Spinner",
    exportName: "Spinner",
    description: "加载指示器原子，基于 DsIcon loader-circle 并内置降级动效。",
    category: "反馈与浮层",
    sourceFile: "packages/design-system/src/spinner.tsx",
    slugs: ["spinner"],
  },
  {
    id: "collapsible",
    figmaName: "DS/Collapsible",
    exportName: "Collapsible",
    description: "折叠展开容器，支持 card 卡片壳与平滑折叠动画。",
    category: "导航与容器",
    sourceFile: "packages/design-system/src/collapsible.tsx",
    slugs: ["collapsible"],
  },
  {
    id: "tabs",
    figmaName: "DS/Tabs",
    exportName: "Tabs",
    description: "分段切换与标签页原子，由 muted 轨道与激活态滑块构成。",
    category: "导航与容器",
    sourceFile: "packages/design-system/src/tabs.tsx",
    slugs: ["tabs"],
  },
];

const BLOCK_SPECS: BuiltinComponentSpec[] = [
  {
    id: "pagination",
    figmaName: "DS/Blocks/Pagination",
    exportName: "Pagination",
    description:
      "基于 Button 与 DropdownMenu 原子组合的分页块，超长页码支持下拉快跳。",
    category: "组合块",
    sourceFile: "packages/design-system/src/pagination.tsx",
    slugs: ["pagination"],
  },
  {
    id: "empty-state",
    figmaName: "DS/Blocks/EmptyState",
    exportName: "EmptyState",
    description:
      "基于 DsIcon、语义排版与 Button 原子组合的空状态块（@landing-page/biz-ui）。",
    category: "组合块",
    sourceFile: "packages/biz-ui/src/empty-state.tsx",
    slugs: ["empty-state"],
  },
  {
    id: "search-input",
    figmaName: "DS/Blocks/SearchInput",
    exportName: "SearchInput",
    description:
      "基于 Input、DsIcon(search/x) 与 Button 原子组合的可清空搜索框（@landing-page/biz-ui）。",
    category: "组合块",
    sourceFile: "packages/biz-ui/src/search-input.tsx",
    slugs: ["search-input"],
  },
  {
    id: "field",
    figmaName: "DS/Blocks/Field",
    exportName: "Field",
    description:
      "基于 Label 与表单控件原子组合的字段容器，统一辅助说明与错误态（@landing-page/biz-ui）。",
    category: "组合块",
    sourceFile: "packages/biz-ui/src/field.tsx",
    slugs: ["field"],
  },
];

function buildFigmaNodeUrl(
  fileKey: string | null,
  nodeId: string | null,
): string | null {
  if (!fileKey || !nodeId || fileKey === "local-fixture") return null;
  return `https://www.figma.com/design/${fileKey}/?node-id=${nodeId.replace(/:/g, "-")}`;
}

function readJsonIfExists<T>(filePath: string): T | null {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function resolveSwatches(
  entries: Record<string, string>,
  schema: FigmaTokensSchema,
): TokenSwatchItem[] {
  return Object.entries(entries).map(([name, raw]) => ({
    name,
    value: resolveTokenValue(raw, schema),
  }));
}

export function loadDesignSystemCatalog(
  rootDir = process.cwd(),
): DesignSystemCatalogData {
  const figmaDir = resolve(rootDir, "packages/design-system/figma");
  const tokensSchema = readJsonIfExists<FigmaTokensSchema>(
    resolve(figmaDir, "tokens.json"),
  );
  const syncManifest = readJsonIfExists<SyncManifest>(
    resolve(figmaDir, "snapshots/sync-manifest.json"),
  );
  const iconManifest = readJsonIfExists<IconManifest>(
    resolve(figmaDir, "icons/manifest.json"),
  );
  const variantsManifest = readJsonIfExists<VariantContractsManifest>(
    resolve(figmaDir, "variants.json"),
  );

  const fileKey = syncManifest?.fileKey ?? null;
  const prototypeFrameId = syncManifest?.prototypeFrameId ?? null;
  const syncedBySlug = new Map(
    (syncManifest?.items ?? []).map((item) => [item.slug, item]),
  );
  const iconManifestBySlug = new Map(
    (iconManifest?.icons ?? []).map((item) => [item.slug, item]),
  );

  const mapSpecs = (
    specs: BuiltinComponentSpec[],
    tier: "atom" | "block",
  ): ComponentCatalogItem[] =>
    specs
      .map((spec) => {
        const matched = spec.slugs
          .map((slug) => syncedBySlug.get(slug))
          .find((entry) => entry && entry.status !== "removed");
        const variantContract = variantsManifest?.components[spec.exportName];

        return {
          id: spec.id,
          tier,
          figmaName: spec.figmaName,
          exportName: spec.exportName,
          description: spec.description,
          category: spec.category,
          sourceFile: spec.sourceFile,
          syncedFromFigma: Boolean(matched),
          syncStatus:
            matched && matched.status !== "removed"
              ? matched.status
              : ("unlinked" as const),
          nodeId: matched?.nodeId ?? null,
          figmaNodeUrl: buildFigmaNodeUrl(fileKey, matched?.nodeId ?? null),
          variantCount: variantContract?.variantCount ?? null,
          variantAxes: variantContract?.axes ?? null,
        };
      })
      .sort((a, b) => {
        if (a.syncedFromFigma !== b.syncedFromFigma) {
          return a.syncedFromFigma ? -1 : 1;
        }
        return 0;
      });

  const components = mapSpecs(DESIGN_SYSTEM_SPECS, "atom");
  const blocks = mapSpecs(BLOCK_SPECS, "block");

  const icons: IconCatalogItem[] = DS_ICON_NAMES.map((name) => {
    const synced = iconManifestBySlug.get(name);
    return {
      name,
      syncedFromFigma: Boolean(synced),
      nodeId: synced?.nodeId ?? null,
    };
  }).sort((a, b) => {
    if (a.syncedFromFigma !== b.syncedFromFigma) {
      return a.syncedFromFigma ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

  return {
    fileKey,
    prototypeFrameId,
    prototypeFrameName: syncManifest?.prototypeFrameName ?? "设计原型组件",
    prototypeFrameUrl: buildFigmaNodeUrl(fileKey, prototypeFrameId),
    syncedAt: syncManifest?.syncedAt ?? null,
    lightTokens: tokensSchema
      ? resolveSwatches(tokensSchema.semantic.light, tokensSchema)
      : [],
    darkTokens: tokensSchema
      ? resolveSwatches(tokensSchema.semantic.dark, tokensSchema)
      : [],
    icons,
    components,
    blocks,
  };
}
