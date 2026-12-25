"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import type {
  WritingSkillDefinition,
  WritingSkillScope,
} from "@/lib/creation/writing-skills";

export const maxCustomWritingSkills = 30;
const storageKey = "novel-custom-skills:v1";
const changeEvent = "novel-custom-skills-change";

const scopeSchema = z.enum(["chapter", "rewrite", "plot"]);

const customSkillSchema = z.object({
  id: z.string().regex(/^custom-[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(24),
  description: z.string().trim().max(80).default(""),
  appliesTo: z.array(scopeSchema).min(1),
  instructions: z.string().trim().min(1).max(2000),
});

const customSkillListSchema = z
  .array(customSkillSchema)
  .max(maxCustomWritingSkills);

export type CustomWritingSkillInput = {
  id?: string;
  name: string;
  description: string;
  appliesTo: WritingSkillScope[];
  instructions: string;
};

export function parseCustomWritingSkills(
  raw: string | null,
): WritingSkillDefinition[] {
  if (!raw) return [];
  try {
    const parsed = customSkillListSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function readCustomWritingSkills(
  storage?: Pick<Storage, "getItem">,
): WritingSkillDefinition[] {
  const store =
    storage ??
    (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return [];
  try {
    return parseCustomWritingSkills(store.getItem(storageKey));
  } catch {
    return [];
  }
}

function writeCustomWritingSkills(
  list: WritingSkillDefinition[],
  storage?: Pick<Storage, "setItem">,
) {
  const store =
    storage ??
    (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return;
  store.setItem(storageKey, JSON.stringify(list));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(changeEvent));
  }
}

function createCustomSkillId(name: string, existing: Set<string>) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  const prefix = slug ? `custom-${slug}` : "custom-skill";
  let id = `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  while (existing.has(id)) {
    id = `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return id;
}

export function saveCustomWritingSkill(
  input: CustomWritingSkillInput,
  storage?: Pick<Storage, "getItem" | "setItem">,
): WritingSkillDefinition[] {
  const current = readCustomWritingSkills(storage);
  const existingIds = new Set(current.map((item) => item.id));
  const id =
    input.id && existingIds.has(input.id)
      ? input.id
      : createCustomSkillId(input.name, existingIds);
  const validated = customSkillSchema.parse({
    id,
    name: input.name,
    description: input.description || input.instructions.slice(0, 48),
    appliesTo: input.appliesTo,
    instructions: input.instructions,
  });
  const exists = current.some((item) => item.id === validated.id);
  if (!exists && current.length >= maxCustomWritingSkills) {
    throw new Error(`最多可创建 ${maxCustomWritingSkills} 条自定义技法。`);
  }
  const next = exists
    ? current.map((item) => (item.id === validated.id ? validated : item))
    : [...current, validated];
  writeCustomWritingSkills(next, storage);
  return next;
}

export function deleteCustomWritingSkill(
  id: string,
  storage?: Pick<Storage, "getItem" | "setItem">,
): WritingSkillDefinition[] {
  const next = readCustomWritingSkills(storage).filter(
    (item) => item.id !== id,
  );
  writeCustomWritingSkills(next, storage);
  return next;
}

export function useCustomWritingSkills() {
  const [skills, setSkills] = useState<WritingSkillDefinition[]>([]);
  useEffect(() => {
    const refresh = () => setSkills(readCustomWritingSkills());
    refresh();
    window.addEventListener(changeEvent, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(changeEvent, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return skills;
}
