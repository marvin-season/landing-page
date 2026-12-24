import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface FigmaTokensSchema {
  meta: {
    source: string;
    version: string;
    scopeSelector: string;
  };
  primitives?: Record<string, unknown>;
  semantic: {
    light: Record<string, string>;
    dark: Record<string, string>;
  };
}

const REFERENCE_PATTERN = /^\{([a-zA-Z0-9_.-]+)\}$/;

function lookupPath(root: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((current, segment) => {
    if (current && typeof current === "object" && segment in current) {
      return (current as Record<string, unknown>)[segment];
    }
    return undefined;
  }, root);
}

export function resolveTokenValue(
  rawValue: string,
  schema: FigmaTokensSchema,
  visited = new Set<string>(),
): string {
  const match = rawValue.trim().match(REFERENCE_PATTERN);
  if (!match) {
    return rawValue;
  }

  const refPath = match[1];
  if (visited.has(refPath)) {
    throw new Error(`Circular token reference detected: ${refPath}`);
  }
  visited.add(refPath);

  const resolved = lookupPath(
    schema as unknown as Record<string, unknown>,
    refPath,
  );
  if (typeof resolved !== "string") {
    throw new Error(`Unresolved Figma token reference: {${refPath}}`);
  }

  return resolveTokenValue(resolved, schema, visited);
}

function renderDeclarations(
  entries: Record<string, string>,
  schema: FigmaTokensSchema,
): string {
  return Object.entries(entries)
    .map(([name, rawValue]) => {
      const resolved = resolveTokenValue(rawValue, schema);
      return `  --${name}: ${resolved};`;
    })
    .join("\n");
}

export function compileFigmaTokensCss(schema: FigmaTokensSchema): string {
  const selector = schema.meta.scopeSelector;
  const lightBlock = renderDeclarations(schema.semantic.light, schema);
  const darkBlock = renderDeclarations(schema.semantic.dark, schema);
  const isGlobalRoot = selector === ":root, .light" || selector === ":root";

  const lightSelectorLines =
    selector === ":root, .light" ? [":root,", ".light {"] : [`${selector} {`];
  const darkSelectorLines = isGlobalRoot
    ? [".dark {"]
    : [`.dark ${selector},`, `${selector}.dark {`];

  return [
    "/* AUTO-GENERATED FILE — DO NOT EDIT MANUALLY. */",
    `/* Source: packages/design-system/figma/tokens.json (v${schema.meta.version}) */`,
    "/* Run `nr figma:sync-tokens` to regenerate after updating Figma Variables. */",
    "",
    ...lightSelectorLines,
    lightBlock,
    "}",
    "",
    ...darkSelectorLines,
    darkBlock,
    "}",
    "",
  ].join("\n");
}

const currentFile = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(currentFile), "..");
export const DEFAULT_TOKENS_PATH = resolve(
  repoRoot,
  "packages/design-system/figma/tokens.json",
);
export const DEFAULT_OUTPUT_PATH = resolve(
  repoRoot,
  "src/styles/themes/figma-pilot.generated.css",
);

export function syncFigmaTokens(options?: {
  tokensPath?: string;
  outputPath?: string;
  checkOnly?: boolean;
}): { changed: boolean; css: string } {
  const tokensPath = options?.tokensPath ?? DEFAULT_TOKENS_PATH;
  const outputPath = options?.outputPath ?? DEFAULT_OUTPUT_PATH;
  const schema = JSON.parse(
    readFileSync(tokensPath, "utf8"),
  ) as FigmaTokensSchema;
  const nextCss = compileFigmaTokensCss(schema);
  const prevCss = existsSync(outputPath)
    ? readFileSync(outputPath, "utf8")
    : "";
  const changed = prevCss !== nextCss;

  if (!options?.checkOnly && changed) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, nextCss, "utf8");
  }

  return { changed, css: nextCss };
}

if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  const checkOnly = process.argv.includes("--check");
  const { changed } = syncFigmaTokens({ checkOnly });

  if (checkOnly) {
    if (changed) {
      console.error(
        "[figma:sync-tokens] Drift detected: src/styles/themes/figma-pilot.generated.css is out of date. Run `nr figma:sync-tokens`.",
      );
      process.exit(1);
    }
    console.log("[figma:sync-tokens] OK: generated CSS matches tokens.json.");
  } else {
    console.log(
      changed
        ? "[figma:sync-tokens] Updated src/styles/themes/figma-pilot.generated.css"
        : "[figma:sync-tokens] Already up to date.",
    );
  }
}
