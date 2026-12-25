"use client";

import { Field } from "@landing-page/biz-ui";
import {
  Button,
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTitle,
  CollapsibleTrigger,
  DsIcon,
  Input,
  SelectItem,
  Switch,
} from "@landing-page/design-system";
import type { Character, CreationPreset } from "@/lib/creation/model";
import { CharacterAvatar } from "./character-avatar";
import { CreationSelect } from "./creation-select";
import { FieldGroup, TextField } from "./fields";

const noPreset = "no-preset";

export function CreationCharacterCard({
  character,
  index,
  open,
  plain,
  disabled,
  canRemove,
  presets,
  selectedPresetId,
  onOpenChange,
  onPresetIdChange,
  onChange,
  onSavePreset,
  onRemove,
}: {
  character: Character;
  index: number;
  open: boolean;
  plain: boolean;
  disabled: boolean;
  canRemove: boolean;
  presets: CreationPreset[];
  selectedPresetId: string;
  onOpenChange: (open: boolean) => void;
  onPresetIdChange: (presetId: string) => void;
  onChange: (patch: Partial<Character>) => void;
  onSavePreset: () => void;
  onRemove: () => void;
}) {
  const characterPresets = presets.filter((p) => p.kind === "character");

  return (
    <Collapsible
      variant={plain ? "plain" : "card"}
      className={plain ? "rounded-lg bg-muted/30" : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <CollapsibleTrigger
        variant="flush"
        className={character.enabled ? undefined : "opacity-60"}
      >
        <CharacterAvatar
          id={character.id}
          name={character.name || `角色 ${index + 1}`}
          avatar={character.avatar}
        />
        <CollapsibleTitle>
          <span className="block truncate">
            {character.name || `角色 ${index + 1}`}
            {character.enabled ? null : (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                备用模型
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground group-data-[state=open]/collapsible-trigger:hidden">
            {character.identity || "待设定身份"}
          </span>
        </CollapsibleTitle>
        <CollapsibleChevron />
      </CollapsibleTrigger>
      <CollapsibleContent variant="collapse">
        <div
          className={
            plain
              ? "flex flex-col gap-4 px-4 pt-1 pb-4"
              : "flex flex-col gap-4 border-t border-border px-4 py-4"
          }
        >
          {characterPresets.length ? (
            <div className="flex flex-col gap-2 text-sm">
              <span>使用角色预设</span>
              <CreationSelect
                label="使用角色预设"
                value={selectedPresetId || noPreset}
                disabled={disabled}
                onValueChange={(value) => {
                  onPresetIdChange(value === noPreset ? "" : value);
                  const preset = characterPresets.find((p) => p.id === value);
                  if (preset?.kind === "character")
                    onChange({
                      ...preset.content,
                      id: character.id,
                    });
                }}
                className="w-full"
              >
                <SelectItem value={noPreset}>选择预设</SelectItem>
                {characterPresets.map((p) => (
                  <SelectItem value={p.id} key={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </CreationSelect>
            </div>
          ) : null}
          <FieldGroup>
            <TextField
              label="角色名"
              value={character.name}
              onChange={(name) => onChange({ name })}
              maxLength={30}
              required
            />
            <TextField
              label="身份"
              value={character.identity}
              onChange={(identity) => onChange({ identity })}
              maxLength={300}
              required
            />
            <TextField
              label="性格"
              value={character.personality}
              onChange={(personality) => onChange({ personality })}
              maxLength={600}
              required
            />
            <TextField
              label="个人目标"
              value={character.goal}
              onChange={(goal) => onChange({ goal })}
              maxLength={600}
              required
            />
            <TextField
              label="公开背景"
              value={character.publicInfo}
              onChange={(publicInfo) => onChange({ publicInfo })}
              multiline
              maxLength={1200}
            />
            <TextField
              label="秘密与私有知识"
              value={character.privateInfo}
              onChange={(privateInfo) => onChange({ privateInfo })}
              multiline
              maxLength={1200}
              hint="由作者掌握，按剧情逐步揭示。"
            />
            <TextField
              label="说话风格"
              value={character.style}
              onChange={(style) => onChange({ style })}
              maxLength={300}
            />
            <Field label="模型" htmlFor={`character-model-${character.id}`}>
              <Input
                id={`character-model-${character.id}`}
                value={character.model}
                onChange={(e) => onChange({ model: e.target.value })}
                list="world-models"
                maxLength={160}
                required
              />
            </Field>
          </FieldGroup>
          <div
            className={
              plain
                ? "flex items-center justify-between gap-3"
                : "flex items-center justify-between gap-3 border-t border-border pt-3"
            }
          >
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={character.enabled}
                onCheckedChange={(enabled) => onChange({ enabled })}
              />
              候选写作模型
            </label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onSavePreset}
              >
                {selectedPresetId ? "更新角色预设" : "保存角色预设"}
              </Button>
              <Button
                data-creation-danger=""
                type="button"
                size="sm"
                variant="ghost"
                className="text-destructive"
                disabled={!canRemove}
                onClick={onRemove}
              >
                <DsIcon name="trash-2" size="md" data-icon="inline-start" />
                移除
              </Button>
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
