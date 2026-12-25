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
} from "lucide-react";
import {
  normalizeSkillIds,
  resolveWritingSkillCatalog,
  resolveWritingSkills,
  selectedWritingSkillIds,
  type WritingSkillCatalogItem,
  type WritingSkillDefinition,
  type WritingSkillPayload,
  type WritingSkillScope,
  writingSkillCatalogField,
  writingSkillDefinitions,
  writingSkillIdsForScope,
  writingSkillsField,
} from "@/lib/creation/writing-skills";

export {
  normalizeSkillIds,
  resolveWritingSkillCatalog,
  resolveWritingSkills,
  selectedWritingSkillIds,
  type WritingSkillCatalogItem,
  type WritingSkillPayload,
  type WritingSkillScope,
  writingSkillCatalogField,
  writingSkillIdsForScope,
  writingSkillsField,
};

export type WritingSkill = WritingSkillDefinition & {
  icon: LucideIcon;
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
