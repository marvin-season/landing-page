import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type FigmaRawNode, parseFigmaFrameUrl } from "./pull-figma-ds";

export interface FigmaIconNodeRef {
  name: string;
  slug: string;
  nodeId: string;
  multicolor: boolean;
}

export interface IconManifestEntry {
  slug: string;
  name: string;
  nodeId: string | null;
  multicolor: boolean;
  hash: string;
}

export interface IconManifest {
  source: string;
  syncedAt: string;
  icons: IconManifestEntry[];
}

const SVG_ATTR_TO_JSX: Record<string, string> = {
  class: "className",
  "clip-path": "clipPath",
  "clip-rule": "clipRule",
  "color-interpolation-filters": "colorInterpolationFilters",
  "fill-opacity": "fillOpacity",
  "fill-rule": "fillRule",
  "flood-color": "floodColor",
  "flood-opacity": "floodOpacity",
  "font-family": "fontFamily",
  "font-size": "fontSize",
  "font-weight": "fontWeight",
  "marker-end": "markerEnd",
  "marker-mid": "markerMid",
  "marker-start": "markerStart",
  "shape-rendering": "shapeRendering",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-miterlimit": "strokeMiterlimit",
  "stroke-opacity": "strokeOpacity",
  "stroke-width": "strokeWidth",
  "text-anchor": "textAnchor",
  "xlink:href": "xlinkHref",
  "xmlns:xlink": "xmlnsXlink",
};

export function slugifyIconName(rawName: string): string {
  return rawName
    .trim()
    .replace(/^(?:DS\/)?(?:Icons?\/)?(?:color\/)?/i, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isMulticolorIconName(rawName: string): boolean {
  const lower = rawName.trim().toLowerCase();
  return (
    lower.startsWith("color/") ||
    lower.includes("/color/") ||
    lower.endsWith("-multicolor") ||
    lower.endsWith("-color")
  );
}

export function sanitizeFigmaSvg(
  rawSvg: string,
  options?: { multicolor?: boolean },
): string {
  let svg = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();

  const openTagMatch = svg.match(/<svg\b([^>]*)>/i);
  if (!openTagMatch) {
    throw new Error("Invalid SVG: missing <svg> root element.");
  }

  let openAttrs = openTagMatch[1];
  const widthMatch = openAttrs.match(/\bwidth=["']([0-9.]+)(?:px)?["']/i);
  const heightMatch = openAttrs.match(/\bheight=["']([0-9.]+)(?:px)?["']/i);
  const hasViewBox = /\bviewBox=/i.test(openAttrs);

  openAttrs = openAttrs
    .replace(/\s+\bwidth=["'][^"']*["']/gi, "")
    .replace(/\s+\bheight=["'][^"']*["']/gi, "");

  if (!hasViewBox) {
    const vbW = widthMatch?.[1] ?? "24";
    const vbH = heightMatch?.[1] ?? "24";
    openAttrs = `${openAttrs} viewBox="0 0 ${vbW} ${vbH}"`;
  }

  svg = svg.replace(/<svg\b[^>]*>/i, `<svg${openAttrs}>`);

  if (!options?.multicolor) {
    svg = svg.replace(
      /\b(stroke|fill)=["']([^"']+)["']/gi,
      (full, attr: string, value: string) => {
        const trimmed = value.trim().toLowerCase();
        if (
          trimmed === "none" ||
          trimmed === "transparent" ||
          trimmed === "currentcolor" ||
          trimmed.startsWith("url(")
        ) {
          return full;
        }
        return `${attr}="currentColor"`;
      },
    );
  }

  return `${svg}\n`;
}

function convertSvgMarkupToJsx(innerMarkup: string): string {
  return innerMarkup
    .replace(/\b([a-z]+(?:[-:][a-z]+)+)=/g, (full, attr: string) => {
      const mapped = SVG_ATTR_TO_JSX[attr];
      return mapped ? `${mapped}=` : full;
    })
    .trim();
}

function parseRootSvgAttributes(svg: string): {
  viewBox: string;
  fill: string;
  stroke?: string;
  strokeWidth?: string;
  strokeLinecap?: string;
  strokeLinejoin?: string;
  innerJsx: string;
} {
  const openTagMatch = svg.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
  if (!openTagMatch) {
    throw new Error("Invalid SVG markup: could not parse <svg>...</svg>.");
  }
  const attrs = openTagMatch[1];
  const inner = openTagMatch[2];

  const getAttr = (name: string): string | undefined => {
    const match = attrs.match(new RegExp(`\\b${name}=["']([^"']+)["']`, "i"));
    return match?.[1];
  };

  return {
    viewBox: getAttr("viewBox") ?? "0 0 24 24",
    fill: getAttr("fill") ?? "none",
    stroke: getAttr("stroke"),
    strokeWidth: getAttr("stroke-width"),
    strokeLinecap: getAttr("stroke-linecap"),
    strokeLinejoin: getAttr("stroke-linejoin"),
    innerJsx: convertSvgMarkupToJsx(inner),
  };
}

function indentMultiline(code: string, spaces: number): string {
  const pad = " ".repeat(spaces);
  return code
    .split("\n")
    .map((line) => (line.trim() ? `${pad}${line.trim()}` : ""))
    .filter(Boolean)
    .join("\n");
}

export function compileIconsModule(
  icons: Array<{ slug: string; svg: string }>,
): string {
  const sorted = [...icons].sort((a, b) => a.slug.localeCompare(b.slug));
  const namesLiteral = sorted.map((item) => `  "${item.slug}",`).join("\n");

  const entriesCode = sorted
    .map((item) => {
      const parsed = parseRootSvgAttributes(item.svg);
      const propsLines = [
        `    viewBox: "${parsed.viewBox}",`,
        `    fill: "${parsed.fill}",`,
      ];
      if (parsed.stroke) {
        propsLines.push(`    stroke: "${parsed.stroke}",`);
      }
      if (parsed.strokeWidth) {
        propsLines.push(`    strokeWidth: "${parsed.strokeWidth}",`);
      }
      if (parsed.strokeLinecap) {
        propsLines.push(`    strokeLinecap: "${parsed.strokeLinecap}",`);
      }
      if (parsed.strokeLinejoin) {
        propsLines.push(`    strokeLinejoin: "${parsed.strokeLinejoin}",`);
      }

      const indentedInner = indentMultiline(parsed.innerJsx, 8);
      const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(item.slug)
        ? item.slug
        : `"${item.slug}"`;
      return [
        `  ${key}: {`,
        ...propsLines,
        "    render: () => (",
        "      <>",
        indentedInner,
        "      </>",
        "    ),",
        "  },",
      ].join("\n");
    })
    .join("\n");

  return [
    "/* AUTO-GENERATED FILE — DO NOT EDIT MANUALLY. */",
    "/* Source: packages/design-system/figma/icons/*.svg */",
    "/* Run `nr figma:sync-icons` or `nr figma:pull-icons` after updating Figma Icons. */",
    "",
    'import type * as React from "react";',
    "",
    "export const DS_ICON_NAMES = [",
    namesLiteral,
    "] as const;",
    "",
    "export type DsIconName = (typeof DS_ICON_NAMES)[number];",
    "",
    "export interface DsIconDefinition {",
    "  viewBox: string;",
    "  fill: string;",
    "  stroke?: string;",
    "  strokeWidth?: string;",
    '  strokeLinecap?: "butt" | "round" | "square" | "inherit";',
    '  strokeLinejoin?: "miter" | "round" | "bevel" | "inherit";',
    "  render: () => React.ReactNode;",
    "}",
    "",
    "export const DS_ICON_DEFINITIONS: Record<DsIconName, DsIconDefinition> = {",
    entriesCode,
    "};",
    "",
  ].join("\n");
}

/**
 * Recursively collects icon leaf nodes (COMPONENT / COMPONENT_SET variants / FRAME / VECTOR)
 * inside a Figma `Icons` area.
 */
export function collectIconNodesFromArea(
  iconsArea: FigmaRawNode,
): FigmaIconNodeRef[] {
  const results: FigmaIconNodeRef[] = [];
  const seenSlugs = new Set<string>();

  function visit(node: FigmaRawNode) {
    for (const child of node.children ?? []) {
      if (child.visible === false) continue;

      if (child.type === "SECTION" || child.type === "GROUP") {
        visit(child);
        continue;
      }

      if (child.type === "COMPONENT_SET") {
        // Use the first default variant or direct children if named separately
        const firstVariant = child.children?.find((c) => c.visible !== false);
        if (firstVariant) {
          const slug = slugifyIconName(child.name);
          if (slug && !seenSlugs.has(slug)) {
            seenSlugs.add(slug);
            results.push({
              name: child.name.trim(),
              slug,
              nodeId: firstVariant.id,
              multicolor: isMulticolorIconName(child.name),
            });
          }
        }
        continue;
      }

      if (
        child.type === "COMPONENT" ||
        child.type === "FRAME" ||
        child.type === "INSTANCE"
      ) {
        const slug = slugifyIconName(child.name);
        if (slug && !seenSlugs.has(slug)) {
          seenSlugs.add(slug);
          results.push({
            name: child.name.trim(),
            slug,
            nodeId: child.id,
            multicolor: isMulticolorIconName(child.name),
          });
        }
      }
    }
  }

  visit(iconsArea);
  return results;
}

const currentFile = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(currentFile), "..");
export const DEFAULT_ICONS_DIR = resolve(
  repoRoot,
  "packages/design-system/figma/icons",
);
export const DEFAULT_ICONS_OUTPUT_PATH = resolve(
  repoRoot,
  "packages/design-system/src/icons/icons.generated.tsx",
);

function normalizeCodeForCompare(code: string): string {
  return code
    .replace(/\s+/g, " ")
    .replace(/\s*\/>/g, "/>")
    .replace(/>\s+</g, "><")
    .trim();
}

export function syncFigmaIcons(options?: {
  iconsDir?: string;
  outputPath?: string;
  checkOnly?: boolean;
}): { changed: boolean; count: number; code: string } {
  const iconsDir = options?.iconsDir ?? DEFAULT_ICONS_DIR;
  const outputPath = options?.outputPath ?? DEFAULT_ICONS_OUTPUT_PATH;

  if (!existsSync(iconsDir)) {
    throw new Error(`Figma icons directory not found: ${iconsDir}`);
  }

  const svgFiles = readdirSync(iconsDir)
    .filter((file) => file.endsWith(".svg"))
    .sort();

  const icons = svgFiles.map((file) => {
    const slug = file.replace(/\.svg$/i, "");
    const rawSvg = readFileSync(resolve(iconsDir, file), "utf8");
    const sanitized = sanitizeFigmaSvg(rawSvg, {
      multicolor: isMulticolorIconName(slug),
    });
    return { slug, svg: sanitized };
  });

  const nextCode = compileIconsModule(icons);
  const prevCode = existsSync(outputPath)
    ? readFileSync(outputPath, "utf8")
    : "";
  const changed =
    normalizeCodeForCompare(prevCode) !== normalizeCodeForCompare(nextCode);

  if (!options?.checkOnly && changed) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, nextCode, "utf8");
  }

  return { changed, count: icons.length, code: nextCode };
}

export async function pullIconsFromFigmaArea(options: {
  token: string;
  fileKey: string;
  iconsArea: FigmaRawNode;
  iconsDir?: string;
  outputPath?: string;
  prune?: boolean;
}): Promise<{
  total: number;
  added: string[];
  modified: string[];
  removed: string[];
  localOnly: string[];
}> {
  const iconsDir = options.iconsDir ?? DEFAULT_ICONS_DIR;
  const iconRefs = collectIconNodesFromArea(options.iconsArea);
  if (iconRefs.length === 0) {
    return { total: 0, added: [], modified: [], removed: [], localOnly: [] };
  }

  const idsParam = iconRefs.map((ref) => ref.nodeId).join(",");
  const imagesUrl = `https://api.figma.com/v1/images/${encodeURIComponent(options.fileKey)}?ids=${encodeURIComponent(idsParam)}&format=svg&svg_include_id=false`;
  const imagesRes = await fetch(imagesUrl, {
    headers: { "X-Figma-Token": options.token },
  });

  if (!imagesRes.ok) {
    const body = await imagesRes.text();
    throw new Error(
      `Figma SVG export API failed (${imagesRes.status}): ${body.slice(0, 300)}`,
    );
  }

  const imagesPayload = (await imagesRes.json()) as {
    images?: Record<string, string | null>;
  };

  mkdirSync(iconsDir, { recursive: true });
  const existingFiles = new Set(
    readdirSync(iconsDir)
      .filter((file) => file.endsWith(".svg"))
      .map((file) => file.replace(/\.svg$/i, "")),
  );

  const added: string[] = [];
  const modified: string[] = [];
  const manifestEntries: IconManifestEntry[] = [];
  const nextSlugs = new Set<string>();

  for (const ref of iconRefs) {
    const svgUrl = imagesPayload.images?.[ref.nodeId];
    if (!svgUrl) continue;

    const svgRes = await fetch(svgUrl);
    if (!svgRes.ok) {
      throw new Error(`Failed downloading SVG for icon "${ref.name}"`);
    }
    const rawSvg = await svgRes.text();
    const sanitized = sanitizeFigmaSvg(rawSvg, { multicolor: ref.multicolor });
    const targetPath = resolve(iconsDir, `${ref.slug}.svg`);
    const prevSvg = existsSync(targetPath)
      ? readFileSync(targetPath, "utf8")
      : null;

    if (prevSvg === null) {
      added.push(ref.slug);
      writeFileSync(targetPath, sanitized, "utf8");
    } else if (prevSvg !== sanitized) {
      modified.push(ref.slug);
      writeFileSync(targetPath, sanitized, "utf8");
    }

    nextSlugs.add(ref.slug);
    manifestEntries.push({
      slug: ref.slug,
      name: ref.name,
      nodeId: ref.nodeId,
      multicolor: ref.multicolor,
      hash: createHash("sha256").update(sanitized).digest("hex").slice(0, 16),
    });
  }

  const removed: string[] = [];
  const localOnly: string[] = [];
  for (const existingSlug of existingFiles) {
    if (!nextSlugs.has(existingSlug)) {
      if (options.prune) {
        unlinkSync(resolve(iconsDir, `${existingSlug}.svg`));
        removed.push(existingSlug);
      } else {
        localOnly.push(existingSlug);
      }
    }
  }

  const manifest: IconManifest = {
    source: `${options.fileKey}#${options.iconsArea.id}`,
    syncedAt: new Date().toISOString(),
    icons: manifestEntries.sort((a, b) => a.slug.localeCompare(b.slug)),
  };
  writeFileSync(
    resolve(iconsDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );

  syncFigmaIcons({ iconsDir, outputPath: options.outputPath });

  return { total: nextSlugs.size, added, modified, removed, localOnly };
}

function loadEnvLocal(root: string): void {
  const envPath = resolve(root, ".env.local");
  if (!existsSync(envPath)) return;
  for (const rawLine of readFileSync(envPath, "utf8").split("\n")) {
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

async function runCli() {
  loadEnvLocal(repoRoot);
  const checkOnly = process.argv.includes("--check");
  const pullRemote = process.argv.includes("--pull");

  if (pullRemote) {
    const token = process.env.FIGMA_TOKEN?.trim();
    const iconsFrameUrl =
      process.env.FIGMA_ICONS_FRAME_URL?.trim() ||
      process.env.FIGMA_PROTOTYPE_FRAME_URL?.trim();

    if (!token || !iconsFrameUrl) {
      console.error(
        [
          "[figma:pull-icons] Missing Figma configuration in environment or .env.local.",
          "Required:",
          "  FIGMA_TOKEN=<your Figma Personal Access Token>",
          "  FIGMA_ICONS_FRAME_URL=https://www.figma.com/design/<fileKey>/...?node-id=<iconsFrameId>",
          "  (or FIGMA_PROTOTYPE_FRAME_URL containing an `Icons` child area)",
        ].join("\n"),
      );
      process.exit(1);
    }

    const { fileKey, nodeId } = parseFigmaFrameUrl(iconsFrameUrl);
    const res = await fetch(
      `https://api.figma.com/v1/files/${encodeURIComponent(fileKey)}/nodes?ids=${encodeURIComponent(nodeId)}`,
      { headers: { "X-Figma-Token": token } },
    );
    if (!res.ok) {
      throw new Error(`Figma API failed (${res.status}): ${await res.text()}`);
    }
    const payload = (await res.json()) as {
      nodes?: Record<string, { document?: FigmaRawNode } | null>;
    };
    const rootDoc = payload.nodes?.[nodeId]?.document;
    if (!rootDoc) {
      throw new Error(`Figma node ${nodeId} not found in file ${fileKey}.`);
    }

    const iconsArea =
      rootDoc.children?.find((child) =>
        /^(?:DS\/)?icons?$/i.test(child.name.trim()),
      ) ?? rootDoc;

    const summary = await pullIconsFromFigmaArea({
      token,
      fileKey,
      iconsArea,
      prune: process.argv.includes("--prune"),
    });
    console.log(
      `[figma:pull-icons] Synced ${summary.total} icon(s) (added: ${summary.added.length}, modified: ${summary.modified.length}, removed: ${summary.removed.length}, kept local-only: ${summary.localOnly.length}).`,
    );
    return;
  }

  const { changed, count } = syncFigmaIcons({ checkOnly });
  if (checkOnly) {
    if (changed) {
      console.error(
        "[figma:sync-icons] Drift detected: packages/design-system/src/icons/icons.generated.tsx is out of date. Run `nr figma:sync-icons`.",
      );
      process.exit(1);
    }
    console.log(
      `[figma:sync-icons] OK: ${count} icon(s) match icons.generated.tsx.`,
    );
  } else {
    console.log(
      changed
        ? `[figma:sync-icons] Compiled ${count} icon(s) -> packages/design-system/src/icons/icons.generated.tsx`
        : `[figma:sync-icons] Already up to date (${count} icon(s)).`,
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  void runCli();
}
