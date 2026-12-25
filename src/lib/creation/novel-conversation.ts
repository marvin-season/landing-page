import { z } from "zod";

const confirmedChapter = z.object({
  title: z.string(),
  text: z.string(),
  brief: z.string().optional(),
});

export const rewriteTurnSchema = z.object({
  requirements: z.string().optional(),
  text: z.string().trim().min(1),
});
export type RewriteTurn = z.infer<typeof rewriteTurnSchema>;

const conversationPrompt = z.looseObject({
  world: z.unknown().optional(),
  novel: z.unknown().optional(),
  sourceTitle: z.unknown().optional(),
  skills: z.unknown().optional(),
  skillCatalog: z.unknown().optional(),
  importedBackground: z.unknown().optional(),
  archivedChapters: z
    .object({ throughChapter: z.number(), summary: z.string() })
    .optional(),
  completedChapters: z.array(confirmedChapter).optional(),
  targetChapter: z.unknown().optional(),
  previousRewrite: rewriteTurnSchema.optional(),
  task: z.unknown().optional(),
});

const staticPrefixKeys = [
  "world",
  "novel",
  "sourceTitle",
  "skills",
  "skillCatalog",
  "importedBackground",
  "archivedChapters",
] as const;

export function novelConversationMessages(
  prompt: string,
  task: "chapter" | "rewrite" | "summary",
) {
  const messages: Array<{
    role: "user" | "assistant";
    content: string;
  }> = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(prompt);
  } catch {
    return [{ role: "user" as const, content: prompt }];
  }
  const result = conversationPrompt.safeParse(parsed);
  if (result.success) {
    const { previousRewrite, ...current } = result.data;
    const turns: Array<{ role: "user" | "assistant"; content: string }> = [];
    if (task === "chapter" && current.completedChapters) {
      const chapters = current.completedChapters;
      let start = chapters.length;
      // Keep an ordered tail of actual author requests and approved chapters.
      while (
        start > Math.max(0, chapters.length - 3) &&
        chapters[start - 1].brief?.trim()
      )
        start--;
      for (const { title, text, brief } of chapters.slice(start)) {
        turns.push(
          {
            role: "user",
            content: JSON.stringify({ chapter: title, requirements: brief }),
          },
          { role: "assistant", content: text },
        );
      }
      if (turns.length) {
        const earlier = chapters
          .slice(0, start)
          .map(({ title, text }) => ({ title, text }));
        if (earlier.length) current.completedChapters = earlier;
        else delete current.completedChapters;
      }
    }
    if (task === "rewrite" && previousRewrite) {
      turns.push(
        {
          role: "user",
          content: JSON.stringify({
            task: "润色同一目标",
            requirements: previousRewrite.requirements,
          }),
        },
        { role: "assistant", content: previousRewrite.text },
      );
    }
    if (task === "summary" && current.archivedChapters?.summary.trim()) {
      const { throughChapter, summary } = current.archivedChapters;
      turns.push(
        {
          role: "user",
          content: JSON.stringify({ task: "归档此前剧情", throughChapter }),
        },
        { role: "assistant", content: summary },
      );
      delete current.archivedChapters;
    }

    if (turns.length) {
      // 将稳定设定与更早的前文放在对话前缀，保证时间正序并提升 Prefix Caching 命中率。
      const prefix: Record<string, unknown> = {};
      for (const key of staticPrefixKeys) {
        if (current[key] !== undefined) {
          prefix[key] = current[key];
          delete current[key];
        }
      }
      if (task === "chapter" && current.completedChapters?.length) {
        prefix.completedChapters = current.completedChapters;
        delete current.completedChapters;
      }
      if (task === "rewrite" && current.targetChapter !== undefined) {
        prefix.targetChapter = current.targetChapter;
        delete current.targetChapter;
      }
      if (Object.keys(prefix).length) {
        messages.push(
          { role: "user", content: JSON.stringify(prefix) },
          { role: "assistant", content: "已了解设定与前文上下文，请继续。" },
        );
      }
      messages.push(...turns);
      prompt = JSON.stringify(current);
    }
  }
  messages.push({ role: "user", content: prompt });
  return messages;
}
