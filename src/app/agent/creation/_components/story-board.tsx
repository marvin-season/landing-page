"use client";

import { useEffect, useState } from "react";
import Markdown from "@/components/markdown";
import { creationTemplatesPath, creationWorksPath } from "@/lib/creation-paths";
import { CreationHomeView } from "../(lobby)/_views/creation-home-view";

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
    <CreationHomeView
      title="长篇小说创作台"
      description="逐章续写、润色与整理剧情。可以从空白作品起笔，借用预设模板开场，或导入已有书稿继续写作。"
      worksHref={creationWorksPath}
      worksLabel="我的作品"
      templatesHref={creationTemplatesPath}
      templatesLabel="浏览模板"
      sampleChapterLabel="第一章"
      sampleTitle="雾港的末班渡船"
      sampleNote="续写与润色的草稿，由你确认后入稿。"
      footnote="小说正文保存在当前浏览器，可从作品中导出 TXT 备份。"
      excerptSlot={<TypedExcerpt />}
    />
  );
}
