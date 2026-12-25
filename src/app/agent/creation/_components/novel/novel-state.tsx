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
    <section className="mx-auto grid max-w-2xl xl:max-w-4xl grid-cols-[minmax(0,1fr)_4rem] items-center gap-5 rounded-(--board-paper-radius) border border-(--board-line) bg-card px-5 py-7 shadow-(--board-paper-shadow) sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-8 sm:py-10">
      <div className="text-left">
        <h2 className="font-book text-3xl leading-tight sm:text-4xl">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {description}
        </p>
        <div className="mt-5">{children}</div>
      </div>
      <div className="mx-auto grid w-full place-items-center">
        <Image
          src="/creation/illustrations/bookworm.svg"
          alt=""
          width={588}
          height={662}
          className="h-auto w-full object-contain"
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
