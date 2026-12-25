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

function NoteCard({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  if (title) {
    return (
      <Collapsible
        defaultOpen={title === "当前场景"}
        className="border-b border-dashed border-border"
      >
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 py-3 text-left text-sm font-medium">
          {title}
          <DsIcon
            name="chevron-down"
            size="md"
            className="text-muted-foreground group-data-[state=open]:rotate-180"
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="pb-3">{children}</CollapsibleContent>
      </Collapsible>
    );
  }
  return (
    <section className="flex flex-col gap-2 border-b border-border py-3">
      {children}
    </section>
  );
}

export function CreationNotes({ room }: { room: CreationRoom }) {
  return (
    <div className="flex flex-col text-sm">
      <h3 className="mb-2 font-(family-name:--board-script) text-2xl">登场</h3>
      {room.config.characters.map((c) => (
        <NoteCard key={c.id}>
          <div className="flex items-center gap-2">
            <CharacterAvatar
              id={c.id}
              name={c.name}
              avatar={c.avatar}
              size="md"
            />
            <p className="min-w-0 flex-1 truncate font-medium">{c.name}</p>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            {c.identity}
          </p>
          <p className="text-xs leading-5 text-muted-foreground">
            {c.publicInfo || c.personality}
          </p>
        </NoteCard>
      ))}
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
      <NoteCard title="当前场景">
        <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
          {room.config.scene}
        </p>
      </NoteCard>
      {room.config.facts ? (
        <NoteCard title="已确认事实">
          <p className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
            {room.config.facts}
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
      <DialogContent data-creation-panel="" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>背景与角色</SheetTitle>
          <SheetDescription>作品设定与登场角色</SheetDescription>
        </SheetHeader>
        <div className="p-4">
          <CreationNotes room={room} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
