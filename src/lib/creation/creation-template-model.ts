import type { CreationGradient } from "./creation-gradient";
import {
  type CreationConfig,
  CreationError,
  type CreationKind,
  idSchema,
} from "./model";

export const maxTemplateNovelFileBytes = 2 * 1024 * 1024;

export function templateNovelByteLength(text: string) {
  return new TextEncoder().encode(text).length;
}

export type CreationTemplate = {
  id: string;
  description: string;
  details: string;
  gradient: CreationGradient;
  kind: CreationKind;
  config: CreationConfig;
  /** 从小说生成时关联的「我的作品」房间 */
  sourceRoomId?: string;
};

export type CreationTemplateFile = {
  description: string;
  details: string;
  gradient: CreationGradient;
  kind: CreationKind;
  sourceRoomId?: string;
} & CreationConfig;

export function slugifyTemplateId(source: string) {
  const ascii = source
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (ascii && idSchema.safeParse(ascii).success) return ascii;
  let hash = 0;
  for (const char of source)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return `novel-${hash.toString(36)}`;
}

export function allocateTemplateId(
  source: string,
  reserved: Iterable<string> = [],
) {
  const used = new Set(reserved);
  const base = slugifyTemplateId(source) || "novel-template";
  if (!used.has(base)) return base;
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base}-${index}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new CreationError("conflict", "无法分配唯一的模板 id", 409);
}
