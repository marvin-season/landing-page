"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DsIcon,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@landing-page/design-system";
import type { ReactNode } from "react";
import type { CreationRoom } from "@/lib/creation/model";
import { CharacterAvatar } from "../character-avatar";

type CreationCharacter = CreationRoom["config"]["characters"][number];

function NoteCard({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      className="border-b border-dashed border-border"
    >
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 py-3 text-left text-sm font-medium">
        {title}
        <DsIcon
          name="chevron-down"
          size="md"
          className="text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function CharacterNoteCard({ character }: { character: CreationCharacter }) {
  const hasDetail = Boolean(
    character.goal ||
      character.personality ||
      character.publicInfo ||
      character.privateInfo ||
      character.style,
  );
  return (
    <Collapsible className="border-b border-border/80 py-2.5">
      <CollapsibleTrigger
        className="group flex w-full items-start gap-2.5 text-left"
        disabled={!hasDetail}
      >
        <CharacterAvatar
          id={character.id}
          name={character.name}
          avatar={character.avatar}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <p className="min-w-0 truncate text-sm font-medium">
              {character.name}
            </p>
            {hasDetail ? (
              <DsIcon
                name="chevron-down"
                size="sm"
                className="shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
              />
            ) : null}
          </div>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
            {character.identity}
          </p>
          {character.goal ? (
            <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-foreground/80">
              目标：{character.goal}
            </p>
          ) : null}
        </div>
      </CollapsibleTrigger>
      {hasDetail ? (
        <CollapsibleContent className="mt-2 flex flex-col gap-2 pl-9 text-xs leading-5">
          {character.personality ? (
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                性格
              </p>
              <p className="whitespace-pre-wrap text-foreground/85">
                {character.personality}
              </p>
            </div>
          ) : null}
          {character.publicInfo ? (
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                公开信息
              </p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {character.publicInfo}
              </p>
            </div>
          ) : null}
          {character.privateInfo ? (
            <div className="rounded-md border-l-2 border-(--board-line) bg-(--board-note) px-2.5 py-1.5">
              <p className="text-[11px] font-medium text-foreground/80">
                私密资料（仅作者可见）
              </p>
              <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">
                {character.privateInfo}
              </p>
            </div>
          ) : null}
          {character.style ? (
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                说话口吻
              </p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {character.style}
              </p>
            </div>
          ) : null}
        </CollapsibleContent>
      ) : null}
    </Collapsible>
  );
}

export function CreationNotes({ room }: { room: CreationRoom }) {
  return (
    <div className="flex flex-col text-sm">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="font-(family-name:--board-script) text-2xl">登场</h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          {room.config.characters.length} 位角色
        </span>
      </div>
      {room.config.characters.map((character) => (
        <CharacterNoteCard key={character.id} character={character} />
      ))}
      <NoteCard title="当前场景" defaultOpen>
        <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
          {room.config.scene}
        </p>
      </NoteCard>
      {room.config.facts ? (
        <NoteCard title="已确认事实" defaultOpen>
          <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
            {room.config.facts}
          </p>
        </NoteCard>
      ) : null}
      {room.config.storyGoal ? (
        <NoteCard title="故事目标">
          <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
            {room.config.storyGoal}
          </p>
        </NoteCard>
      ) : null}
      <NoteCard title="背景故事">
        <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
          {room.config.background}
        </p>
      </NoteCard>
      {room.config.priorContext ? (
        <NoteCard title="前置剧情">
          <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
            {room.config.priorContext}
          </p>
        </NoteCard>
      ) : null}
      <NoteCard title="世界规则">
        <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
          {room.config.rules || "无额外规则"}
        </p>
      </NoteCard>
    </div>
  );
}

export function CreationNotesSheet({
  open,
  room,
  onOpenChange,
}: {
  open: boolean;
  room: CreationRoom;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-creation-panel=""
        className="max-h-[min(85dvh,46rem)] overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle>背景与角色</SheetTitle>
          <SheetDescription>
            作品设定与登场角色（含作者私密资料）
          </SheetDescription>
        </SheetHeader>
        <div className="p-4">
          <CreationNotes room={room} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
