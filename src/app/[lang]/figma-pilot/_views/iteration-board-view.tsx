"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DsIcon,
  Input,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Tag,
} from "@landing-page/design-system";
import type {
  IterationBoardViewProps,
  IterationStage,
  PreviewScenario,
} from "../_types";
import { CreateItemDialog } from "./create-item-dialog";
import { IterationDetailSheet } from "./iteration-detail-sheet";

const STAGE_LABELS: Record<IterationStage, string> = {
  figma_design: "Figma 设计中",
  ai_generated: "AI 已出码",
  logic_wired: "逻辑已接入",
  ready_for_qa: "待产品验收",
};

const SCENARIO_OPTIONS: Array<{ value: PreviewScenario; label: string }> = [
  { value: "live", label: "真实数据" },
  { value: "loading", label: "加载态" },
  { value: "empty", label: "空态" },
  { value: "error", label: "报错态" },
  { value: "stress", label: "长文本压测" },
];

export function IterationBoardView({
  items,
  summary,
  searchQuery,
  stageFilter,
  isLoading,
  errorMessage,
  selectedTask,
  isCreateOpen,
  isCreating,
  isAdvancingId,
  figmaTokensEnabled,
  previewScenario,
  onSearchChange,
  onStageFilterChange,
  onSelectTask,
  onCloseDetail,
  onAdvanceStage,
  onOpenCreate,
  onCloseCreate,
  onCreateTask,
  onRetry,
  onResetFilters,
  onToggleFigmaTokens,
  onPreviewScenarioChange,
}: IterationBoardViewProps) {
  const hasActiveFilter =
    searchQuery.trim().length > 0 || stageFilter !== "all";

  return (
    <div
      data-figma-tokens={figmaTokensEnabled ? "synced" : undefined}
      className="min-h-dvh bg-background text-foreground transition-colors duration-200"
    >
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <DsIcon name="layers" size="sm" className="text-primary" />
              <span>Figma-Driven UI Pilot · _views / _containers 物理隔离</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              设计系统驱动迭代工作台
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              视觉由 Figma Variables
              与组件映射统一驱动，当前视图层不含任何请求或业务状态，可直接用
              Figma MCP 重生成并复用工程契约。
            </p>
          </div>

          <Button
            variant="default"
            size="md"
            className="shrink-0"
            onClick={onOpenCreate}
          >
            <DsIcon name="plus" size="md" />
            <span>新建试点任务</span>
          </Button>
        </header>

        <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Switch
              id="figma-token-toggle"
              checked={figmaTokensEnabled}
              onCheckedChange={onToggleFigmaTokens}
            />
            <label
              htmlFor="figma-token-toggle"
              className="flex cursor-pointer flex-col"
            >
              <span className="text-xs font-medium text-foreground">
                启用 Figma 同步 Tokens（tokens.json → CSS）
              </span>
              <span className="text-xs text-muted-foreground">
                切换即可对比 Figma Variables 同步主题与站点默认主题
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SCENARIO_OPTIONS.map((option) => (
              <Button
                key={option.value}
                variant={previewScenario === option.value ? "default" : "ghost"}
                size="sm"
                onClick={() => onPreviewScenarioChange(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex flex-col gap-1 p-5">
            <span className="text-xs text-muted-foreground">当前试点任务</span>
            <span className="text-2xl font-semibold tabular-nums text-foreground">
              {summary.totalCount}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-5">
            <span className="text-xs text-muted-foreground">
              平均 Token 命中率
            </span>
            <span className="text-2xl font-semibold tabular-nums text-foreground">
              {summary.avgTokenCoverage}%
            </span>
          </div>
          <div className="flex flex-col gap-1 p-5">
            <span className="text-xs text-muted-foreground">
              平均 UI 返工轮次
            </span>
            <span className="text-2xl font-semibold tabular-nums text-foreground">
              {summary.avgUiReviewRounds}
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <DsIcon
              name="search"
              size="md"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              className="pl-9"
              placeholder="搜索任务编号、名称、模块或负责人..."
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={stageFilter}
              onValueChange={(value) =>
                onStageFilterChange(value as IterationStage | "all")
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="按阶段筛选" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部阶段</SelectItem>
                <SelectItem value="figma_design">Figma 设计中</SelectItem>
                <SelectItem value="ai_generated">AI 已出码</SelectItem>
                <SelectItem value="logic_wired">逻辑已接入</SelectItem>
                <SelectItem value="ready_for_qa">待产品验收</SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilter ? (
              <Button variant="ghost" size="sm" onClick={onResetFilters}>
                重置
              </Button>
            ) : null}
          </div>
        </section>

        <Card>
          <CardHeader className="border-b border-border py-4">
            <CardTitle className="text-base">试点迭代列表</CardTitle>
            <CardDescription>
              点击任意任务的「查看详情」可在右侧抽屉检查 Figma
              源节点并推进阶段。
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col divide-y divide-border">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                      <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                    </div>
                    <div className="h-8 w-24 animate-pulse rounded-full bg-muted" />
                  </div>
                ))}
              </div>
            ) : errorMessage ? (
              <div className="p-6">
                <Alert className="border-destructive/40">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5">
                      <DsIcon
                        name="alert-circle"
                        size="md"
                        className="mt-0.5 text-destructive"
                      />
                      <div>
                        <AlertTitle>数据加载异常</AlertTitle>
                        <AlertDescription>{errorMessage}</AlertDescription>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={onRetry}
                    >
                      <DsIcon name="refresh-cw" size="sm" />
                      <span>重新加载</span>
                    </Button>
                  </div>
                </Alert>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
                <p className="text-sm font-medium text-foreground">
                  暂无符合条件的试点任务
                </p>
                <p className="max-w-md text-xs text-muted-foreground">
                  可以清空当前筛选条件，或直接新建一条绑定 Figma
                  节点的迭代任务。
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={onResetFilters}>
                    重置筛选
                  </Button>
                  <Button variant="default" size="sm" onClick={onOpenCreate}>
                    新建试点任务
                  </Button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          {item.id}
                        </span>
                        <Tag size="compact">{STAGE_LABELS[item.stage]}</Tag>
                        <span className="truncate text-xs text-muted-foreground">
                          {item.moduleName}
                        </span>
                      </div>

                      <h2 className="text-sm font-medium leading-snug break-words text-foreground">
                        {item.title}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>负责人：{item.owner}</span>
                        <span>组件命中：{item.componentHits}</span>
                        <span>UI 返工：{item.uiReviewRounds} 轮</span>
                        <span>更新于 {item.updatedAt}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                      <div className="flex w-28 flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Tokens</span>
                          <span className="font-medium tabular-nums text-foreground">
                            {item.tokenCoverage}%
                          </span>
                        </div>
                        <Progress value={item.tokenCoverage} />
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onSelectTask(item.id)}
                      >
                        <span>查看详情</span>
                        <DsIcon name="arrow-up-right" size="sm" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <IterationDetailSheet
        task={selectedTask}
        isAdvancing={Boolean(selectedTask && isAdvancingId === selectedTask.id)}
        onClose={onCloseDetail}
        onAdvanceStage={onAdvanceStage}
      />

      <CreateItemDialog
        open={isCreateOpen}
        isSubmitting={isCreating}
        onClose={onCloseCreate}
        onSubmit={onCreateTask}
      />
    </div>
  );
}
