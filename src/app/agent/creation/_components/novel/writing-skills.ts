import {
  Aperture,
  BookMarked,
  Brain,
  Eraser,
  Feather,
  Flame,
  Focus,
  Languages,
  type LucideIcon,
  MessageSquareText,
  Sparkles,
  Timer,
  Wand2,
} from "lucide-react";
import {
  writingSkillCatalogField as builtinAndExtraCatalogField,
  writingSkillIdsForScope as builtinAndExtraIdsForScope,
  writingSkillsField as builtinAndExtraSkillsField,
  normalizeSkillIds as normalizeBuiltinAndExtraIds,
  resolveWritingSkillCatalog as resolveBuiltinAndExtraCatalog,
  resolveWritingSkills as resolveBuiltinAndExtraSkills,
  selectedWritingSkillIds as selectedBuiltinAndExtraIds,
  type WritingSkillCatalogItem,
  type WritingSkillDefinition,
  type WritingSkillPayload,
  type WritingSkillScope,
  writingSkillDefinitions,
} from "@/lib/creation/writing-skills";
import { readCustomWritingSkills } from "./custom-writing-skills";

export type { WritingSkillCatalogItem, WritingSkillPayload, WritingSkillScope };

export type WritingSkill = WritingSkillDefinition & {
  icon: LucideIcon;
  custom?: boolean;
};

const iconBySkillId: Record<string, LucideIcon> = {
  "immersive-continuity": Focus,
  "scene-driven": Aperture,
  "dialogue-first": MessageSquareText,
  "chapter-hook": Sparkles,
  "prose-imagery": Feather,
  "bilingual-preserve": Languages,
  "psychological-depth": Brain,
  "narrative-pacing": Timer,
  "desire-tension": Flame,
  "vulgar-contrast": Sparkles,
  "r-plus": BookMarked,
  "de-ai": Eraser,
};

export const writingSkills: WritingSkill[] = writingSkillDefinitions.map(
  (skill) => ({
    ...skill,
    icon: iconBySkillId[skill.id] ?? Sparkles,
  }),
);

export function getAllWritingSkills(
  customSkills: readonly WritingSkillDefinition[] = readCustomWritingSkills(),
): WritingSkill[] {
  if (!customSkills.length) return writingSkills;
  return [
    ...writingSkills,
    ...customSkills.map((skill) => ({
      ...skill,
      icon: Wand2,
      custom: true,
    })),
  ];
}

export function normalizeSkillIds(ids: string[] | undefined) {
  return normalizeBuiltinAndExtraIds(ids, readCustomWritingSkills());
}

export function selectedWritingSkillIds(ids: string[] | undefined) {
  return selectedBuiltinAndExtraIds(ids, readCustomWritingSkills());
}

export function writingSkillIdsForScope(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  return builtinAndExtraIdsForScope(ids, scope, readCustomWritingSkills());
}

export function resolveWritingSkills(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
): WritingSkillPayload[] {
  return resolveBuiltinAndExtraSkills(ids, scope, readCustomWritingSkills());
}

export function resolveWritingSkillCatalog(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
): WritingSkillCatalogItem[] {
  return resolveBuiltinAndExtraCatalog(ids, scope, readCustomWritingSkills());
}

export function writingSkillsField(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  return builtinAndExtraSkillsField(ids, scope, readCustomWritingSkills());
}

export function writingSkillCatalogField(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  return builtinAndExtraCatalogField(ids, scope, readCustomWritingSkills());
}
