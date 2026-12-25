"use client";

import { Button, DsIcon } from "@landing-page/design-system";
import { Paperclip } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import Markdown from "@/components/markdown";
import { creationTemplatesPath, creationWorksPath } from "@/lib/creation-paths";

const excerptLines = [
  "渡船还系在码头。雾里传来敲击声，三下，停顿，又三下。",
  "「港务员说今晚没人出港。」守夜人举起灯。船长没接话。湿漉漉的甲板上，脚印是从船舱里走出来的。",
];

function TypedExcerpt() {
  const length = excerptLines.reduce((sum, line) => sum + line.length, 0);
  const [visible, setVisible] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(length);
      return;
    }

    let position = 0;
    const timer = window.setInterval(() => {
      position += 1;
      setVisible(position);
      if (position === length) window.clearInterval(timer);
    }, 52);
    return () => window.clearInterval(timer);
  }, [length]);

  let start = 0;
  return excerptLines.map((text) => {
    const count = Math.max(0, visible - start);
    start += text.length;
    return (
      <div key={text} className="not-first:mt-2">
        <div className="grid">
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1"
          >
            {text}
          </span>
          <Markdown
            className="col-start-1 row-start-1 text-base leading-8 text-foreground prose-p:m-0"
            hasNextChunk={count < text.length}
          >
            {text.slice(0, count)}
          </Markdown>
        </div>
      </div>
    );
  });
}

export function StoryBoard() {
  return (
    <div className="grid items-center gap-10 py-4 md:grid-cols-[0.85fr_1.15fr] md:gap-14 md:py-14">
      <section>
        <h1 className="font-(family-name:--board-script) text-5xl leading-tight font-semibold sm:text-6xl">
          长篇小说创作台
        </h1>
        <p className="mt-5 max-w-sm text-base leading-8 text-muted-foreground">
          逐章续写、润色与整理剧情。可以从空白作品起笔，借用预设模板开场，或导入已有书稿继续写作。
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <Button asChild size="lg">
            <Link href={creationWorksPath}>
              我的作品{" "}
              <DsIcon name="arrow-right" size="md" data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={creationTemplatesPath}>浏览模板</Link>
          </Button>
        </div>
      </section>
      <section aria-label="创作片段示例" className="relative">
        <article className="rounded-(--board-paper-radius) border border-(--board-line) bg-card px-5 pt-8 pb-7 shadow-(--board-paper-shadow) sm:px-8">
          <p className="mb-2 text-xs text-muted-foreground">第一章</p>
          <h2 className="font-(family-name:--board-script) text-3xl font-semibold">
            雾港的末班渡船
          </h2>
          <div className="mt-5 min-h-44 border-t border-dashed border-(--board-line) pt-4 font-book leading-8">
            <TypedExcerpt />
          </div>
        </article>
        <aside className="relative mx-3 -mt-2 ml-auto flex w-fit max-w-[90%] rotate-1 items-start gap-2 rounded-sm bg-(--board-note) px-4 py-3 text-sm shadow-sm">
          <Paperclip className="size-4 shrink-0" />
          续写与润色的草稿，由你确认后入稿。
        </aside>
      </section>
      <p className="border-l-2 border-(--board-line) pl-3 text-xs leading-6 text-muted-foreground md:col-span-2">
        小说正文保存在当前浏览器，可从作品中导出 TXT 备份。
      </p>
    </div>
  );
}
