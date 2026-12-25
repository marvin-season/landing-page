"use client";

import { EmptyState } from "@landing-page/biz-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DsIcon,
  Input,
  Textarea,
} from "@landing-page/design-system";
import { useState } from "react";
import type {
  WritingSkillDefinition,
  WritingSkillScope,
} from "@/lib/creation/writing-skills";
import {
  deleteCustomWritingSkill,
  saveCustomWritingSkill,
  useCustomWritingSkills,
} from "./custom-writing-skills";
import { useNovelConfirm } from "./novel-confirm-dialog";

const allScopes: Array<{ id: WritingSkillScope; label: string }> = [
  { id: "chapter", label: "续写" },
  { id: "rewrite", label: "润色" },
  { id: "plot", label: "剧情整理" },
];

export function CustomSkillsDialog({
  open,
  onOpenChange,
  onSkillDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSkillDeleted?: (skillId: string) => void;
}) {
  const confirm = useNovelConfirm();
  const skills = useCustomWritingSkills();
  const [editingId, setEditingId] = useState<string | undefined>();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [appliesTo, setAppliesTo] = useState<WritingSkillScope[]>([
    "chapter",
    "rewrite",
  ]);
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");

  function resetForm() {
    setEditingId(undefined);
    setName("");
    setDescription("");
    setAppliesTo(["chapter", "rewrite"]);
    setInstructions("");
    setError("");
  }

  function startEdit(skill: WritingSkillDefinition) {
    setEditingId(skill.id);
    setName(skill.name);
    setDescription(skill.description);
    setAppliesTo([...skill.appliesTo]);
    setInstructions(skill.instructions);
    setError("");
  }

  function toggleScope(scope: WritingSkillScope) {
    setAppliesTo((current) =>
      current.includes(scope)
        ? current.length > 1
          ? current.filter((item) => item !== scope)
          : current
        : [...current, scope],
    );
  }

  function handleSave() {
    setError("");
    if (!name.trim()) {
      setError("请填写技法名称。");
      return;
    }
    if (!instructions.trim()) {
      setError("请填写具体的写作技法指令。");
      return;
    }
    try {
      saveCustomWritingSkill({
        id: editingId,
        name,
        description,
        appliesTo,
        instructions,
      });
      resetForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存技法失败。");
    }
  }

  async function handleDelete(skill: WritingSkillDefinition) {
    const confirmed = await confirm({
      title: `删除自定义技法「${skill.name}」`,
      description: "删除后将无法在写作输入框中选择这条技法。",
      confirmLabel: "删除",
      destructive: true,
    });
    if (!confirmed) return;
    deleteCustomWritingSkill(skill.id);
    onSkillDeleted?.(skill.id);
    if (editingId === skill.id) resetForm();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent
        data-creation-panel=""
        className="flex max-h-[min(85dvh,46rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 pr-12 text-left">
          <DialogTitle className="text-base">自定义写作技法</DialogTitle>
          <DialogDescription className="text-xs">
            沉淀你的专属文风、视角或禁忌约束，在所有作品的 `/` 与 `+ 技法`
            面板中直接复用。
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2.5 rounded-lg border border-border/80 bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-foreground">
                  {editingId ? "编辑自定义技法" : "新建自定义技法"}
                </p>
                {editingId ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs"
                    onClick={resetForm}
                  >
                    取消编辑
                  </Button>
                ) : null}
              </div>
              {error ? (
                <Alert className="px-3 py-2">
                  <AlertDescription className="text-xs text-destructive">
                    {error}
                  </AlertDescription>
                </Alert>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={name}
                  maxLength={24}
                  placeholder="技法名称（如：古风白描、硬汉推理）"
                  aria-label="技法名称"
                  onChange={(event) => setName(event.target.value)}
                />
                <Input
                  value={description}
                  maxLength={80}
                  placeholder="简短说明（选填，悬停或高亮时显示）"
                  aria-label="技法简介"
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-muted-foreground">适用范围：</span>
                {allScopes.map((scope) => {
                  const active = appliesTo.includes(scope.id);
                  return (
                    <Button
                      key={scope.id}
                      type="button"
                      size="sm"
                      variant={active ? "soft" : "outline"}
                      aria-pressed={active}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => toggleScope(scope.id)}
                    >
                      {scope.label}
                    </Button>
                  );
                })}
              </div>
              <Textarea
                rows={4}
                maxLength={2000}
                value={instructions}
                placeholder="写给 AI 的具体执行规则（例如句式节奏、描写重心、禁止使用的套话等）…"
                aria-label="技法指令正文"
                onChange={(event) => setInstructions(event.target.value)}
              />
              <div className="flex justify-end">
                <Button type="button" size="sm" onClick={handleSave}>
                  {editingId ? "保存修改" : "添加技法"}
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                已保存的自定义技法（{skills.length}）
              </p>
              {skills.length ? (
                <ul className="flex flex-col gap-2">
                  {skills.map((skill) => (
                    <li
                      key={skill.id}
                      className="flex flex-col gap-1.5 rounded-lg border border-border/70 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{skill.name}</p>
                          {skill.description ? (
                            <p className="text-xs text-muted-foreground">
                              {skill.description}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => startEdit(skill)}
                          >
                            编辑
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground"
                            data-creation-danger=""
                            aria-label={`删除 ${skill.name}`}
                            onClick={() => void handleDelete(skill)}
                          >
                            <DsIcon name="trash-2" size="sm" />
                          </Button>
                        </div>
                      </div>
                      <p className="whitespace-pre-wrap rounded bg-muted/30 px-2.5 py-1.5 text-xs leading-5 text-muted-foreground">
                        {skill.instructions}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="sparkles"
                  title="还没有自定义技法"
                  description="在上方添加你的专属写作规则后，即可在所有作品中勾选注入。"
                  className="border-0 bg-transparent py-6"
                />
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 border-t border-border px-4 py-2.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            完成
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
