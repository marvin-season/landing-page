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
  archivedChapters: z
    .object({ throughChapter: z.number(), summary: z.string() })
    .optional(),
  completedChapters: z.array(confirmedChapter).optional(),
  previousRewrite: rewriteTurnSchema.optional(),
  task: z.unknown().optional(),
});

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
        messages.push(
          {
            role: "user",
            content: JSON.stringify({ chapter: title, requirements: brief }),
          },
          { role: "assistant", content: text },
        );
      }
      if (messages.length)
        current.completedChapters = chapters
          .slice(0, start)
          .map(({ title, text }) => ({ title, text }));
    }
    if (task === "rewrite" && previousRewrite) {
      messages.push(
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
      messages.push(
        {
          role: "user",
          content: JSON.stringify({ task: "归档此前剧情", throughChapter }),
        },
        { role: "assistant", content: summary },
      );
      delete current.archivedChapters;
    }
    if (messages.length) prompt = JSON.stringify(current);
  }
  messages.push({ role: "user", content: prompt });
  return messages;
}
