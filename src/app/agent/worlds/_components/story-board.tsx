"use client";

import { Button } from "@landing-page/design-system";
import { ArrowRight, BookOpen, Clapperboard, Paperclip } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { worldsTemplatesPath, worldsWorksPath } from "@/lib/worlds-paths";
import { WorldChoice } from "./world-choice";

const modes = [
  { id: "novel", label: "小说", icon: BookOpen },
  { id: "script", label: "剧本", icon: Clapperboard },
] as const;

export function StoryBoard() {
  const [mode, setMode] = useState<"novel" | "script">("novel");
  return (
    <div className="grid items-center gap-10 py-4 md:grid-cols-[0.85fr_1.15fr] md:gap-14 md:py-14">
      <section>
        <h1 className="font-(family-name:--board-script) text-5xl leading-tight font-semibold sm:text-6xl">
          故事创作台
        </h1>
        <p className="mt-5 max-w-sm text-base leading-8 text-muted-foreground">
          逐章写一本小说，或让角色在同一场戏里相遇。可以从空白作品起笔，也可以借一个已有世界开场。
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <Button asChild size="lg">
            <Link href={worldsWorksPath}>
              我的作品 <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={worldsTemplatesPath}>浏览模板</Link>
          </Button>
        </div>
      </section>
      <section aria-label="创作模式示例" className="relative">
        <div className="relative z-1 mx-auto -mb-3 flex w-fit gap-1 rounded-xl border border-(--board-line) bg-background p-1 shadow-sm">
          {modes.map(({ id, label, icon: Icon }) => (
            <WorldChoice
              key={id}
              selected={mode === id}
              onSelect={() => setMode(id)}
            >
              <Icon />
              {label}片段
            </WorldChoice>
          ))}
        </div>
        <article className="rounded-(--board-paper-radius) border border-(--board-line) bg-card px-5 pt-10 pb-7 shadow-(--board-paper-shadow) sm:px-8">
          <p className="mb-2 text-xs text-muted-foreground">
            {mode === "novel" ? "第一章" : "第一幕 · 外景"}
          </p>
          <h2 className="font-(family-name:--board-script) text-3xl font-semibold">
            雾港的末班渡船
          </h2>
          <div className="mt-5 min-h-44 border-t border-dashed border-(--board-line) pt-4 font-book leading-8">
            {mode === "novel" ? (
              <>
                <p>渡船还系在码头。雾里传来敲击声，三下，停顿，又三下。</p>
                <p className="mt-2">
                  「港务员说今晚没人出港。」守夜人举起灯。船长没接话。湿漉漉的甲板上，脚印是从船舱里走出来的。
                </p>
              </>
            ) : (
              <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2">
                <dt className="text-muted-foreground">旁白</dt>
                <dd>码头。浓雾。舱门后传来三声敲击。</dd>
                <dt className="font-semibold">守夜人</dt>
                <dd>港务员说今晚没人出港。</dd>
                <dt className="font-semibold">船长</dt>
                <dd>把灯照低一点。你看脚印。</dd>
              </dl>
            )}
          </div>
        </article>
        <aside className="relative mx-3 -mt-2 ml-auto flex w-fit max-w-[90%] rotate-1 items-start gap-2 rounded-sm bg-(--board-note) px-4 py-3 text-sm shadow-sm">
          <Paperclip className="size-4 shrink-0" />
          {mode === "novel"
            ? "续写与润色的草稿，由你确认后入稿。"
            : "随时补入旁白，或点名一个角色接话。"}
        </aside>
      </section>
      <p className="border-l-2 border-(--board-line) pl-3 text-xs leading-6 text-muted-foreground md:col-span-2">
        小说正文保存在当前浏览器，可从作品中导出 TXT 备份。
      </p>
    </div>
  );
}
