"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@landing-page/design-system";
import { useState } from "react";
import type { CreateIterationInput, IterationPriority } from "../_types";

interface CreateItemDialogProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: CreateIterationInput) => void;
}

const INITIAL_FORM: CreateIterationInput = {
  title: "",
  moduleName: "figma-pilot",
  owner: "",
  priority: "medium",
  figmaNodeUrl: "",
  notes: "",
};

export function CreateItemDialog({
  open,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateItemDialogProps) {
  const [form, setForm] = useState<CreateIterationInput>(INITIAL_FORM);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.title.trim()) return;
    onSubmit(form);
    setForm(INITIAL_FORM);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle>新建 Figma 驱动试点任务</DialogTitle>
          <DialogDescription>
            登记需求契约与 Figma 节点链接，完成后可直接交由 AI 生成纯视图代码。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-6 py-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="pilot-task-title"
              className="text-xs font-medium text-foreground"
            >
              任务标题
            </label>
            <Input
              id="pilot-task-title"
              required
              placeholder="例如：会员订阅页价格卡片（Figma Auto Layout）"
              value={form.title}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, title: event.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pilot-task-module"
                className="text-xs font-medium text-foreground"
              >
                所属模块
              </label>
              <Input
                id="pilot-task-module"
                placeholder="figma-pilot"
                value={form.moduleName}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    moduleName: event.target.value,
                  }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pilot-task-priority"
                className="text-xs font-medium text-foreground"
              >
                优先级
              </label>
              <Select
                value={form.priority}
                onValueChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    priority: value as IterationPriority,
                  }))
                }
              >
                <SelectTrigger id="pilot-task-priority" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">高优先级</SelectItem>
                  <SelectItem value="medium">中优先级</SelectItem>
                  <SelectItem value="low">低优先级</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pilot-task-owner"
                className="text-xs font-medium text-foreground"
              >
                视觉负责人
              </label>
              <Input
                id="pilot-task-owner"
                placeholder="例如：Lin (Design)"
                value={form.owner}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, owner: event.target.value }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pilot-task-figma"
                className="text-xs font-medium text-foreground"
              >
                Figma 节点链接
              </label>
              <Input
                id="pilot-task-figma"
                placeholder="https://www.figma.com/design/..."
                value={form.figmaNodeUrl}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    figmaNodeUrl: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="pilot-task-notes"
              className="text-xs font-medium text-foreground"
            >
              状态与设计说明
            </label>
            <Textarea
              id="pilot-task-notes"
              rows={3}
              placeholder="列出页面需要的默认态、加载态、空态与报错态说明"
              value={form.notes}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, notes: event.target.value }))
              }
            />
          </div>

          <DialogFooter className="flex-row justify-end gap-2 border-t border-border px-0 pt-4 pb-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              取消
            </Button>
            <Button
              type="submit"
              variant="default"
              size="sm"
              disabled={isSubmitting || !form.title.trim()}
            >
              {isSubmitting ? "创建中..." : "创建任务"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
