import { z } from "zod";
import {
  characterSchema,
  configSchema,
  defaultWorldCharacterModel,
  idSchema,
  WorldError,
  worldKindSchema,
} from "./model";
import type { Complete } from "./provider";
import { worldAvatarFromSeed } from "./world-avatar";
import {
  type WorldGradient,
  worldGradientFromSeed,
  worldGradients,
} from "./world-gradient";
import {
  allocateTemplateId,
  maxTemplateNovelFileBytes,
  templateNovelByteLength,
  type WorldTemplate,
  type WorldTemplateFile,
} from "./world-template-model";
import { listWorldTemplateIds } from "./world-templates";

const extractCharacterSchema = characterSchema
  .omit({ avatar: true, model: true, enabled: true })
  .extend({
    avatar: z.string().trim().optional(),
    model: z.string().trim().optional(),
    enabled: z.boolean().optional(),
  });

const extractPayloadSchema = z.object({
  id: z.string().trim().optional(),
  description: z.string().trim().min(1).max(800),
  details: z.string().trim().min(1).max(120),
  gradient: z.enum(worldGradients).optional(),
  kind: worldKindSchema.optional(),
  title: z.string().trim().min(1).max(60),
  background: z.string().trim().min(1).max(8000),
  scene: z.string().trim().min(1).max(2000),
  rules: z.string().trim().max(4000).default(""),
  facts: z.string().trim().max(4000).default(""),
  storyGoal: z.string().trim().max(4000).default(""),
  maxTurns: z.number().int().min(1).max(10).default(3),
  characters: z.array(extractCharacterSchema).min(2).max(7),
});

export const extractTemplateInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1)
    .superRefine((value, ctx) => {
      if (templateNovelByteLength(value) > maxTemplateNovelFileBytes) {
        ctx.addIssue({
          code: "custom",
          message: "小说文件不能超过 2MB",
        });
      }
    }),
  kind: worldKindSchema.default("novel"),
  model: z.string().trim().min(1).max(160).default(defaultWorldCharacterModel),
  fileName: z.string().trim().max(200).optional(),
});

export type ExtractTemplateInput = z.infer<typeof extractTemplateInputSchema>;

export const saveTemplateInputSchema = z.object({
  id: idSchema.optional(),
  description: z.string().trim().min(1).max(800),
  details: z.string().trim().min(1).max(120),
  gradient: z.enum(worldGradients),
  kind: worldKindSchema,
  config: configSchema,
  sourceRoomId: idSchema.optional(),
});

export type SaveTemplateInput = z.infer<typeof saveTemplateInputSchema>;

function stripJsonFence(text: string) {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

const extractedTextFields = [
  "description",
  "details",
  "title",
  "background",
  "scene",
  "rules",
  "facts",
  "storyGoal",
] as const;

const extractedCharacterTextFields = [
  "name",
  "identity",
  "personality",
  "goal",
  "publicInfo",
  "privateInfo",
  "style",
] as const;

function joinExtractedText(value: unknown) {
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return value
      .map((item) => item.trim())
      .filter(Boolean)
      .join("\n");
  }
  return value;
}

function normalizeExtractedPayload(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const payload = { ...(raw as Record<string, unknown>) };
  for (const field of extractedTextFields) {
    payload[field] = joinExtractedText(payload[field]);
  }
  if (Array.isArray(payload.characters)) {
    payload.characters = payload.characters.map((character) => {
      if (
        !character ||
        typeof character !== "object" ||
        Array.isArray(character)
      )
        return character;
      const next = { ...(character as Record<string, unknown>) };
      for (const field of extractedCharacterTextFields) {
        next[field] = joinExtractedText(next[field]);
      }
      return next;
    });
  }
  return payload;
}

function uniqueCharacterIds(
  characters: z.infer<typeof extractCharacterSchema>[],
) {
  const used = new Set<string>();
  return characters.map((character, index) => {
    const base = idSchema.safeParse(character.id).success
      ? character.id
      : `character-${index + 1}`;
    let id = base;
    let suffix = 2;
    while (
      used.has(id) ||
      id === "user" ||
      id === "system" ||
      id === "narrator"
    ) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }
    used.add(id);
    return { ...character, id };
  });
}

export function parseExtractedWorldTemplate(
  text: string,
  options: {
    kind: z.infer<typeof worldKindSchema>;
    model: string;
    reservedIds?: Iterable<string>;
  },
): WorldTemplate {
  let raw: unknown;
  try {
    raw = JSON.parse(stripJsonFence(text));
  } catch {
    throw new WorldError("invalid_template", "模型未返回有效的模板 JSON", 502);
  }
  const parsed = extractPayloadSchema.safeParse(normalizeExtractedPayload(raw));
  if (!parsed.success) {
    throw new WorldError(
      "invalid_template",
      `模板字段无效：${parsed.error.issues.map((issue) => issue.message).join("；")}`,
      502,
    );
  }
  const characters = uniqueCharacterIds(parsed.data.characters).map(
    (character) => ({
      ...character,
      model: options.model,
      enabled: true,
      avatar: worldAvatarFromSeed(`${character.id}:${character.name}`),
    }),
  );
  const config = configSchema.parse({
    title: parsed.data.title,
    background: parsed.data.background,
    scene: parsed.data.scene,
    rules: parsed.data.rules,
    facts: parsed.data.facts,
    storyGoal: parsed.data.storyGoal,
    maxTurns: parsed.data.maxTurns,
    characters,
  });
  const id = allocateTemplateId(
    parsed.data.id || parsed.data.title,
    options.reservedIds,
  );
  const gradient: WorldGradient =
    parsed.data.gradient ?? worldGradientFromSeed(id);
  return {
    id,
    kind: options.kind,
    description: parsed.data.description,
    details: parsed.data.details,
    gradient,
    config,
  };
}

export function templateToFile(template: WorldTemplate): WorldTemplateFile {
  return {
    description: template.description,
    details: template.details,
    gradient: template.gradient,
    kind: template.kind,
    ...(template.sourceRoomId ? { sourceRoomId: template.sourceRoomId } : {}),
    ...template.config,
  };
}

export async function extractWorldTemplateFromNovel(
  input: ExtractTemplateInput,
  complete: Complete,
  signal: AbortSignal,
): Promise<WorldTemplate> {
  const payload = extractTemplateInputSchema.parse({
    ...input,
    text: assertNovelTextForTemplate(input.text),
  });
  const result = await complete({
    purpose: "setting-extractor",
    model: payload.model,
    signal,
    maxCharacters: 12_000,
    timeoutMs: 180_000,
    idleTimeoutMs: 120_000,
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          task: "extract-world-template",
          kind: payload.kind,
          fileName: payload.fileName ?? "",
          novel: payload.text,
        }),
      },
    ],
  });
  return parseExtractedWorldTemplate(result.text, {
    kind: payload.kind,
    model: payload.model,
    reservedIds: listWorldTemplateIds(),
  });
}

export function assertNovelTextForTemplate(text: string) {
  const normalized = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!normalized) throw new WorldError("invalid_body", "小说文件为空");
  if (normalized.includes("\0"))
    throw new WorldError("invalid_body", "小说文件不是有效的纯文本");
  if (/(?:^|\n)<!-- novel-background\b/.test(normalized))
    throw new WorldError(
      "invalid_body",
      "这是背景总结，请选择包含小说正文的文件",
    );
  if (templateNovelByteLength(normalized) > maxTemplateNovelFileBytes)
    throw new WorldError("too_large", "小说文件不能超过 2MB", 413);
  return normalized;
}
