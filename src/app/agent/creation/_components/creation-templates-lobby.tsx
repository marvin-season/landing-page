"use client";

import {
  Alert,
  AlertDescription,
  Button,
  DsIcon,
  Tag,
} from "@landing-page/design-system";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { creationRequest } from "@/lib/creation/client";
import type { CreationTemplate } from "@/lib/creation/creation-template-model";
import type { CreationPreset } from "@/lib/creation/model";
import {
  type CreateWorkDraft,
  CreateWorkSheet,
  startCreateWork,
} from "./create-work-sheet";
import {
  CreationCard,
  CreationCardFooter,
  CreationGrid,
} from "./creation-card";
import { CreationChoice } from "./creation-choice";
import {
  NovelConfirmProvider,
  useNovelConfirm,
} from "./novel/novel-confirm-dialog";

export function CreationTemplatesLobby({
  templates,
}: {
  templates: CreationTemplate[];
}) {
  return (
    <NovelConfirmProvider>
      <CreationTemplatesLobbyContent templates={templates} />
    </NovelConfirmProvider>
  );
}

function CreationTemplatesLobbyContent({
  templates,
}: {
  templates: CreationTemplate[];
}) {
  const confirm = useNovelConfirm();
  const [editing, setEditing] = useState<CreateWorkDraft | null>(null);
  const [section, setSection] = useState<"preset" | "mine">("preset");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const presets = useQuery({
    queryKey: ["world-presets"],
    queryFn: () => creationRequest<{ presets: CreationPreset[] }>("presets"),
  });
  const myPresets = presets.data?.presets ?? [];

  async function removePreset(id: string) {
    if (
      !(await confirm({
        title: "删除预设模板",
        description: "删除这个预设？已有作品不受影响。",
        confirmLabel: "删除预设",
        destructive: true,
      }))
    )
      return;
    setPending(true);
    setError("");
    try {
      await creationRequest(`presets/${id}`, "DELETE");
      await presets.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "删除失败");
    } finally {
      setPending(false);
    }
  }

  function openFromTemplate(template: CreationTemplate) {
    setEditing(
      startCreateWork(template.config, {
        derived: true,
        sourceTemplateId: template.id,
      }),
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <header className="flex min-h-10 flex-wrap items-center justify-between gap-3">
          <h1 className="font-(family-name:--board-script) text-4xl">模板</h1>
          <span className="text-xs text-muted-foreground">
            {section === "preset"
              ? `${templates.length} 个模板`
              : presets.data
                ? `${myPresets.length} 个模板`
                : null}
          </span>
        </header>
        {section === "mine" && (error || presets.error) ? (
          <Alert className="text-destructive">
            <AlertDescription>
              {error || presets.error?.message}
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid items-start gap-5 lg:grid-cols-[10rem_minmax(0,1fr)]">
          <nav
            aria-label="模板分类"
            className="flex flex-wrap gap-1 rounded-xl border border-(--board-line) bg-card p-2 shadow-sm lg:sticky lg:top-4 lg:flex-col"
          >
            {(
              [
                ["mine", "我的模板"],
                ["preset", "预设模板"],
              ] as const
            ).map(([value, label]) => (
              <CreationChoice
                key={value}
                selected={section === value}
                onSelect={() => setSection(value)}
              >
                {label}
              </CreationChoice>
            ))}
          </nav>
          {section === "preset" ? (
            <section aria-label="预设模板">
              {templates.length ? (
                <CreationGrid>
                  {templates.map((world) => (
                    <TemplateCard
                      key={world.id}
                      title={world.config.title}
                      details={world.details}
                      description={world.description}
                      characterCount={world.config.characters.length}
                      onUse={() => openFromTemplate(world)}
                    />
                  ))}
                </CreationGrid>
              ) : (
                <p className="py-4 text-sm leading-5 text-muted-foreground">
                  暂无预设模板。
                </p>
              )}
            </section>
          ) : (
            <section aria-label="我的模板">
              {presets.isPending ? (
                <p className="py-2 text-sm text-muted-foreground">
                  正在读取我的模板…
                </p>
              ) : null}
              {presets.isSuccess && !myPresets.length ? (
                <p className="py-4 text-sm leading-5 text-muted-foreground">
                  还没有创作 / 角色预设。可在创建或编辑作品时保存。
                </p>
              ) : null}
              {myPresets.length ? (
                <CreationGrid>
                  {myPresets.map((preset) =>
                    preset.kind === "world" ? (
                      <TemplateCard
                        key={preset.id}
                        title={preset.name}
                        tag="设定"
                        details={preset.content.title}
                        description={preset.content.scene}
                        characterCount={preset.content.characters.length}
                        onUse={() =>
                          setEditing(startCreateWork(preset.content))
                        }
                        useLabel="使用预设"
                        actions={
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={pending}
                            onClick={() => void removePreset(preset.id)}
                            data-creation-danger=""
                            aria-label="删除预设"
                          >
                            <DsIcon name="trash-2" size="md" />
                          </Button>
                        }
                      />
                    ) : (
                      <TemplateCard
                        key={preset.id}
                        title={preset.name}
                        tag="角色"
                        details={preset.content.identity}
                        description={preset.content.personality}
                        meta="角色预设 · 可在角色配置中使用"
                        actions={
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={pending}
                            onClick={() => void removePreset(preset.id)}
                            data-creation-danger=""
                            aria-label="删除预设"
                          >
                            <DsIcon name="trash-2" size="md" />
                          </Button>
                        }
                      />
                    ),
                  )}
                </CreationGrid>
              ) : null}
            </section>
          )}
        </div>
      </div>
      <CreateWorkSheet
        editing={editing}
        setEditing={setEditing}
        presets={presets.data?.presets}
      />
    </>
  );
}

function TemplateCard({
  title,
  tag,
  details,
  description,
  characterCount,
  meta,
  onUse,
  useLabel = "使用模板",
  actions,
}: {
  title: string;
  tag?: string;
  details: string;
  description: string;
  characterCount?: number;
  meta?: string;
  onUse?: () => void;
  useLabel?: string;
  actions?: ReactNode;
}) {
  return (
    <CreationCard>
      <div className="flex w-full items-start justify-between gap-2">
        <h3 className="min-w-0 line-clamp-2 font-(family-name:--board-script) text-xl leading-snug">
          {title}
        </h3>
        {tag ? (
          <Tag
            size="compact"
            className="shrink-0 bg-(--board-mint) text-foreground"
          >
            {tag}
          </Tag>
        ) : null}
      </div>
      <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
        {details}
      </p>
      <p className="line-clamp-3 text-sm leading-6 text-foreground">
        {description}
      </p>
      <CreationCardFooter>
        <span className="text-xs text-muted-foreground">
          {meta ?? (characterCount != null ? `${characterCount} 位角色` : null)}
        </span>
        <div className="flex items-center gap-1">
          {onUse ? (
            <Button
              size="sm"
              variant="text"
              className="h-7 gap-1.5 px-0"
              onClick={onUse}
            >
              {useLabel}
              <DsIcon name="arrow-up-right" size="sm" />
            </Button>
          ) : null}
          {actions}
        </div>
      </CreationCardFooter>
    </CreationCard>
  );
}
