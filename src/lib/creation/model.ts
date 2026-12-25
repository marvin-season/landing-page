import { z } from "zod";
import { creationAvatars } from "./creation-avatar";

const text = (max: number) => z.string().trim().max(max);
export const idSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[\w-]+$/);
export const creationKindSchema = z.literal("novel");
export type CreationKind = z.infer<typeof creationKindSchema>;
export const maxPriorContextLength = 8000;
/** 角色默认展示用模型 ID；实际生成由 world agents 固定为 deepseek/deepseek-chat。 */
export const defaultCreationCharacterModel = "deepseek/deepseek-chat";
export const characterSchema = z.object({
  id: idSchema,
  name: text(30).min(1, "请填写角色名称"),
  identity: text(300).min(1, "请填写角色身份"),
  personality: text(600).min(1, "请填写角色性格"),
  goal: text(600).min(1, "请填写角色目标"),
  publicInfo: text(1200),
  privateInfo: text(1200),
  style: text(300),
  model: text(160).min(1),
  enabled: z.boolean(),
  avatar: z.enum(creationAvatars).optional(),
});
export const configSchema = z
  .object({
    title: text(60).min(1, "请填写作品名称"),
    background: text(8000).min(1, "请填写世界背景"),
    priorContext: text(maxPriorContextLength).optional(),
    scene: text(2000).min(1, "请填写初始场景"),
    rules: text(4000),
    facts: text(4000),
    storyGoal: text(4000).default(""),
    characters: z.array(characterSchema).min(2).max(7),
  })
  .superRefine((value, ctx) => {
    const names = value.characters.map((c) => c.name);
    if (new Set(names).size !== names.length)
      ctx.addIssue({
        code: "custom",
        message: "同一作品中的角色名称不能重复",
        path: ["characters"],
      });
    const ids = value.characters.map((c) => c.id);
    if (
      new Set(ids).size !== ids.length ||
      ids.includes("user") ||
      ids.includes("system") ||
      ids.includes("narrator")
    )
      ctx.addIssue({
        code: "custom",
        message: "角色标识重复或无效",
        path: ["characters"],
      });
  });
export type Character = z.infer<typeof characterSchema>;
export type CreationConfig = z.infer<typeof configSchema>;

export function resolveCreationModel(config: CreationConfig): string {
  return (
    config.characters.find((character) => character.enabled)?.model ||
    config.characters[0]?.model ||
    defaultCreationCharacterModel
  );
}
export type CreationRoom = {
  id: string;
  ownerId: string;
  kind: CreationKind;
  status: "draft" | "active" | "ended";
  config: CreationConfig;
  /** 从预设模板派生时记录来源模板 id */
  sourceTemplateId?: string;
  version: number;
  snapshots: Array<{ version: number; config: CreationConfig }>;
  createdAt: string;
  updatedAt: string;
};
export type RoomListItem = Pick<
  CreationRoom,
  "id" | "kind" | "status" | "updatedAt"
> & {
  title: string;
  characters: string[];
};
export const presetInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("world"),
    name: text(60).min(1),
    content: configSchema,
  }),
  z.object({
    kind: z.literal("character"),
    name: text(60).min(1),
    content: characterSchema,
  }),
]);
export type CreationPreset = z.infer<typeof presetInputSchema> & { id: string };
export class CreationError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
