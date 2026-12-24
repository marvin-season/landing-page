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

export function extractButtonTokensFromSpec(
  buttonSpec: NormalizedFigmaNode,
): Record<string, string> {
  const variants =
    buttonSpec.type === "COMPONENT_SET"
      ? (buttonSpec.children ?? [])
      : [buttonSpec];
  const tokens: Record<string, string> = {};

  const findVariant = (keyword: string) =>
    variants.find((child) => {
      const lower = child.name.toLowerCase();
      return (
        lower === keyword ||
        lower.endsWith(`=${keyword}`) ||
        lower.includes(`=${keyword},`)
      );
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

  const defaultVariant = findVariant("default") ?? variants[0];
  if (defaultVariant) {
    const fills = defaultVariant.style?.fills as string[] | undefined;
    if (fills?.[0]) tokens["ds-button-bg"] = fills[0];
    const textColor = getFirstTextColor(defaultVariant);
    if (textColor) tokens["ds-button-fg"] = textColor;
    const radius = defaultVariant.style?.radius as number | undefined;
    if (typeof radius === "number") {
      tokens["ds-button-radius"] = `${radius}px`;
    }
  }

  const outlineVariant = findVariant("outline");
  if (outlineVariant) {
    const fills = outlineVariant.style?.fills as string[] | undefined;
    if (fills?.[0]) tokens["ds-button-outline-bg"] = fills[0];
    const strokes = outlineVariant.style?.strokes as string[] | undefined;
    if (strokes?.[0]) tokens["ds-button-outline-border"] = strokes[0];
    const textColor = getFirstTextColor(outlineVariant);
    if (textColor) tokens["ds-button-outline-fg"] = textColor;
  }

  return tokens;
}

export function extractComponentTokensFromSpec(
  slug: string,
  spec: NormalizedFigmaNode,
): Record<string, string> {
  if (slug === "button") {
    return extractButtonTokensFromSpec(spec);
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

  if (slug === "input" || slug === "select") {
    const base = findVariant("default") ?? variants[0];
    if (base) {
      const fills = base.style?.fills as string[] | undefined;
      const strokes = base.style?.strokes as string[] | undefined;
      const radius = base.style?.radius as number | undefined;
      if (fills?.[0]) tokens[`ds-${slug}-bg`] = fills[0];
      if (strokes?.[0]) tokens[`ds-${slug}-border`] = strokes[0];
      if (typeof radius === "number")
        tokens[`ds-${slug}-radius`] = `${radius}px`;
    }
  } else if (slug === "switch") {
    const onVariant = findVariant("on") ?? variants[0];
    const offVariant = findVariant("off") ?? variants[1];
    const onFill = (onVariant?.style?.fills as string[] | undefined)?.[0];
    const offFill = (offVariant?.style?.fills as string[] | undefined)?.[0];
    if (onFill) tokens["ds-switch-on-bg"] = onFill;
    if (offFill) tokens["ds-switch-off-bg"] = offFill;
  } else if (slug === "card") {
    const base = variants[0];
    if (base) {
      const fills = base.style?.fills as string[] | undefined;
      const strokes = base.style?.strokes as string[] | undefined;
      const radius = base.style?.radius as number | undefined;
      if (fills?.[0]) tokens["ds-card-bg"] = fills[0];
      if (strokes?.[0]) tokens["ds-card-border"] = strokes[0];
      if (typeof radius === "number") tokens["ds-card-radius"] = `${radius}px`;
    }
  } else if (slug === "textarea") {
    const base = findVariant("subtle") ?? variants[0];
    if (base) {
      const fills = base.style?.fills as string[] | undefined;
      const strokes = base.style?.strokes as string[] | undefined;
      const radius = base.style?.radius as number | undefined;
      if (fills?.[0]) tokens["ds-textarea-bg"] = fills[0];
      if (strokes?.[0]) tokens["ds-textarea-border"] = strokes[0];
      if (typeof radius === "number") {
        tokens["ds-textarea-radius"] = `${radius}px`;
      }
    }
  } else if (slug === "progress") {
    const base = variants[0];
    const indicator = base?.children?.[0];
    const trackFill = (base?.style?.fills as string[] | undefined)?.[0];
    const barFill = (indicator?.style?.fills as string[] | undefined)?.[0];
    if (trackFill) tokens["ds-progress-track"] = trackFill;
    if (barFill) tokens["ds-progress-bar"] = barFill;
  } else if (slug === "alert" || slug === "dialog") {
    const base = findVariant("default") ?? variants[0];
    if (base) {
      const fills = base.style?.fills as string[] | undefined;
      const strokes = base.style?.strokes as string[] | undefined;
      const radius = base.style?.radius as number | undefined;
      if (fills?.[0]) tokens[`ds-${slug}-bg`] = fills[0];
      if (strokes?.[0]) tokens[`ds-${slug}-border`] = strokes[0];
      if (typeof radius === "number")
        tokens[`ds-${slug}-radius`] = `${radius}px`;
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

  for (const child of masterFrame.children ?? []) {
    if (child.visible === false) continue;
    const cleanName = child.name.trim();
    const slug = slugifyPrototypeName(cleanName);
    if (!slug) continue;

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

    const spec = normalizePrototypeNode(child);
    const componentTokens = extractComponentTokensFromSpec(slug, spec);
    if (Object.keys(componentTokens).length > 0) {
      Object.assign(mergedTokens.light, componentTokens);
      if (slug === "button" || slug === "switch" || slug === "progress") {
        Object.assign(mergedTokens.dark, componentTokens);
      } else {
        for (const [key, value] of Object.entries(componentTokens)) {
          if (key.endsWith("-radius")) {
            mergedTokens.dark[key] = value;
          }
        }
      }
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
    throw new Error(
      `Figma API request failed (${response.status}): ${body.slice(0, 300)}`,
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

  if (
    extractedTokens &&
    (Object.keys(extractedTokens.light).length > 0 ||
      Object.keys(extractedTokens.dark).length > 0)
  ) {
    const tokensSchema = JSON.parse(
      readFileSync(DEFAULT_TOKENS_PATH, "utf8"),
    ) as FigmaTokensSchema;
    Object.assign(tokensSchema.semantic.light, extractedTokens.light);
    Object.assign(tokensSchema.semantic.dark, extractedTokens.dark);
    writeFileSync(
      DEFAULT_TOKENS_PATH,
      `${JSON.stringify(tokensSchema, null, 2)}\n`,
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
