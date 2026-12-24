import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pullIconsFromFigmaArea } from "./sync-figma-icons";
import {
  DEFAULT_TOKENS_PATH,
  type FigmaTokensSchema,
  syncFigmaTokens,
} from "./sync-figma-tokens";

export interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

export interface FigmaPaint {
  type: string;
  visible?: boolean;
  opacity?: number;
  color?: FigmaColor;
}

export interface FigmaEffect {
  type: string;
  visible?: boolean;
  radius?: number;
  spread?: number;
  offset?: { x: number; y: number };
  color?: FigmaColor;
}

export interface FigmaRawNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  children?: FigmaRawNode[];
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  layoutMode?: string;
  primaryAxisAlignItems?: string;
  counterAxisAlignItems?: string;
  itemSpacing?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  layoutSizingHorizontal?: string;
  layoutSizingVertical?: string;
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  opacity?: number;
  effects?: FigmaEffect[];
  characters?: string;
  style?: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    lineHeightPx?: number;
    letterSpacing?: number;
  };
  componentPropertyDefinitions?: Record<string, unknown>;
  boundVariables?: Record<string, unknown>;
}

export interface NormalizedFigmaNode {
  name: string;
  type: string;
  size?: { width: number; height: number };
  layout?: Record<string, string | number>;
  style?: Record<string, unknown>;
  typography?: Record<string, string | number>;
  componentProperties?: Record<string, unknown>;
  children?: NormalizedFigmaNode[];
}

export interface ComponentMapEntry {
  figmaName: string;
  aliases?: string[];
  exportName: string;
  sourceFile?: string;
  importPath: string;
}

export interface ComponentMapFile {
  version: string;
  package: string;
  components: ComponentMapEntry[];
}

export interface PrototypeSnapshot {
  name: string;
  slug: string;
  nodeId: string;
  matchedComponent: string | null;
  sourceFile: string | null;
  hash: string;
  spec: NormalizedFigmaNode;
}

export interface PrototypeDiffEntry {
  name: string;
  slug: string;
  nodeId: string;
  status: "added" | "modified" | "unchanged" | "removed";
  matchedComponent: string | null;
  sourceFile: string | null;
  snapshotFile: string;
  hash: string;
}

export interface SyncManifest {
  fileKey: string;
  prototypeFrameId: string;
  prototypeFrameName: string;
  syncedAt: string;
  items: PrototypeDiffEntry[];
}

export interface VariantContractEntry {
  nodeId: string;
  sourceFile: string | null;
  variantCount: number;
  axes: Record<string, string[]>;
}

export interface VariantContractsManifest {
  source: string;
  syncedAt: string;
  components: Record<string, VariantContractEntry>;
}

export function parseFigmaFrameUrl(url: string): {
  fileKey: string;
  nodeId: string;
} {
  const parsed = new URL(url.trim());
  const match = parsed.pathname.match(/\/(?:design|file)\/([a-zA-Z0-9]+)/);
  if (!match) {
    throw new Error(
      `Invalid Figma URL (missing /design/<fileKey> or /file/<fileKey>): ${url}`,
    );
  }
  const rawNodeId = parsed.searchParams.get("node-id");
  if (!rawNodeId) {
    throw new Error(
      `Invalid Figma URL (missing ?node-id=... for the prototype Frame): ${url}`,
    );
  }
  return {
    fileKey: match[1],
    nodeId: rawNodeId.replace(/-/g, ":"),
  };
}

function toHexByte(channel: number): string {
  return Math.round(Math.min(1, Math.max(0, channel)) * 255)
    .toString(16)
    .padStart(2, "0");
}

export function figmaColorToCss(color: FigmaColor, opacity = 1): string {
  const alpha = (color.a ?? 1) * opacity;
  const hex = `#${toHexByte(color.r)}${toHexByte(color.g)}${toHexByte(color.b)}`;
  if (alpha >= 0.999) {
    return hex;
  }
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`;
}

function normalizePaints(paints?: FigmaPaint[]): string[] | undefined {
  if (!paints || paints.length === 0) return undefined;
  const visible = paints.filter((paint) => paint.visible !== false);
  if (visible.length === 0) return undefined;
  return visible.map((paint) => {
    if (paint.type === "SOLID" && paint.color) {
      return figmaColorToCss(paint.color, paint.opacity ?? 1);
    }
    return paint.type;
  });
}

function roundNum(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Strips volatile canvas x/y positions and node IDs so dragging a component
 * inside the Master Prototype Frame never triggers a false diff.
 */
export function normalizePrototypeNode(
  node: FigmaRawNode,
): NormalizedFigmaNode {
  const normalized: NormalizedFigmaNode = {
    name: node.name.trim(),
    type: node.type,
  };

  if (node.absoluteBoundingBox) {
    normalized.size = {
      width: roundNum(node.absoluteBoundingBox.width),
      height: roundNum(node.absoluteBoundingBox.height),
    };
  }

  const layout: Record<string, string | number> = {};
  if (node.layoutMode && node.layoutMode !== "NONE") {
    layout.mode = node.layoutMode;
    if (node.primaryAxisAlignItems) {
      layout.mainAlign = node.primaryAxisAlignItems;
    }
    if (node.counterAxisAlignItems) {
      layout.crossAlign = node.counterAxisAlignItems;
    }
    if (node.itemSpacing !== undefined) layout.gap = roundNum(node.itemSpacing);
    if (node.paddingTop) layout.pt = roundNum(node.paddingTop);
    if (node.paddingRight) layout.pr = roundNum(node.paddingRight);
    if (node.paddingBottom) layout.pb = roundNum(node.paddingBottom);
    if (node.paddingLeft) layout.pl = roundNum(node.paddingLeft);
  }
  if (node.layoutSizingHorizontal) layout.sizingH = node.layoutSizingHorizontal;
  if (node.layoutSizingVertical) layout.sizingV = node.layoutSizingVertical;
  if (Object.keys(layout).length > 0) {
    normalized.layout = layout;
  }

  const style: Record<string, unknown> = {};
  const fills = normalizePaints(node.fills);
  if (fills) style.fills = fills;
  const strokes = normalizePaints(node.strokes);
  if (strokes) {
    style.strokes = strokes;
    if (node.strokeWeight !== undefined) {
      style.strokeWeight = roundNum(node.strokeWeight);
    }
  }
  if (node.rectangleCornerRadii && node.rectangleCornerRadii.length === 4) {
    style.radii = node.rectangleCornerRadii.map(roundNum);
  } else if (node.cornerRadius !== undefined) {
    style.radius = roundNum(node.cornerRadius);
  }
  if (node.opacity !== undefined && node.opacity < 0.999) {
    style.opacity = roundNum(node.opacity);
  }
  if (node.effects && node.effects.length > 0) {
    const activeEffects = node.effects
      .filter((effect) => effect.visible !== false)
      .map((effect) => ({
        type: effect.type,
        radius: effect.radius,
        spread: effect.spread,
        offset: effect.offset,
        color: effect.color ? figmaColorToCss(effect.color) : undefined,
      }));
    if (activeEffects.length > 0) style.effects = activeEffects;
  }
  if (node.boundVariables && Object.keys(node.boundVariables).length > 0) {
    style.boundVariables = node.boundVariables;
  }
  if (Object.keys(style).length > 0) {
    normalized.style = style;
  }

  if (node.type === "TEXT") {
    const typography: Record<string, string | number> = {};
    if (node.characters !== undefined) typography.text = node.characters;
    if (node.style?.fontFamily) typography.fontFamily = node.style.fontFamily;
    if (node.style?.fontSize)
      typography.fontSize = roundNum(node.style.fontSize);
    if (node.style?.fontWeight) typography.fontWeight = node.style.fontWeight;
    if (node.style?.lineHeightPx) {
      typography.lineHeight = roundNum(node.style.lineHeightPx);
    }
    if (node.style?.letterSpacing) {
      typography.letterSpacing = roundNum(node.style.letterSpacing);
    }
    if (Object.keys(typography).length > 0) {
      normalized.typography = typography;
    }
  }

  if (
    node.componentPropertyDefinitions &&
    Object.keys(node.componentPropertyDefinitions).length > 0
  ) {
    normalized.componentProperties = node.componentPropertyDefinitions;
  }

  if (node.children && node.children.length > 0) {
    const visibleChildren = node.children
      .filter((child) => child.visible !== false)
      .map(normalizePrototypeNode);
    if (visibleChildren.length > 0) {
      normalized.children = visibleChildren;
    }
  }

  return normalized;
}

export function slugifyPrototypeName(name: string): string {
  return name
    .trim()
    .replace(/^DS\//i, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function matchComponentEntry(
  prototypeName: string,
  componentMap: ComponentMapFile,
): ComponentMapEntry | null {
  const normalizedTarget = prototypeName
    .trim()
    .replace(/^DS\//i, "")
    .toLowerCase();

  for (const entry of componentMap.components) {
    const candidates = [
      entry.figmaName,
      entry.figmaName.replace(/^DS\//i, ""),
      entry.exportName,
      ...(entry.aliases ?? []),
    ].map((value) => value.toLowerCase());

    if (candidates.includes(normalizedTarget)) {
      return entry;
    }
  }
  return null;
}

export function hashSpec(spec: NormalizedFigmaNode): string {
  return createHash("sha256")
    .update(JSON.stringify(spec))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Extracts optional color tokens from a dedicated `Tokens` child area inside
 * the Master Prototype Frame (free-plan alternative to Enterprise Variables API).
 * Swatch nodes named `light/<token>` or `dark/<token>` (or `<token>` for light)
 * update matching semantic entries in tokens.json.
 */
export function extractTokensFromArea(tokensNode: FigmaRawNode): {
  light: Record<string, string>;
  dark: Record<string, string>;
} {
  const result = {
    light: {} as Record<string, string>,
    dark: {} as Record<string, string>,
  };

  function visit(node: FigmaRawNode, modeHint?: "light" | "dark") {
    const cleanName = node.name.trim();
    const lower = cleanName.toLowerCase();
    const nextMode: "light" | "dark" | undefined =
      lower === "light" || lower === "dark" ? lower : modeHint;

    const solidFill = node.fills?.find(
      (paint) =>
        paint.visible !== false && paint.type === "SOLID" && paint.color,
    );

    if (solidFill?.color && (!node.children || node.children.length === 0)) {
      const hex = figmaColorToCss(solidFill.color, solidFill.opacity ?? 1);
      const explicitMatch = cleanName.match(/^(light|dark)\/([a-z0-9-]+)$/i);
      if (explicitMatch) {
        const mode = explicitMatch[1].toLowerCase() as "light" | "dark";
        result[mode][explicitMatch[2].toLowerCase()] = hex;
      } else if (nextMode && /^[a-z0-9-]+$/i.test(cleanName)) {
        result[nextMode][cleanName.toLowerCase()] = hex;
      }
    }

    for (const child of node.children ?? []) {
      if (child.visible !== false) {
        visit(child, nextMode);
      }
    }
  }

  visit(tokensNode);
  return result;
}

export function resolvePresetColorVar(
  rawColor: string,
  presetPalette: Record<string, string>,
  preferredOrder?: string[],
): string | null {
  const target = rawColor.trim().toLowerCase();
  const keys = preferredOrder
    ? [
        ...preferredOrder.filter((k) => k in presetPalette),
        ...Object.keys(presetPalette).filter(
          (k) => !preferredOrder.includes(k),
        ),
      ]
    : Object.keys(presetPalette);
  for (const name of keys) {
    if (name.startsWith("ds-") || name === "radius") continue;
    if (presetPalette[name]?.trim().toLowerCase() === target) {
      return `var(--${name})`;
    }
  }
  return null;
}

function requirePresetColorVar(
  label: string,
  rawColor: string,
  presetPalette: Record<string, string> | undefined,
  preferredOrder: string[],
): string {
  if (!presetPalette || Object.keys(presetPalette).length === 0) {
    return rawColor;
  }
  const mapped = resolvePresetColorVar(rawColor, presetPalette, preferredOrder);
  if (mapped) return mapped;
  throw new Error(
    `[figma:pull] ${label} "${rawColor}" is not in the preset Colors palette. Bind it to one of the preset Colors Variables in Figma.`,
  );
}

export function extractButtonTokensFromSpec(
  buttonSpec: NormalizedFigmaNode,
  presetPalette?: Record<string, string>,
): Record<string, string> {
  const variants =
    buttonSpec.type === "COMPONENT_SET"
      ? (buttonSpec.children ?? [])
      : [buttonSpec];
  const tokens: Record<string, string> = {};

  const parseVariantProps = (name: string): Record<string, string> => {
    const props: Record<string, string> = {};
    for (const part of name.split(",")) {
      const [rawKey, rawVal] = part.split("=").map((s) => s.trim());
      if (rawKey && rawVal) {
        props[rawKey.toLowerCase()] = rawVal.toLowerCase();
      }
    }
    return props;
  };

  const findCombo = (variantKey: string, sizeKey?: string) =>
    variants.find((child) => {
      const props = parseVariantProps(child.name);
      const vMatch =
        props.variant === variantKey ||
        props["property 1"] === variantKey ||
        child.name.trim().toLowerCase() === variantKey;
      if (!vMatch) return false;
      if (!sizeKey) return true;
      return props.size === sizeKey;
    });

  const getFirstTextColor = (node: NormalizedFigmaNode): string | undefined => {
    for (const child of node.children ?? []) {
      if (child.type === "TEXT") {
        const fills = child.style?.fills as string[] | undefined;
        if (fills?.[0]) return fills[0];
      }
      const nested = getFirstTextColor(child);
      if (nested) return nested;
    }
    return undefined;
  };

  const getFirstTextSize = (node: NormalizedFigmaNode): number | undefined => {
    for (const child of node.children ?? []) {
      if (child.type === "TEXT") {
        const fontSize = child.typography?.fontSize;
        if (typeof fontSize === "number") return Math.round(fontSize);
      }
      const nested = getFirstTextSize(child);
      if (nested !== undefined) return nested;
    }
    return undefined;
  };

  const defaultVariant =
    findCombo("default", "md") ?? findCombo("default") ?? variants[0];
  if (defaultVariant) {
    const fills = defaultVariant.style?.fills as string[] | undefined;
    if (fills?.[0]) {
      tokens["ds-button-bg"] = requirePresetColorVar(
        "Button default fill",
        fills[0],
        presetPalette,
        [
          "primary",
          "destructive",
          "secondary",
          "accent",
          "card",
          "background",
          "muted",
        ],
      );
    }
    const textColor = getFirstTextColor(defaultVariant);
    if (textColor) {
      tokens["ds-button-fg"] = requirePresetColorVar(
        "Button default text color",
        textColor,
        presetPalette,
        [
          "primary-foreground",
          "foreground",
          "secondary-foreground",
          "accent-foreground",
          "muted-foreground",
        ],
      );
    }
    const radius = defaultVariant.style?.radius as number | undefined;
    if (typeof radius === "number") {
      tokens["ds-button-radius"] = `${radius}px`;
    }
    if (typeof defaultVariant.size?.height === "number") {
      tokens["ds-button-height"] =
        `${Math.round(defaultVariant.size.height)}px`;
    }
    const pl = defaultVariant.layout?.pl;
    if (typeof pl === "number") {
      tokens["ds-button-px"] = `${Math.round(pl)}px`;
    }
    const fontSize = getFirstTextSize(defaultVariant);
    if (fontSize !== undefined) {
      tokens["ds-button-font-size"] = `${fontSize}px`;
    }
  }

  const baseH =
    typeof defaultVariant?.size?.height === "number"
      ? Math.round(defaultVariant.size.height)
      : undefined;
  const basePx =
    typeof defaultVariant?.layout?.pl === "number"
      ? Math.round(defaultVariant.layout.pl)
      : undefined;
  const baseFs = defaultVariant ? getFirstTextSize(defaultVariant) : undefined;

  const smVariant = findCombo("default", "sm");
  if (smVariant) {
    if (typeof smVariant.size?.height === "number") {
      tokens["ds-button-h-sm"] = `${Math.round(smVariant.size.height)}px`;
    }
    if (typeof smVariant.layout?.pl === "number") {
      tokens["ds-button-px-sm"] = `${Math.round(smVariant.layout.pl)}px`;
    }
    const fs = getFirstTextSize(smVariant);
    if (fs !== undefined) tokens["ds-button-text-sm"] = `${fs}px`;
  } else {
    if (baseH !== undefined)
      tokens["ds-button-h-sm"] = `${Math.max(24, baseH - 6)}px`;
    if (basePx !== undefined)
      tokens["ds-button-px-sm"] = `${Math.max(8, basePx - 8)}px`;
    if (baseFs !== undefined)
      tokens["ds-button-text-sm"] = `${Math.max(11, baseFs - 2)}px`;
  }

  const lgVariant = findCombo("default", "lg");
  if (lgVariant) {
    if (typeof lgVariant.size?.height === "number") {
      tokens["ds-button-h-lg"] = `${Math.round(lgVariant.size.height)}px`;
    }
    if (typeof lgVariant.layout?.pl === "number") {
      tokens["ds-button-px-lg"] = `${Math.round(lgVariant.layout.pl)}px`;
    }
    const fs = getFirstTextSize(lgVariant);
    if (fs !== undefined) tokens["ds-button-text-lg"] = `${fs}px`;
  } else {
    if (baseH !== undefined) tokens["ds-button-h-lg"] = `${baseH + 6}px`;
    if (basePx !== undefined) tokens["ds-button-px-lg"] = `${basePx + 8}px`;
    if (baseFs !== undefined) tokens["ds-button-text-lg"] = `${baseFs + 2}px`;
  }

  const iconVariant = findCombo("default", "icon");
  if (iconVariant && typeof iconVariant.size?.height === "number") {
    tokens["ds-button-h-icon"] = `${Math.round(iconVariant.size.height)}px`;
  } else if (baseH !== undefined) {
    tokens["ds-button-h-icon"] = `${baseH + 2}px`;
  }

  return tokens;
}

export function extractVariantContractsFromSnapshots(
  snapshots: PrototypeSnapshot[],
  source: string,
): VariantContractsManifest {
  const components: Record<string, VariantContractEntry> = {};

  for (const snap of snapshots) {
    if (snap.spec.type !== "COMPONENT_SET") continue;
    const axes: Record<string, string[]> = {};
    const defs = snap.spec.componentProperties as
      | Record<string, { type?: string; variantOptions?: string[] }>
      | undefined;

    if (defs) {
      for (const [propName, def] of Object.entries(defs)) {
        if (def?.type === "VARIANT" && Array.isArray(def.variantOptions)) {
          axes[propName.trim().toLowerCase()] = def.variantOptions.map((v) =>
            v.trim(),
          );
        }
      }
    }

    if (Object.keys(axes).length === 0) {
      for (const child of snap.spec.children ?? []) {
        for (const part of child.name.split(",")) {
          const [rawKey, rawVal] = part.split("=").map((s) => s.trim());
          if (!rawKey || !rawVal) continue;
          const axisKey = rawKey.toLowerCase();
          axes[axisKey] ??= [];
          if (!axes[axisKey].includes(rawVal)) {
            axes[axisKey].push(rawVal);
          }
        }
      }
    }

    if (Object.keys(axes).length === 0) continue;
    const key = snap.matchedComponent ?? snap.name.replace(/^DS\//i, "").trim();
    components[key] = {
      nodeId: snap.nodeId,
      sourceFile: snap.sourceFile,
      variantCount: snap.spec.children?.length ?? 0,
      axes,
    };
  }

  return {
    source,
    syncedAt: new Date().toISOString(),
    components,
  };
}

export function extractComponentTokensFromSpec(
  slug: string,
  spec: NormalizedFigmaNode,
  presetPalette?: Record<string, string>,
): Record<string, string> {
  if (slug === "button") {
    return extractButtonTokensFromSpec(spec, presetPalette);
  }

  const variants =
    spec.type === "COMPONENT_SET" ? (spec.children ?? []) : [spec];
  const findVariant = (keyword: string) =>
    variants.find((child) => {
      const lower = child.name.toLowerCase();
      return (
        lower === keyword ||
        lower.endsWith(`=${keyword}`) ||
        lower.includes(`=${keyword},`)
      );
    });
  const tokens: Record<string, string> = {};

  // Surface/border colors follow semantic light/dark tokens (--card, --border, --input, --muted).
  // Single-mode component prototypes only drive mode-invariant radii, geometry, and preset color aliases.
  const radiusTokenBySlug: Record<string, string> = {
    input: "ds-input-radius",
    select: "ds-select-radius",
    card: "ds-card-radius",
    textarea: "ds-textarea-radius",
    alert: "ds-alert-radius",
    dialog: "ds-dialog-radius",
    tag: "ds-tag-radius",
    tooltip: "ds-tooltip-radius",
    sheet: "ds-sheet-radius",
    "dropdown-menu": "ds-dropdown-radius",
    "hover-card": "ds-hover-card-radius",
    toaster: "ds-toaster-radius",
    collapsible: "ds-collapsible-radius",
    pagination: "ds-pagination-radius",
  };

  if (slug in radiusTokenBySlug) {
    const base =
      findVariant("default") ??
      findVariant("subtle") ??
      findVariant("normal") ??
      variants[0];
    const radius = base?.style?.radius as number | undefined;
    if (typeof radius === "number") {
      tokens[radiusTokenBySlug[slug]] = `${radius}px`;
    }
    if (slug === "input" || slug === "select") {
      if (typeof base?.size?.height === "number") {
        tokens[`ds-${slug}-height`] = `${Math.round(base.size.height)}px`;
      }
      const pl = base?.layout?.pl;
      if (typeof pl === "number") {
        tokens[`ds-${slug}-px`] = `${Math.round(pl)}px`;
      }
    }
    if (slug === "card") {
      const pt = base?.layout?.pt;
      if (typeof pt === "number") {
        tokens["ds-card-padding"] = `${Math.round(pt)}px`;
      }
    }
  } else if (slug === "switch") {
    const onVariant = findVariant("on") ?? variants[0];
    const onFill = (onVariant?.style?.fills as string[] | undefined)?.[0];
    if (onFill) {
      tokens["ds-switch-on-bg"] = requirePresetColorVar(
        "Switch active fill",
        onFill,
        presetPalette,
        ["primary", "accent", "destructive"],
      );
    }
  } else if (slug === "progress") {
    const base = variants[0];
    const indicator = base?.children?.[0];
    const trackFill = (base?.style?.fills as string[] | undefined)?.[0];
    const barFill = (indicator?.style?.fills as string[] | undefined)?.[0];
    if (trackFill) {
      tokens["ds-progress-track"] = requirePresetColorVar(
        "Progress track fill",
        trackFill,
        presetPalette,
        ["muted", "secondary", "accent", "border"],
      );
    }
    if (barFill) {
      tokens["ds-progress-bar"] = requirePresetColorVar(
        "Progress bar fill",
        barFill,
        presetPalette,
        ["primary", "destructive", "accent-foreground"],
      );
    }
  }

  return tokens;
}

export function buildSnapshotsFromMasterFrame(
  masterFrame: FigmaRawNode,
  componentMap: ComponentMapFile,
): {
  snapshots: PrototypeSnapshot[];
  extractedTokens: {
    light: Record<string, string>;
    dark: Record<string, string>;
  } | null;
} {
  const snapshots: PrototypeSnapshot[] = [];
  const mergedTokens = {
    light: {} as Record<string, string>,
    dark: {} as Record<string, string>,
  };
  let hasTokens = false;

  const visibleChildren = (masterFrame.children ?? []).filter(
    (child) => child.visible !== false,
  );

  // Pass 1: Extract preset light/dark color palettes first so component fills resolve strictly against them
  for (const child of visibleChildren) {
    const slug = slugifyPrototypeName(child.name.trim());
    if (slug === "tokens" || slug === "light" || slug === "dark") {
      const pulled = extractTokensFromArea(child);
      Object.assign(mergedTokens.light, pulled.light);
      Object.assign(mergedTokens.dark, pulled.dark);
      if (
        Object.keys(pulled.light).length > 0 ||
        Object.keys(pulled.dark).length > 0
      ) {
        hasTokens = true;
      }
    }
  }

  const presetLightPalette = { ...mergedTokens.light };

  // Pass 2: Normalize all prototype nodes and extract component tokens mapped to preset color vars
  for (const child of visibleChildren) {
    const cleanName = child.name.trim();
    const slug = slugifyPrototypeName(cleanName);
    if (!slug) continue;

    const spec = normalizePrototypeNode(child);
    const componentTokens = extractComponentTokensFromSpec(
      slug,
      spec,
      presetLightPalette,
    );
    if (Object.keys(componentTokens).length > 0) {
      Object.assign(mergedTokens.light, componentTokens);
      Object.assign(mergedTokens.dark, componentTokens);
      hasTokens = true;
    }

    const matched = matchComponentEntry(cleanName, componentMap);

    snapshots.push({
      name: cleanName,
      slug,
      nodeId: child.id,
      matchedComponent: matched?.exportName ?? null,
      sourceFile: matched?.sourceFile ?? null,
      hash: hashSpec(spec),
      spec,
    });
  }

  return {
    snapshots,
    extractedTokens: hasTokens ? mergedTokens : null,
  };
}

export function diffSnapshots(
  nextSnapshots: PrototypeSnapshot[],
  previousManifest: SyncManifest | null,
  snapshotsDirRel: string,
): PrototypeDiffEntry[] {
  const prevBySlug = new Map(
    (previousManifest?.items ?? []).map((item) => [item.slug, item]),
  );
  const nextSlugs = new Set<string>();
  const entries: PrototypeDiffEntry[] = [];

  for (const snap of nextSnapshots) {
    nextSlugs.add(snap.slug);
    const prev = prevBySlug.get(snap.slug);
    const status: PrototypeDiffEntry["status"] = !prev
      ? "added"
      : prev.hash === snap.hash
        ? "unchanged"
        : "modified";

    entries.push({
      name: snap.name,
      slug: snap.slug,
      nodeId: snap.nodeId,
      status,
      matchedComponent: snap.matchedComponent,
      sourceFile: snap.sourceFile,
      snapshotFile: `${snapshotsDirRel}/${snap.slug}.json`,
      hash: snap.hash,
    });
  }

  for (const [slug, prev] of prevBySlug) {
    if (!nextSlugs.has(slug) && prev.status !== "removed") {
      entries.push({
        ...prev,
        status: "removed",
      });
    }
  }

  return entries;
}

function loadEnvLocal(repoRoot: string): void {
  const envPath = resolve(repoRoot, ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function fetchMasterFrameFromFigmaApi(
  token: string,
  fileKey: string,
  nodeId: string,
): Promise<FigmaRawNode> {
  const endpoint = `https://api.figma.com/v1/files/${encodeURIComponent(fileKey)}/nodes?ids=${encodeURIComponent(nodeId)}`;
  const response = await fetch(endpoint, {
    headers: {
      "X-Figma-Token": token,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    const retryAfter = response.headers.get("retry-after");
    const retryHint =
      response.status === 429
        ? ` (Figma API rate limit — wait ${retryAfter ? `${retryAfter}s` : "a few minutes"} and retry)`
        : "";
    throw new Error(
      `Figma API request failed (${response.status})${retryHint}: ${body.slice(0, 300)}`,
    );
  }

  const payload = (await response.json()) as {
    nodes?: Record<string, { document?: FigmaRawNode } | null>;
  };
  const doc = payload.nodes?.[nodeId]?.document;
  if (!doc) {
    throw new Error(
      `Node ${nodeId} not found in Figma file ${fileKey}. Check FIGMA_PROTOTYPE_FRAME_URL / FIGMA_DS_FRAME_ID.`,
    );
  }
  return doc;
}

const currentFile = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(currentFile), "..");
const COMPONENT_MAP_PATH = resolve(
  repoRoot,
  "packages/design-system/figma/component-map.json",
);
const SNAPSHOTS_DIR = resolve(
  repoRoot,
  "packages/design-system/figma/snapshots",
);
const MANIFEST_PATH = resolve(SNAPSHOTS_DIR, "sync-manifest.json");
export const DEFAULT_VARIANTS_PATH = resolve(
  repoRoot,
  "packages/design-system/figma/variants.json",
);

async function main() {
  loadEnvLocal(repoRoot);

  const fixtureFlagIndex = process.argv.indexOf("--fixture");
  const fixturePath =
    fixtureFlagIndex !== -1 ? process.argv[fixtureFlagIndex + 1] : undefined;

  let fileKey = process.env.FIGMA_FILE_KEY?.trim() ?? "";
  let nodeId = process.env.FIGMA_DS_FRAME_ID?.trim().replace(/-/g, ":") ?? "";
  const frameUrl = process.env.FIGMA_PROTOTYPE_FRAME_URL?.trim();

  if (frameUrl) {
    const parsed = parseFigmaFrameUrl(frameUrl);
    fileKey = parsed.fileKey;
    nodeId = parsed.nodeId;
  }

  let masterFrame: FigmaRawNode;
  if (fixturePath) {
    masterFrame = JSON.parse(
      readFileSync(resolve(repoRoot, fixturePath), "utf8"),
    ) as FigmaRawNode;
    fileKey = fileKey || "local-fixture";
    nodeId = nodeId || masterFrame.id;
  } else {
    const token = process.env.FIGMA_TOKEN?.trim();
    if (!token || !fileKey || !nodeId) {
      console.error(
        [
          "[figma:pull] Missing Figma configuration in environment or .env.local.",
          "Required:",
          "  FIGMA_TOKEN=<your Figma Personal Access Token>",
          "  FIGMA_PROTOTYPE_FRAME_URL=https://www.figma.com/design/<fileKey>/...?node-id=<frameId>",
          "(or FIGMA_FILE_KEY + FIGMA_DS_FRAME_ID)",
        ].join("\n"),
      );
      process.exit(1);
    }
    masterFrame = await fetchMasterFrameFromFigmaApi(token, fileKey, nodeId);
  }

  const componentMap = JSON.parse(
    readFileSync(COMPONENT_MAP_PATH, "utf8"),
  ) as ComponentMapFile;
  const previousManifest = existsSync(MANIFEST_PATH)
    ? (JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as SyncManifest)
    : null;

  const { snapshots, extractedTokens } = buildSnapshotsFromMasterFrame(
    masterFrame,
    componentMap,
  );

  mkdirSync(SNAPSHOTS_DIR, { recursive: true });
  for (const snap of snapshots) {
    writeFileSync(
      resolve(SNAPSHOTS_DIR, `${snap.slug}.json`),
      `${JSON.stringify(snap, null, 2)}\n`,
      "utf8",
    );
  }

  const snapshotsDirRel = relative(repoRoot, SNAPSHOTS_DIR);
  const diffEntries = diffSnapshots(
    snapshots,
    previousManifest,
    snapshotsDirRel,
  );

  const manifest: SyncManifest = {
    fileKey,
    prototypeFrameId: nodeId,
    prototypeFrameName: masterFrame.name,
    syncedAt: new Date().toISOString(),
    items: diffEntries,
  };
  writeFileSync(
    MANIFEST_PATH,
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );

  const variantContracts = extractVariantContractsFromSnapshots(
    snapshots,
    `${fileKey}#${nodeId}`,
  );
  writeFileSync(
    DEFAULT_VARIANTS_PATH,
    `${JSON.stringify(variantContracts, null, 2)}\n`,
    "utf8",
  );

  if (
    extractedTokens &&
    (Object.keys(extractedTokens.light).length > 0 ||
      Object.keys(extractedTokens.dark).length > 0)
  ) {
    const tokensSchema = JSON.parse(
      readFileSync(DEFAULT_TOKENS_PATH, "utf8"),
    ) as FigmaTokensSchema;
    const baseRadius =
      tokensSchema.semantic.light.radius ??
      tokensSchema.semantic.dark.radius ??
      "0.625rem";

    const nextSchema: FigmaTokensSchema = {
      meta: tokensSchema.meta,
      semantic: {
        light: {
          radius: baseRadius,
          ...extractedTokens.light,
        },
        dark: {
          radius: baseRadius,
          ...extractedTokens.dark,
        },
      },
    };
    writeFileSync(
      DEFAULT_TOKENS_PATH,
      `${JSON.stringify(nextSchema, null, 2)}\n`,
      "utf8",
    );
    syncFigmaTokens();
    console.log(
      "[figma:pull] Synced Tokens area -> tokens.json -> figma-pilot.generated.css",
    );
  }

  const iconsArea = masterFrame.children?.find(
    (child) =>
      child.visible !== false && /^(?:DS\/)?icons?$/i.test(child.name.trim()),
  );
  const figmaToken = process.env.FIGMA_TOKEN?.trim();
  if (iconsArea && !fixturePath && figmaToken) {
    const iconSummary = await pullIconsFromFigmaArea({
      token: figmaToken,
      fileKey,
      iconsArea,
    });
    console.log(
      `[figma:pull] Synced Icons area (${iconSummary.total} icon(s): +${iconSummary.added.length} ~${iconSummary.modified.length} -${iconSummary.removed.length}) -> icons.generated.tsx`,
    );
  }

  console.log(
    `[figma:pull] Pulled master frame "${masterFrame.name}" (${snapshots.length} prototype area(s)):`,
  );
  const changedItems = diffEntries.filter(
    (item) => item.status === "added" || item.status === "modified",
  );
  for (const entry of diffEntries) {
    const target = entry.sourceFile ?? "(unmapped — add to component-map.json)";
    console.log(
      `  - [${entry.status.toUpperCase()}] ${entry.name} -> ${target}`,
    );
  }

  if (changedItems.length > 0) {
    console.log(
      `\nNext step: ask AI to sync only the ${changedItems.length} changed prototype snapshot(s) into their target sourceFile(s).`,
    );
  } else {
    console.log("\nAll prototype components are already up to date.");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  void main();
}
