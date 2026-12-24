import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_VARIANTS_PATH,
  type VariantContractEntry,
  type VariantContractsManifest,
} from "./pull-figma-ds";
import { syncFigmaIcons } from "./sync-figma-icons";
import {
  DEFAULT_TOKENS_PATH,
  type FigmaTokensSchema,
  syncFigmaTokens,
} from "./sync-figma-tokens";

export interface PilotViolation {
  file: string;
  line: number;
  rule: string;
  message: string;
}

const FORBIDDEN_IMPORT_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /from\s+["'][^"']*\/_(?:hooks|services|containers)(?:\/|["'])/,
    reason:
      "Views must stay purely presentational and cannot import _hooks, _services, or _containers.",
  },
  {
    pattern:
      /from\s+["'](?:next\/navigation|@\/lib\/trpc|@tanstack\/react-query|axios)["']/,
    reason:
      "Views must receive data and navigation callbacks via props instead of importing routing or data clients.",
  },
  {
    pattern:
      /from\s+["'](?:lucide-react|@heroicons\/|react-icons(?:\/)?)[^"']*["']/,
    reason:
      "Views must use <DsIcon /> from @landing-page/design-system (synced from Figma Icons) instead of third-party icon libraries.",
  },
];

const FORBIDDEN_CODE_PATTERNS: Array<{
  rule: string;
  pattern: RegExp;
  message: string;
}> = [
  {
    rule: "no-direct-fetch",
    pattern: /\bfetch\s*\(/,
    message:
      "Direct fetch() calls are forbidden inside _views/. Move requests into _services/ and pass data via props.",
  },
  {
    rule: "no-hardcoded-color",
    pattern:
      /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:rgb|rgba|hsl|hsla)\s*\(/,
    message:
      "Hardcoded colors are forbidden in _views/. Use semantic Tailwind tokens backed by Figma Variables.",
  },
  {
    rule: "no-arbitrary-px",
    pattern:
      /\b(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|w|h|min-w|max-w|min-h|max-h|text|rounded)-\[\d+(?:\.\d+)?px\]/,
    message:
      "Arbitrary pixel Tailwind classes are forbidden in _views/. Use design-system spacing/sizing scale tokens.",
  },
  {
    rule: "use-design-system-controls",
    pattern: /<(?:button|input|select|textarea)(?:\s|>)/,
    message:
      "Use @landing-page/design-system controls (Button, Input, Select, Textarea) instead of raw HTML form controls.",
  },
];

export function auditViewSource(
  filePath: string,
  content: string,
): PilotViolation[] {
  const violations: PilotViolation[] = [];
  const lines = content.split("\n");

  for (let index = 0; index < lines.length; index += 1) {
    const lineText = lines[index];
    const lineNumber = index + 1;

    for (const rule of FORBIDDEN_IMPORT_PATTERNS) {
      if (rule.pattern.test(lineText)) {
        violations.push({
          file: filePath,
          line: lineNumber,
          rule: "no-logic-import",
          message: rule.reason,
        });
      }
    }

    for (const rule of FORBIDDEN_CODE_PATTERNS) {
      if (rule.pattern.test(lineText)) {
        violations.push({
          file: filePath,
          line: lineNumber,
          rule: rule.rule,
          message: rule.message,
        });
      }
    }
  }

  return violations;
}

const THEME_COLOR_LITERAL_PATTERN =
  /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:rgb|rgba|hsl|hsla|oklch)\s*\(/;

export function auditThemeCssSource(
  filePath: string,
  content: string,
): PilotViolation[] {
  const violations: PilotViolation[] = [];
  const lines = content.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const lineText = lines[index];
    if (THEME_COLOR_LITERAL_PATTERN.test(lineText)) {
      violations.push({
        file: filePath,
        line: index + 1,
        rule: "no-project-color-definitions",
        message:
          "Hardcoded color definitions are forbidden in project CSS. Define colors in Figma and run `nr figma:pull`.",
      });
    }
  }
  return violations;
}

function findMatchingBrace(source: string, openIndex: number): number {
  let depth = 0;
  let quote: '"' | "'" | "`" | null = null;
  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === "\\") {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === "/" && source[i + 1] === "/") {
      const nl = source.indexOf("\n", i);
      if (nl === -1) return -1;
      i = nl;
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      if (end === -1) return -1;
      i = end + 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function extractTopLevelObjectEntries(
  blockBody: string,
): Array<{ key: string; valueStart: number; valueEnd: number }> {
  const entries: Array<{ key: string; valueStart: number; valueEnd: number }> =
    [];
  let i = 0;
  const len = blockBody.length;
  while (i < len) {
    // skip whitespace, commas, comments
    while (i < len && /[\s,]/.test(blockBody[i])) i += 1;
    if (blockBody[i] === "/" && blockBody[i + 1] === "/") {
      const nl = blockBody.indexOf("\n", i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (blockBody[i] === "/" && blockBody[i + 1] === "*") {
      const end = blockBody.indexOf("*/", i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    if (i >= len) break;

    let key = "";
    if (blockBody[i] === '"' || blockBody[i] === "'") {
      const q = blockBody[i];
      const endQ = blockBody.indexOf(q, i + 1);
      if (endQ === -1) break;
      key = blockBody.slice(i + 1, endQ);
      i = endQ + 1;
    } else {
      const match = blockBody.slice(i).match(/^([a-zA-Z0-9_$-]+)/);
      if (!match) break;
      key = match[1];
      i += key.length;
    }

    while (i < len && /\s/.test(blockBody[i])) i += 1;
    if (blockBody[i] !== ":") {
      // skip until next comma at depth 0
      while (i < len && blockBody[i] !== ",") i += 1;
      continue;
    }
    i += 1;
    while (i < len && /\s/.test(blockBody[i])) i += 1;
    const valueStart = i;

    let depth = 0;
    let quote: '"' | "'" | "`" | null = null;
    while (i < len) {
      const ch = blockBody[i];
      if (quote) {
        if (ch === "\\") i += 1;
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
      } else if (ch === "{" || ch === "(" || ch === "[") {
        depth += 1;
      } else if (ch === "}" || ch === ")" || ch === "]") {
        depth -= 1;
      } else if (ch === "," && depth === 0) {
        break;
      }
      i += 1;
    }
    entries.push({ key, valueStart, valueEnd: i });
  }
  return entries;
}

export function extractCvaVariantAxes(
  source: string,
): Record<string, string[]> {
  const axes: Record<string, string[]> = {};
  const cvaPattern = /\bcva\s*\(/g;

  for (const match of source.matchAll(cvaPattern)) {
    const startIdx = match.index ?? 0;
    const variantsIdx = source.indexOf("variants", startIdx);
    if (variantsIdx === -1) continue;
    const colonIdx = source.indexOf(":", variantsIdx + "variants".length);
    if (colonIdx === -1) continue;
    const openBrace = source.indexOf("{", colonIdx);
    if (openBrace === -1) continue;
    const closeBrace = findMatchingBrace(source, openBrace);
    if (closeBrace === -1) continue;

    const variantsBody = source.slice(openBrace + 1, closeBrace);
    for (const axisEntry of extractTopLevelObjectEntries(variantsBody)) {
      const valText = variantsBody.slice(
        axisEntry.valueStart,
        axisEntry.valueEnd,
      );
      const innerOpen = valText.indexOf("{");
      const innerClose = valText.lastIndexOf("}");
      if (innerOpen === -1 || innerClose <= innerOpen) continue;
      const innerBody = valText.slice(innerOpen + 1, innerClose);
      const axisName = axisEntry.key.toLowerCase();
      axes[axisName] ??= [];
      for (const option of extractTopLevelObjectEntries(innerBody)) {
        if (!axes[axisName].includes(option.key)) {
          axes[axisName].push(option.key);
        }
      }
    }
  }

  return axes;
}

function extractInlineUnionPropValues(
  source: string,
  propName: string,
): string[] | null {
  const pattern = new RegExp(
    `\\b${propName}\\s*\\?:\\s*((?:["'][a-zA-Z0-9_-]+["']\\s*\\|?\\s*)+)`,
  );
  const match = source.match(pattern);
  if (!match) return null;
  const values = [...match[1].matchAll(/["']([a-zA-Z0-9_-]+)["']/g)].map(
    (m) => m[1],
  );
  return values.length > 0 ? values : null;
}

export function auditDesignSystemVariants(
  componentName: string,
  sourceFile: string,
  sourceContent: string,
  contract: VariantContractEntry,
): PilotViolation[] {
  const violations: PilotViolation[] = [];
  const cvaAxes = extractCvaVariantAxes(sourceContent);
  const hasCva = Object.keys(cvaAxes).length > 0;

  if (hasCva) {
    for (const [axisName, codeValues] of Object.entries(cvaAxes)) {
      const figmaValues = contract.axes[axisName];
      if (!figmaValues) {
        // Size scale is defined in Figma Sizing Variables rather than duplicated across all visual variants.
        if (axisName === "size" && "variant" in contract.axes) {
          continue;
        }
        violations.push({
          file: sourceFile,
          line: 1,
          rule: "figma-variant-contract",
          message: `Code defines uncontrolled ${componentName} cva axis "${axisName}" not present in Figma prototype (${contract.nodeId}). Define it in Figma first and run \`nr figma:pull\`.`,
        });
        continue;
      }

      for (const value of codeValues) {
        if (!figmaValues.includes(value)) {
          violations.push({
            file: sourceFile,
            line: 1,
            rule: "figma-variant-contract",
            message: `Uncontrolled ${componentName} ${axisName} "${value}" is not defined in Figma prototype (${contract.nodeId}). Add it in Figma first and run \`nr figma:pull\`.`,
          });
        }
      }

      for (const figmaVal of figmaValues) {
        if (!codeValues.includes(figmaVal)) {
          violations.push({
            file: sourceFile,
            line: 1,
            rule: "figma-variant-contract",
            message: `Figma prototype (${contract.nodeId}) defines ${componentName} ${axisName} "${figmaVal}" missing in code.`,
          });
        }
      }
    }
    return violations;
  }

  // Fallback for non-cva components with inline union variant/size props (e.g. Textarea, Select)
  for (const [axisName, figmaValues] of Object.entries(contract.axes)) {
    if (axisName !== "variant" && axisName !== "size") continue;
    const codeValues = extractInlineUnionPropValues(sourceContent, axisName);
    if (!codeValues) continue;
    for (const value of codeValues) {
      if (!figmaValues.includes(value)) {
        violations.push({
          file: sourceFile,
          line: 1,
          rule: "figma-variant-contract",
          message: `Uncontrolled ${componentName} ${axisName} "${value}" is not defined in Figma prototype (${contract.nodeId}). Add it in Figma first and run \`nr figma:pull\`.`,
        });
      }
    }
    for (const figmaVal of figmaValues) {
      if (!codeValues.includes(figmaVal)) {
        violations.push({
          file: sourceFile,
          line: 1,
          rule: "figma-variant-contract",
          message: `Figma prototype (${contract.nodeId}) defines ${componentName} ${axisName} "${figmaVal}" missing in code.`,
        });
      }
    }
  }

  return violations;
}

const COMPONENT_COLOR_TOKEN_KEY =
  /^ds-[a-z0-9-]+(?:-(?:bg|fg|border|track|bar|color))$/;

export function auditDesignSystemColors(
  filePath: string,
  content: string,
): PilotViolation[] {
  const violations: PilotViolation[] = [];
  const lines = content.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    if (THEME_COLOR_LITERAL_PATTERN.test(lines[index])) {
      violations.push({
        file: filePath,
        line: index + 1,
        rule: "no-ds-hardcoded-color",
        message:
          "Hardcoded color literals are forbidden in packages/design-system/src. Use preset semantic Tailwind tokens backed by Figma Variables.",
      });
    }
  }
  return violations;
}

export function auditComponentTokensPresetOnly(
  tokensSchema: FigmaTokensSchema,
  filePath = "packages/design-system/figma/tokens.json",
): PilotViolation[] {
  const violations: PilotViolation[] = [];

  for (const mode of ["light", "dark"] as const) {
    const entries = tokensSchema.semantic[mode];
    const presetColors = new Set(
      Object.keys(entries).filter(
        (key) => !key.startsWith("ds-") && key !== "radius",
      ),
    );

    for (const [key, value] of Object.entries(entries)) {
      if (!COMPONENT_COLOR_TOKEN_KEY.test(key)) continue;
      const varRef = value.trim().match(/^var\(--([a-z0-9-]+)\)$/);
      if (!varRef || !presetColors.has(varRef[1])) {
        violations.push({
          file: filePath,
          line: 1,
          rule: "figma-preset-color-only",
          message: `Component color token "${key}" (${mode}) = "${value}" must reference one of the preset semantic color variables (e.g. var(--primary)), never a raw color literal.`,
        });
      }
    }
  }

  return violations;
}

function collectSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];

  for (const entry of readdirSync(dir)) {
    const fullPath = resolve(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(?:ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) {
      results.push(fullPath);
    }
  }

  return results;
}

function discoverViewDirs(rootDir: string): string[] {
  if (!existsSync(rootDir)) return [];
  const results: string[] = [];

  for (const entry of readdirSync(rootDir)) {
    const fullPath = resolve(rootDir, entry);
    const stat = statSync(fullPath);
    if (!stat.isDirectory()) continue;
    if (entry === "_views") {
      results.push(fullPath);
    } else {
      results.push(...discoverViewDirs(fullPath));
    }
  }

  return results;
}

const currentFile = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(currentFile), "..");
const APP_ROOT_DIR = resolve(repoRoot, "src/app");

if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  const violations: PilotViolation[] = [];

  const tokenStatus = syncFigmaTokens({ checkOnly: true });
  if (tokenStatus.changed) {
    violations.push({
      file: "src/styles/themes/figma-pilot.generated.css",
      line: 1,
      rule: "figma-tokens-in-sync",
      message:
        "Generated Figma CSS is out of sync with packages/design-system/figma/tokens.json. Run `nr figma:sync-tokens`.",
    });
  }

  if (existsSync(DEFAULT_TOKENS_PATH)) {
    const tokensSchema = JSON.parse(
      readFileSync(DEFAULT_TOKENS_PATH, "utf8"),
    ) as FigmaTokensSchema;
    violations.push(...auditComponentTokensPresetOnly(tokensSchema));
  }

  const iconStatus = syncFigmaIcons({ checkOnly: true });
  if (iconStatus.changed) {
    violations.push({
      file: "packages/design-system/src/icons/icons.generated.tsx",
      line: 1,
      rule: "figma-icons-in-sync",
      message:
        "Generated Figma Icons module is out of sync with packages/design-system/figma/icons/*.svg. Run `nr figma:sync-icons`.",
    });
  }

  // Enforce 100% Figma color ownership: no hardcoded colors in globals.css or non-generated theme CSS
  const themeCssTargets = [resolve(repoRoot, "src/styles/globals.css")];
  const themesDir = resolve(repoRoot, "src/styles/themes");
  if (existsSync(themesDir)) {
    for (const entry of readdirSync(themesDir)) {
      if (entry.endsWith(".css") && !entry.endsWith(".generated.css")) {
        themeCssTargets.push(resolve(themesDir, entry));
      }
    }
  }
  for (const cssPath of themeCssTargets) {
    if (!existsSync(cssPath)) continue;
    violations.push(
      ...auditThemeCssSource(
        relative(repoRoot, cssPath),
        readFileSync(cssPath, "utf8"),
      ),
    );
  }

  // Enforce Figma-driven variant contract: code cannot invent uncontrolled variants outside Figma prototypes
  if (existsSync(DEFAULT_VARIANTS_PATH)) {
    const variantManifest = JSON.parse(
      readFileSync(DEFAULT_VARIANTS_PATH, "utf8"),
    ) as VariantContractsManifest;
    for (const [compName, contract] of Object.entries(
      variantManifest.components,
    )) {
      if (!contract.sourceFile) continue;
      const absSource = resolve(repoRoot, contract.sourceFile);
      if (!existsSync(absSource)) continue;
      violations.push(
        ...auditDesignSystemVariants(
          compName,
          contract.sourceFile,
          readFileSync(absSource, "utf8"),
          contract,
        ),
      );
    }
  }

  // Enforce zero hardcoded color literals inside packages/design-system/src
  const dsSrcDir = resolve(repoRoot, "packages/design-system/src");
  for (const filePath of collectSourceFiles(dsSrcDir)) {
    if (filePath.endsWith(".generated.tsx") || filePath.endsWith(".test.tsx")) {
      continue;
    }
    violations.push(
      ...auditDesignSystemColors(
        relative(repoRoot, filePath),
        readFileSync(filePath, "utf8"),
      ),
    );
  }

  const viewDirs = discoverViewDirs(APP_ROOT_DIR);
  let scannedCount = 0;
  for (const dir of viewDirs) {
    for (const filePath of collectSourceFiles(dir)) {
      scannedCount += 1;
      const source = readFileSync(filePath, "utf8");
      const relPath = relative(repoRoot, filePath);
      violations.push(...auditViewSource(relPath, source));
    }
  }

  if (violations.length > 0) {
    console.error(
      `[pilot:check] Found ${violations.length} violation(s) across ${scannedCount} view file(s) in ${viewDirs.length} _views/ directory(ies):`,
    );
    for (const item of violations) {
      console.error(
        `  - ${item.file}:${item.line} [${item.rule}] ${item.message}`,
      );
    }
    process.exit(1);
  }

  console.log(
    `[pilot:check] OK: ${scannedCount} view file(s) across ${viewDirs.length} _views/ directory(ies) passed UI/logic boundary, token, icon, and component checks.`,
  );
}
