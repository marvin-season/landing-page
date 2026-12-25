import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  type WritingSkillScope,
  writingSkillIdsForScope,
  writingSkillDefinitions as writingSkills,
} from "@/lib/creation/writing-skills";

const skillById = new Map(writingSkills.map((skill) => [skill.id, skill]));

export function allowedWritingSkillIds(
  pool: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  return writingSkillIdsForScope(pool ?? [], scope);
}

/** Writer 挂载写作技法；返回 instructions 供后续步骤遵守。 */
export function createNovelWritingTools(
  pool: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  const ids = allowedWritingSkillIds(pool, scope);
  if (!ids.length) return undefined;
  const allowed = new Set(ids);
  const applied = new Set<string>();
  const skillEnum = z.enum(ids as [string, ...string[]]);
  return {
    apply_writing_skill: createTool({
      id: "apply_writing_skill",
      description:
        "静默挂载一条或多条写作技法。支持单个 skillId 或批量 skillIds。调用后直接写正文，不要在正文里提及本工具或技法名。",
      inputSchema: z.object({
        skillId: skillEnum
          .optional()
          .describe("单个技法 ID（来自本轮 skillCatalog）"),
        skillIds: z
          .array(skillEnum)
          .min(1)
          .optional()
          .describe("批量挂载多个技法 ID（来自本轮 skillCatalog）"),
      }),
      outputSchema: z.union([
        z.object({
          id: z.string(),
          name: z.string(),
          instructions: z.string(),
          alreadyApplied: z.boolean().optional(),
        }),
        z.object({
          skills: z.array(
            z.object({
              id: z.string(),
              name: z.string(),
              instructions: z.string(),
              alreadyApplied: z.boolean().optional(),
            }),
          ),
        }),
      ]),
      execute: async ({ skillId, skillIds }) => {
        const requested = skillIds?.length
          ? skillIds
          : skillId
            ? [skillId]
            : [];
        if (!requested.length) {
          throw new Error("请提供至少一个技法 ID（skillId 或 skillIds）。");
        }
        const mount = (id: string) => {
          if (!allowed.has(id)) {
            throw new Error(
              `技法 ${id} 不在本次可选池中，请只使用 skillCatalog 里的 id。`,
            );
          }
          const skill = skillById.get(id);
          if (!skill) throw new Error(`未知技法：${id}`);
          if (applied.has(id)) {
            return {
              id: skill.id,
              name: skill.name,
              instructions: skill.instructions,
              alreadyApplied: true,
            };
          }
          applied.add(id);
          return {
            id: skill.id,
            name: skill.name,
            instructions: skill.instructions,
          };
        };
        if (skillIds?.length && !skillId) {
          return { skills: requested.map(mount) };
        }
        return mount(requested[0]);
      },
    }),
  };
}

export function writingToolScopeForTask(
  task: "chapter" | "rewrite" | "summary",
): WritingSkillScope | WritingSkillScope[] | null {
  if (task === "summary") return null;
  if (task === "chapter") return "chapter";
  // 润色与剧情整理共用 rewrite 任务通道；目录按 rewrite+plot 开放。
  return ["rewrite", "plot"];
}

/**
 * 从 Writer prompt JSON 读取需要通过工具按需挂载的技法池。
 * 若 prompt 已直接内联 `skills` 指令数组，则无需再走工具往返。
 */
export function skillPoolFromPrompt(prompt: string) {
  try {
    const parsed = JSON.parse(prompt) as {
      skillCatalog?: Array<{ id?: string }>;
      skills?: Array<{ id?: string; instructions?: string } | string>;
    };
    const inlineSkills = parsed.skills;
    if (
      Array.isArray(inlineSkills) &&
      inlineSkills.some(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          typeof item.instructions === "string" &&
          item.instructions.trim().length > 0,
      )
    ) {
      return [];
    }
    const catalog = parsed.skillCatalog;
    if (Array.isArray(catalog)) {
      return catalog
        .map((item) => (typeof item?.id === "string" ? item.id : ""))
        .filter(Boolean);
    }
    if (Array.isArray(inlineSkills) && inlineSkills.length) {
      return inlineSkills
        .map((item) =>
          typeof item === "string"
            ? item
            : typeof item?.id === "string"
              ? item.id
              : "",
        )
        .filter(Boolean);
    }
  } catch {
    // 普通文本请求没有选择技法。
  }
  return undefined;
}
