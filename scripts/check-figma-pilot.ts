import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { syncFigmaIcons } from "./sync-figma-icons";
import { syncFigmaTokens } from "./sync-figma-tokens";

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
