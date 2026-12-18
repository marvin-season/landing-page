"use client";

import { UnifiedMarkdown } from "@/components/ui/unified-markdown";

export default function DocumentMarkdown({
  content,
  hasNextChunk = false,
}: {
  content: string;
  hasNextChunk?: boolean;
}) {
  return (
    <UnifiedMarkdown
      content={content}
      hasNextChunk={hasNextChunk}
      className="prose-sm break-words prose-headings:scroll-mt-6 prose-pre:overflow-x-auto prose-table:block prose-table:overflow-x-auto [&_img]:max-w-full"
    />
  );
}
