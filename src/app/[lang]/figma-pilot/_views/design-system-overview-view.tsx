"use client";

import { EmptyState, SearchInput } from "@landing-page/biz-ui";
import {
  Button,
  DsIcon,
  Switch,
  Tag,
  Toaster,
} from "@landing-page/design-system";
import type {
  CatalogFilter,
  ComponentCatalogItem,
  DesignSystemOverviewViewProps,
  TokenSwatchItem,
} from "../_types";
import { ComponentLivePreview } from "./component-previews";

const FILTER_OPTIONS: Array<{ value: CatalogFilter; label: string }> = [
  { value: "all", label: "全部组件" },
  { value: "synced", label: "Figma 已同步" },
  { value: "unlinked", label: "待建 Figma 原型" },
];

function TokenSwatchGrid({
  title,
  tokens,
  darkScope,
}: {
  title: string;
  tokens: TokenSwatchItem[];
  darkScope?: boolean;
}) {
  return (
    <div
      className={
        darkScope
          ? "dark rounded-xl border border-border bg-background p-5 text-foreground"
          : "light rounded-xl border border-border bg-card p-5 text-card-foreground"
      }
    >
      <div className="flex flex-col gap-4 rounded-lg bg-background p-4 text-foreground">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">{title}</h3>
          <span className="text-xs text-muted-foreground">
            {tokens.length} 个预设语义色
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {tokens.map((token) => (
            <div
              key={token.name}
              className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-2.5"
            >
              <div
                className="h-9 w-full rounded-md border border-border"
                style={{ backgroundColor: `var(--${token.name})` }}
              />
              <span className="truncate text-xs font-medium text-card-foreground">
                --{token.name}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {token.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ComponentTokenSpecGrid({ tokens }: { tokens: TokenSwatchItem[] }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 text-card-foreground">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          组件圆角、尺寸与语义绑定（--ds-*）
        </h3>
        <span className="text-xs text-muted-foreground">
          {tokens.length} 项（颜色仅引用预设语义色变量）
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {tokens.map((token) => {
          const isRadius = token.name.includes("radius");
          const isColorAlias = token.value.startsWith("var(--");
          return (
            <div
              key={token.name}
              className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-2.5"
            >
              {isRadius ? (
                <div className="flex h-8 items-center justify-center rounded-md bg-muted/60">
                  <div
                    className="h-5 w-12 border border-primary bg-primary/15"
                    style={{ borderRadius: `var(--${token.name})` }}
                  />
                </div>
              ) : isColorAlias ? (
                <div
                  className="h-8 w-full rounded-md border border-border"
                  style={{ backgroundColor: `var(--${token.name})` }}
                />
              ) : (
                <div className="flex h-8 items-center justify-center rounded-md bg-muted/50 text-xs font-semibold tabular-nums text-foreground">
                  {token.value}
                </div>
              )}
              <span className="truncate text-xs font-medium text-foreground">
                --{token.name}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {token.value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CatalogComponentCard({ comp }: { comp: ComponentCatalogItem }) {
  return (
    <article
      id={`comp-${comp.id}`}
      className="scroll-mt-36 overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex flex-col gap-2 border-b border-border bg-muted/30 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">
              {comp.exportName}
            </h3>
            <Tag size="compact">
              {comp.syncedFromFigma ? "Figma 已同步" : "待建 Figma 原型"}
            </Tag>
            <span className="text-xs text-muted-foreground">
              {comp.category} · {comp.figmaName}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{comp.description}</p>
          {comp.variantAxes ? (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {Object.entries(comp.variantAxes).map(([axis, values]) => (
                <Tag key={axis} size="compact">
                  {axis}: {values.join(" | ")}
                </Tag>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
          <span className="hidden md:inline">{comp.sourceFile}</span>
          {comp.figmaNodeUrl ? (
            <Button variant="ghost" size="sm" asChild>
              <a href={comp.figmaNodeUrl} target="_blank" rel="noreferrer">
                <span>Figma 节点</span>
                <DsIcon name="arrow-up-right" size="sm" />
              </a>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="p-6">
        <ComponentLivePreview componentId={comp.id} />
      </div>
    </article>
  );
}

export function DesignSystemOverviewView({
  catalog,
  visibleComponents,
  visibleBlocks,
  visibleIcons,
  syncedComponentCount,
  syncedBlockCount,
  syncedIconCount,
  filter,
  searchQuery,
  darkPreviewEnabled,
  copiedIconName,
  onFilterChange,
  onSearchChange,
  onToggleDarkPreview,
  onCopyIconSnippet,
  onResetFilters,
}: DesignSystemOverviewViewProps) {
  const syncedTimeText = catalog.syncedAt
    ? new Date(catalog.syncedAt).toLocaleString("zh-CN", {
        hour12: false,
      })
    : "尚未拉取";

  return (
    <div className={darkPreviewEnabled ? "dark" : "light"}>
      <div className="min-h-dvh bg-background text-foreground transition-colors duration-200">
        <Toaster />

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
          <header className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <DsIcon name="layers" size="sm" className="text-primary" />
                <span>
                  Figma 原型总 Frame：{catalog.prototypeFrameName}
                  {catalog.prototypeFrameId
                    ? ` (${catalog.prototypeFrameId})`
                    : ""}
                </span>
                <span>·</span>
                <span>最近同步：{syncedTimeText}</span>
              </div>

              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                设计系统组件总览（Figma 1:1 镜像）
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                集中展示与 Figma「设计原型组件」对应的全部 Tokens、Icons 与{" "}
                {catalog.components.length} 个 @landing-page/design-system
                基础组件。修改 Figma 后运行 nr figma:pull
                即可在此页直接核对效果。
              </p>
            </div>

            {catalog.prototypeFrameUrl ? (
              <Button variant="outline" size="sm" asChild className="shrink-0">
                <a
                  href={catalog.prototypeFrameUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>打开 Figma 原型总 Frame</span>
                  <DsIcon name="external-link" size="sm" />
                </a>
              </Button>
            ) : null}
          </header>

          <section className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="flex flex-col gap-1 p-4">
              <span className="text-xs text-muted-foreground">
                原子组件（Atoms）
              </span>
              <span className="text-xl font-semibold tabular-nums text-foreground">
                {syncedComponentCount} / {catalog.components.length}
              </span>
            </div>
            <div className="flex flex-col gap-1 p-4">
              <span className="text-xs text-muted-foreground">
                组合块（Blocks）
              </span>
              <span className="text-xl font-semibold tabular-nums text-foreground">
                {syncedBlockCount} / {catalog.blocks.length}
              </span>
            </div>
            <div className="flex flex-col gap-1 p-4">
              <span className="text-xs text-muted-foreground">
                Figma 同步 Icons
              </span>
              <span className="text-xl font-semibold tabular-nums text-foreground">
                {syncedIconCount} / {catalog.icons.length}
              </span>
            </div>
            <div className="flex flex-col gap-1 p-4">
              <span className="text-xs text-muted-foreground">
                同步 Tokens（Light / Dark）
              </span>
              <span className="text-xl font-semibold tabular-nums text-foreground">
                {catalog.lightTokens.length} / {catalog.darkTokens.length}
              </span>
            </div>
          </section>

          <section className="sticky top-0 z-20 flex flex-col gap-3 rounded-xl border border-border bg-card/95 p-4 backdrop-blur">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-2.5">
                  <Switch
                    id="toggle-dark-preview"
                    checked={darkPreviewEnabled}
                    onCheckedChange={onToggleDarkPreview}
                  />
                  <label
                    htmlFor="toggle-dark-preview"
                    className="cursor-pointer text-xs font-medium text-foreground"
                  >
                    暗色画布预览（100% Figma 色彩直控）
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <SearchInput
                  containerClassName="w-full sm:w-64"
                  className="h-8 text-xs"
                  placeholder="筛选原子、组合块或图标..."
                  value={searchQuery}
                  onValueChange={onSearchChange}
                />

                <div className="flex items-center gap-1">
                  {FILTER_OPTIONS.map((option) => (
                    <Button
                      key={option.value}
                      variant={filter === option.value ? "default" : "ghost"}
                      size="sm"
                      onClick={() => onFilterChange(option.value)}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3 text-xs">
              <a
                href="#section-tokens"
                className="rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Tokens
              </a>
              <a
                href="#section-icons"
                className="rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Icons
              </a>
              <a
                href="#section-components"
                className="rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Atoms
              </a>
              <a
                href="#section-blocks"
                className="rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Blocks
              </a>
              <span className="text-border">|</span>
              {visibleComponents.map((comp) => (
                <a
                  key={comp.id}
                  href={`#comp-${comp.id}`}
                  className="rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {comp.exportName}
                </a>
              ))}
            </nav>
          </section>

          <section id="section-tokens" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between border-b border-border pb-2">
              <h2 className="text-lg font-semibold text-foreground">
                1. Tokens（预设语义色板 + 组件几何变量）
              </h2>
              <span className="text-xs text-muted-foreground">
                packages/design-system/figma/tokens.json
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <TokenSwatchGrid
                title="Light 预设色板"
                tokens={catalog.lightTokens.filter(
                  (t) => !t.name.startsWith("ds-") && t.name !== "radius",
                )}
              />
              <TokenSwatchGrid
                title="Dark 预设色板"
                tokens={catalog.darkTokens.filter(
                  (t) => !t.name.startsWith("ds-") && t.name !== "radius",
                )}
                darkScope
              />
            </div>

            <ComponentTokenSpecGrid
              tokens={catalog.lightTokens.filter(
                (t) => t.name.startsWith("ds-") || t.name === "radius",
              )}
            />
          </section>

          <section id="section-icons" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between border-b border-border pb-2">
              <h2 className="text-lg font-semibold text-foreground">
                2. Icons（DsIcon 矢量图标库）
              </h2>
              <span className="text-xs text-muted-foreground">
                点击图标即可复制 &lt;DsIcon /&gt; 代码片段
              </span>
            </div>

            {visibleIcons.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                当前筛选条件下无匹配图标。
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {visibleIcons.map((icon) => (
                  <Button
                    key={icon.name}
                    variant="outline"
                    className="h-auto flex-col gap-2 rounded-xl px-3 py-4"
                    onClick={() => onCopyIconSnippet(icon.name)}
                  >
                    <DsIcon name={icon.name} size="lg" />
                    <span className="w-full truncate text-center text-xs font-medium">
                      {copiedIconName === icon.name ? "已复制" : icon.name}
                    </span>
                    <Tag size="compact">
                      {icon.syncedFromFigma ? "Figma" : "本地"}
                    </Tag>
                  </Button>
                ))}
              </div>
            )}
          </section>

          <section id="section-components" className="flex flex-col gap-6">
            <div className="flex items-baseline justify-between border-b border-border pb-2">
              <h2 className="text-lg font-semibold text-foreground">
                3. 原子组件原型（Atoms · {visibleComponents.length}）
              </h2>
              <span className="text-xs text-muted-foreground">
                @landing-page/design-system · 不可再拆分的基础原语
              </span>
            </div>

            {visibleComponents.length === 0 ? (
              <EmptyState
                icon="search"
                title="没有匹配当前筛选条件的原子组件"
                action={
                  <Button variant="outline" size="sm" onClick={onResetFilters}>
                    重置筛选
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col gap-6">
                {visibleComponents.map((comp) => (
                  <CatalogComponentCard key={comp.id} comp={comp} />
                ))}
              </div>
            )}
          </section>

          <section id="section-blocks" className="flex flex-col gap-6">
            <div className="flex items-baseline justify-between border-b border-border pb-2">
              <h2 className="text-lg font-semibold text-foreground">
                4. 组合块原型（Blocks · {visibleBlocks.length}）
              </h2>
              <span className="text-xs text-muted-foreground">
                Figma Blocks 区域 · 基于 Atoms 拼装的通用组合块
              </span>
            </div>

            {visibleBlocks.length === 0 ? (
              <EmptyState
                icon="layers"
                title="没有匹配当前筛选条件的组合块"
                action={
                  <Button variant="outline" size="sm" onClick={onResetFilters}>
                    重置筛选
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col gap-6">
                {visibleBlocks.map((block) => (
                  <CatalogComponentCard key={block.id} comp={block} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
