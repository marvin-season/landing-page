"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleDescription,
  CollapsibleTitle,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DsIcon,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  Pagination,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Switch,
  Tag,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  toast,
} from "@landing-page/design-system";
import { useState } from "react";

function ButtonShowcase() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-xs text-muted-foreground">
          Variants（变体：default / outline / ghost / soft / subtle / text）
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="default">Default</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="soft">Soft</Button>
          <Button variant="subtle">Subtle</Button>
          <Button variant="text">Text</Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs text-muted-foreground">
          Sizes & States（尺寸与禁用态：sm / md / lg / icon / disabled）
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" variant="outline" title="Icon Button">
            <DsIcon name="plus" size="md" />
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="outline" disabled>
            Outline Disabled
          </Button>
        </div>
      </div>
    </div>
  );
}

function InputShowcase() {
  const [value, setValue] = useState("Figma Prototype Sync");
  return (
    <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Default</span>
        <Input placeholder="输入关键字搜索组件..." />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Controlled Value</span>
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Disabled</span>
        <Input disabled value="不可编辑状态" readOnly />
      </div>
    </div>
  );
}

function TextareaShowcase() {
  return (
    <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">variant="subtle"</span>
        <Textarea
          variant="subtle"
          rows={3}
          placeholder="补充组件交互说明或设计备注..."
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">variant="plain"</span>
        <Textarea
          variant="plain"
          rows={3}
          className="border border-border"
          placeholder="无背景纯文本域..."
        />
      </div>
    </div>
  );
}

function SelectShowcase() {
  const [value, setValue] = useState("synced");
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">size="default"</span>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="选择状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="synced">Figma 已同步</SelectItem>
            <SelectItem value="modified">检测到变更</SelectItem>
            <SelectItem value="unlinked">待建原型</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">size="sm"</span>
        <Select defaultValue="light">
          <SelectTrigger size="sm" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="light">Light Token</SelectItem>
            <SelectItem value="dark">Dark Token</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function SwitchShowcase() {
  const [checked, setChecked] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="flex items-center gap-2.5">
        <Switch checked={checked} onCheckedChange={setChecked} />
        <span className="text-xs text-foreground">
          {checked ? "已开启" : "已关闭"}
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <Switch disabled checked />
        <span className="text-xs text-muted-foreground">Disabled Checked</span>
      </div>
      <div className="flex items-center gap-2.5">
        <Switch disabled checked={false} />
        <span className="text-xs text-muted-foreground">Disabled Off</span>
      </div>
    </div>
  );
}

function CardShowcase() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>卡片标题（CardTitle）</CardTitle>
        <CardDescription>
          CardDescription 用于补充上下文说明，与 Figma Card 原型结构一一对应。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-foreground">
          CardContent 承载主体内容，视觉边框、圆角与表面色统一由设计系统 Token
          驱动。
        </p>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm">
          次操作
        </Button>
        <Button variant="default" size="sm">
          主操作
        </Button>
      </CardFooter>
    </Card>
  );
}

function TagShowcase() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2 text-xs text-muted-foreground">normal</span>
        <Tag size="normal">Figma 已同步</Tag>
        <Tag size="normal">Design System</Tag>
        <Tag size="normal">Auto Layout</Tag>
        <Tag size="normal">Component Set</Tag>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2 text-xs text-muted-foreground">compact</span>
        <Tag size="compact">Button</Tag>
        <Tag size="compact">Tokens</Tag>
        <Tag size="compact">Icons</Tag>
        <Tag size="compact">Verified</Tag>
      </div>
    </div>
  );
}

function ProgressShowcase() {
  const [value, setValue] = useState(65);
  return (
    <div className="flex max-w-lg flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>可交互进度预览</span>
          <span className="tabular-nums text-foreground">{value}%</span>
        </div>
        <Progress value={value} />
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setValue((prev) => Math.max(0, prev - 15))}
        >
          -15%
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setValue((prev) => Math.min(100, prev + 15))}
        >
          +15%
        </Button>
      </div>
    </div>
  );
}

function AlertShowcase() {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <Alert>
        <AlertTitle>常规状态提示（Alert）</AlertTitle>
        <AlertDescription>
          运行 nr figma:pull 后会自动拉取 Figma 总 Frame 中的 Tokens、组件与
          Icons。
        </AlertDescription>
      </Alert>
      <Alert className="border-destructive/40">
        <div className="flex items-start gap-2.5">
          <DsIcon
            name="alert-circle"
            size="md"
            className="mt-0.5 text-destructive"
          />
          <div>
            <AlertTitle>告警态示例</AlertTitle>
            <AlertDescription>
              当检测到未同步的 Token 或违规硬编码色值时，nr pilot:check
              将给出告警。
            </AlertDescription>
          </div>
        </div>
      </Alert>
    </div>
  );
}

function DialogShowcase() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          打开 Dialog 弹窗预览
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle>Dialog 模态弹窗</DialogTitle>
          <DialogDescription>
            用于表单新建、关键操作二次确认等聚焦交互场景。
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 py-2 text-sm text-foreground">
          内部可直接组合 Input、Select、Button 等设计系统原子组件。
        </div>
        <DialogFooter className="flex-row justify-end border-t border-border px-6 py-4">
          <Button variant="default" size="sm">
            确认
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SheetShowcase() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          打开右侧 Sheet 抽屉预览
        </Button>
      </SheetTrigger>
      <SheetContent side="right">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Sheet 侧边抽屉</SheetTitle>
          <SheetDescription>
            支持 top / right / bottom / left 四个方向滑出。
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 text-sm text-muted-foreground">
          适用于详情检查、属性配置和侧边预览面板。
        </div>
        <SheetFooter className="border-t border-border">
          <Button variant="default" size="sm" className="w-full">
            完成预览
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function DropdownMenuShowcase() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <span>展开 DropdownMenu</span>
          <DsIcon name="arrow-right" size="sm" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel>组件操作</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem>查看 Figma 源节点</DropdownMenuItem>
        <DropdownMenuItem>复制导入语句</DropdownMenuItem>
        <DropdownMenuItem>同步组件快照</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TooltipShowcase() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="outline" size="sm">
            鼠标悬停查看 Tooltip
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <span>所有视觉属性由 Figma 原型单一驱动</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function HoverCardShowcase() {
  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <Button variant="soft" size="sm">
          鼠标悬停查看 HoverCard
        </Button>
      </HoverCardTrigger>
      <HoverCardContent className="w-72">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-foreground">
            @landing-page/design-system
          </span>
          <p className="text-xs leading-relaxed text-muted-foreground">
            与 Figma 总 Frame 双向映射的原子组件库，支持多主题与自动 Token
            同步。
          </p>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

function ToasterShowcase() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          toast("已触发设计系统 Toast", {
            description: "来自 @landing-page/design-system 的全局轻提示。",
          })
        }
      >
        触发默认 Toast
      </Button>
      <Button
        variant="soft"
        size="sm"
        onClick={() => toast.success("Figma 设计系统同步成功")}
      >
        触发成功 Toast
      </Button>
    </div>
  );
}

function CollapsibleShowcase() {
  return (
    <Collapsible variant="card" defaultOpen className="max-w-lg">
      <CollapsibleTrigger variant="flush">
        <CollapsibleTitle>Collapsible 折叠面板（card 变体）</CollapsibleTitle>
        <CollapsibleDescription>点击展开/收起</CollapsibleDescription>
        <CollapsibleChevron />
      </CollapsibleTrigger>
      <CollapsibleContent variant="collapse">
        <div className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
          保留内部 DOM 状态和平滑网格过渡动画，适用于参数分组与属性面板。
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function PaginationShowcase() {
  const [page, setPage] = useState(3);
  return (
    <div className="flex flex-col gap-2">
      <Pagination count={12} page={page} onPageChange={setPage} />
      <span className="text-xs text-muted-foreground">
        当前页码：第 {page} / 12 页
      </span>
    </div>
  );
}

export function ComponentLivePreview({ componentId }: { componentId: string }) {
  switch (componentId) {
    case "button":
      return <ButtonShowcase />;
    case "input":
      return <InputShowcase />;
    case "textarea":
      return <TextareaShowcase />;
    case "select":
      return <SelectShowcase />;
    case "switch":
      return <SwitchShowcase />;
    case "card":
      return <CardShowcase />;
    case "tag":
      return <TagShowcase />;
    case "progress":
      return <ProgressShowcase />;
    case "alert":
      return <AlertShowcase />;
    case "dialog":
      return <DialogShowcase />;
    case "sheet":
      return <SheetShowcase />;
    case "dropdown-menu":
      return <DropdownMenuShowcase />;
    case "tooltip":
      return <TooltipShowcase />;
    case "hover-card":
      return <HoverCardShowcase />;
    case "toaster":
      return <ToasterShowcase />;
    case "collapsible":
      return <CollapsibleShowcase />;
    case "pagination":
      return <PaginationShowcase />;
    default:
      return null;
  }
}
