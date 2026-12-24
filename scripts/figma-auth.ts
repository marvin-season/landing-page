import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const CURSOR_FILENAME = ".figma-token-cursor";

export function loadEnvLocal(repoRoot: string): void {
  const envPath = resolve(repoRoot, ".env.local");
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

export function getFigmaTokenPool(): string[] {
  const pool: string[] = [];
  const multi = process.env.FIGMA_TOKENS?.trim();
  if (multi) {
    for (const part of multi.split(",")) {
      const token = part.trim();
      if (token && !pool.includes(token)) {
        pool.push(token);
      }
    }
  }
  const single = process.env.FIGMA_TOKEN?.trim();
  if (single && !pool.includes(single)) {
    pool.push(single);
  }
  return pool;
}

function readNextCursor(repoRoot: string, poolLength: number): number {
  if (poolLength <= 1) return 0;
  const cursorPath = resolve(repoRoot, CURSOR_FILENAME);
  let current = 0;
  if (existsSync(cursorPath)) {
    const parsed = Number.parseInt(readFileSync(cursorPath, "utf8").trim(), 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      current = parsed % poolLength;
    }
  }
  try {
    writeFileSync(cursorPath, `${(current + 1) % poolLength}\n`, "utf8");
  } catch {
    // Non-fatal if read-only workspace
  }
  return current;
}

export async function fetchFigmaApiWithRotation(
  url: string,
  repoRoot: string,
  tokens = getFigmaTokenPool(),
): Promise<{ response: Response; tokenIndex: number }> {
  if (tokens.length === 0) {
    throw new Error(
      "Missing Figma token. Set FIGMA_TOKEN or comma-separated FIGMA_TOKENS in .env.local.",
    );
  }

  const startIndex = readNextCursor(repoRoot, tokens.length);
  let lastRes: Response | null = null;
  let lastIndex = startIndex;

  for (let offset = 0; offset < tokens.length; offset += 1) {
    const idx = (startIndex + offset) % tokens.length;
    const res = await fetch(url, {
      headers: { "X-Figma-Token": tokens[idx] },
    });
    lastRes = res;
    lastIndex = idx;

    if (res.status !== 429) {
      return { response: res, tokenIndex: idx };
    }
  }

  return { response: lastRes as Response, tokenIndex: lastIndex };
}
