import {
  IllustrationFailure,
  IllustrationFailureDark,
} from "@douyinfe/semi-illustrations";
import { Button } from "@landing-page/design-system";
import Image from "next/image";
import type { ReactNode } from "react";

export function NovelEmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid items-center gap-5 overflow-hidden rounded-2xl border border-border/60 bg-linear-to-br from-card via-card to-primary/5 px-6 py-7 sm:grid-cols-[minmax(0,1fr)_12rem] sm:gap-8 sm:px-10 sm:py-9">
      <div className="order-last text-center sm:order-first sm:text-left">
        <h2 className="font-serif text-2xl leading-tight sm:text-3xl">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {description}
        </p>
        <div className="mt-5">{children}</div>
      </div>
      <div className="mx-auto grid size-28 place-items-center rounded-full bg-stone-100 sm:size-44 dark:bg-stone-300">
        <Image
          src="/worlds/illustrations/bookworm.svg"
          alt=""
          width={588}
          height={662}
          className="h-[92%] w-auto object-contain"
        />
      </div>
    </section>
  );
}

export function NovelReadError({
  title,
  message,
  onRetry,
  retrying = false,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <section
      role="alert"
      className="mx-auto flex max-w-xl flex-col items-center px-6 py-10 text-center"
    >
      <IllustrationFailure className="size-32 dark:hidden" />
      <IllustrationFailureDark className="hidden size-32 dark:block" />
      <h2 className="mt-4 font-serif text-2xl">{title}</h2>
      <p className="mt-2 break-words text-sm leading-6 text-muted-foreground">
        {message}
      </p>
      <Button
        className="mt-5"
        variant="outline"
        disabled={retrying}
        onClick={onRetry}
      >
        {retrying ? "正在重新加载…" : "重新加载"}
      </Button>
    </section>
  );
}
