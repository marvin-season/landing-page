import { z } from "zod";
import { type CreationConfig, CreationError, configSchema } from "./model";
import type { Complete } from "./provider";

export const storyBibleSyncInputSchema = z.object({
  chapters: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        text: z.string().trim().min(1).max(40000),
      }),
    )
    .min(1)
    .max(20),
  checkpointSummary: z.string().max(20000).optional(),
});

export type StoryBibleSyncInput = z.infer<typeof storyBibleSyncInputSchema>;

const worldUpdateFieldSchema = z.enum(["scene", "facts", "storyGoal"]);
const characterUpdateFieldSchema = z.enum([
  "identity",
  "goal",
  "publicInfo",
  "privateInfo",
]);

const rawSuggestionSchema = z.object({
  summary: z.string().trim().max(400).default(""),
  worldUpdates: z
    .array(
      z.object({
        field: worldUpdateFieldSchema,
        value: z.string().trim().min(1).max(4000),
        reason: z.string().trim().max(300).default(""),
      }),
    )
    .max(6)
    .default([]),
  characterUpdates: z
    .array(
      z.object({
        characterId: z.string().trim().min(1).max(100),
        field: characterUpdateFieldSchema,
        value: z.string().trim().min(1).max(1200),
        reason: z.string().trim().max(300).default(""),
      }),
    )
    .max(20)
    .default([]),
});

export type StoryBibleWorldUpdate = {
  id: string;
  field: z.infer<typeof worldUpdateFieldSchema>;
  label: string;
  before: string;
  after: string;
  reason: string;
};

export type StoryBibleCharacterUpdate = {
  id: string;
  characterId: string;
  characterName: string;
  field: z.infer<typeof characterUpdateFieldSchema>;
  label: string;
  before: string;
  after: string;
  reason: string;
};

export type StoryBibleSuggestion = {
  summary: string;
  worldUpdates: StoryBibleWorldUpdate[];
  characterUpdates: StoryBibleCharacterUpdate[];
};

const worldFieldLabels: Record<
  z.infer<typeof worldUpdateFieldSchema>,
  string
> = {
  scene: "当前场景",
  facts: "已知事实与伏笔",
  storyGoal: "后续故事目标",
};

const characterFieldLabels: Record<
  z.infer<typeof characterUpdateFieldSchema>,
  string
> = {
  identity: "身份状态",
  goal: "当下目标",
  publicInfo: "公开信息",
  privateInfo: "私有秘密 / 内心变化",
};

const fieldMaxLength: Record<
  | z.infer<typeof worldUpdateFieldSchema>
  | z.infer<typeof characterUpdateFieldSchema>,
  number
> = {
  scene: 2000,
  facts: 4000,
  storyGoal: 4000,
  identity: 200,
  goal: 400,
  publicInfo: 1200,
  privateInfo: 1200,
};

function stripJsonFence(text: string) {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

export function parseStoryBibleSuggestion(
  rawText: string,
  config: CreationConfig,
): StoryBibleSuggestion {
  let json: unknown;
  try {
    json = JSON.parse(stripJsonFence(rawText));
  } catch {
    throw new CreationError(
      "invalid_story_bible",
      "模型未返回有效的设定同步 JSON，请重试。",
      502,
    );
  }
  const parsed = rawSuggestionSchema.safeParse(json);
  if (!parsed.success) {
    throw new CreationError(
      "invalid_story_bible",
      "设定同步建议格式无效，请重试。",
      502,
    );
  }
  const seenWorld = new Set<string>();
  const worldUpdates: StoryBibleWorldUpdate[] = [];
  for (const item of parsed.data.worldUpdates) {
    if (seenWorld.has(item.field)) continue;
    const before = config[item.field];
    const after = item.value.slice(0, fieldMaxLength[item.field]).trim();
    if (!after || after === before.trim()) continue;
    seenWorld.add(item.field);
    worldUpdates.push({
      id: `world:${item.field}`,
      field: item.field,
      label: worldFieldLabels[item.field],
      before,
      after,
      reason: item.reason,
    });
  }
  const characterById = new Map(
    config.characters.map((character) => [character.id, character]),
  );
  const seenChar = new Set<string>();
  const characterUpdates: StoryBibleCharacterUpdate[] = [];
  for (const item of parsed.data.characterUpdates) {
    const character = characterById.get(item.characterId);
    if (!character) continue;
    const dedupeKey = `${character.id}:${item.field}`;
    if (seenChar.has(dedupeKey)) continue;
    const before = character[item.field];
    const after = item.value.slice(0, fieldMaxLength[item.field]).trim();
    if (!after || after === before.trim()) continue;
    seenChar.add(dedupeKey);
    characterUpdates.push({
      id: `char:${dedupeKey}`,
      characterId: character.id,
      characterName: character.name,
      field: item.field,
      label: characterFieldLabels[item.field],
      before,
      after,
      reason: item.reason,
    });
  }
  return {
    summary: parsed.data.summary,
    worldUpdates,
    characterUpdates,
  };
}

export function applyStoryBibleUpdates(
  config: CreationConfig,
  suggestion: StoryBibleSuggestion,
  selectedIds: ReadonlySet<string>,
): CreationConfig {
  const next: CreationConfig = {
    ...config,
    characters: config.characters.map((character) => ({ ...character })),
  };
  for (const item of suggestion.worldUpdates) {
    if (selectedIds.has(item.id)) {
      next[item.field] = item.after;
    }
  }
  for (const item of suggestion.characterUpdates) {
    if (!selectedIds.has(item.id)) continue;
    const target = next.characters.find((c) => c.id === item.characterId);
    if (target) target[item.field] = item.after;
  }
  return configSchema.parse(next);
}

export async function suggestStoryBibleUpdates(
  config: CreationConfig,
  input: StoryBibleSyncInput,
  complete: Complete,
  signal: AbortSignal,
): Promise<StoryBibleSuggestion> {
  const payload = storyBibleSyncInputSchema.parse(input);
  const model =
    config.characters.find((character) => character.enabled)?.model ||
    config.characters[0].model;
  const totalChars = payload.chapters.reduce(
    (sum, c) => sum + c.text.length,
    0,
  );
  if (totalChars > 80_000) {
    throw new CreationError(
      "too_large",
      "选中的章节正文超过 80,000 字，请减少章节数量后再同步设定。",
      413,
    );
  }
  const result = await complete({
    purpose: "setting-extractor",
    model,
    signal,
    maxCharacters: 8_000,
    timeoutMs: 120_000,
    idleTimeoutMs: 90_000,
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          task: "sync-story-bible",
          instructions:
            '根据最新已写章节与现有世界设定，提炼出确已在正文中发生的状态更新，仅输出一个 JSON 对象，不要代码围栏或额外说明。格式：{"summary":"一句话总结进展","worldUpdates":[{"field":"scene|facts|storyGoal","value":"更新后的完整该字段文本","reason":"变更原因"}],"characterUpdates":[{"characterId":"现有角色id","field":"identity|goal|publicInfo|privateInfo","value":"更新后的完整该字段文本","reason":"变更原因"}]}。仅列出确实发生实质变化的字段，保留未过时的原有设定，不要编造正文未发生的情节；若无实质变更，两个数组可为空。',
          currentConfig: {
            title: config.title,
            background: config.background,
            scene: config.scene,
            rules: config.rules,
            facts: config.facts,
            storyGoal: config.storyGoal,
            characters: config.characters.map(
              ({
                id,
                name,
                identity,
                personality,
                goal,
                publicInfo,
                privateInfo,
              }) => ({
                id,
                name,
                identity,
                personality,
                goal,
                publicInfo,
                privateInfo,
              }),
            ),
          },
          checkpointSummary: payload.checkpointSummary || undefined,
          recentChapters: payload.chapters,
        }),
      },
    ],
  });
  return parseStoryBibleSuggestion(result.text, config);
}
