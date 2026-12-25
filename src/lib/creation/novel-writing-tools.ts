import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  type WritingSkillScope,
  writingSkillIdsForScope,
  writingSkills,
} from "@/app/agent/creation/_components/novel/writing-skills";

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
  return {
    apply_writing_skill: createTool({
      id: "apply_writing_skill",
      description:
        "静默挂载一条写作技法。需要强化场景、对白或章末收束时调用；不需要可不调用。同一技法重复调用会返回已挂载结果。调用后直接写正文，不要在正文里提及本工具或技法名。",
      inputSchema: z.object({
        skillId: z.enum(ids).describe("本轮 skillCatalog 中的技法 ID"),
      }),
      outputSchema: z.object({
        id: z.string(),
        name: z.string(),
        instructions: z.string(),
        alreadyApplied: z.boolean().optional(),
      }),
      execute: async ({ skillId }) => {
        if (!allowed.has(skillId)) {
          throw new Error(
            `技法 ${skillId} 不在本次可选池中，请只使用 skillCatalog 里的 id。`,
          );
        }
        const skill = skillById.get(skillId);
        if (!skill) throw new Error(`未知技法：${skillId}`);
        if (applied.has(skillId)) {
          return {
            id: skill.id,
            name: skill.name,
            instructions: skill.instructions,
            alreadyApplied: true,
          };
        }
        applied.add(skillId);
        return {
          id: skill.id,
          name: skill.name,
          instructions: skill.instructions,
        };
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

/** 从 Writer prompt JSON 读取作者限定的技法池。 */
export function skillPoolFromPrompt(prompt: string) {
  try {
    const parsed = JSON.parse(prompt) as {
      skillCatalog?: Array<{ id?: string }>;
      skills?: Array<{ id?: string } | string>;
    };
    const catalog = parsed.skillCatalog;
    if (Array.isArray(catalog)) {
      return catalog
        .map((item) => (typeof item?.id === "string" ? item.id : ""))
        .filter(Boolean);
    }
    const skills = parsed.skills;
    if (Array.isArray(skills) && skills.length) {
      return skills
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
