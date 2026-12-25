"use client";

import type { DsIconName } from "@landing-page/design-system";
import { useCallback, useState } from "react";
import type {
  CatalogFilter,
  DesignSystemCatalogData,
  DesignSystemOverviewViewProps,
} from "../_types";

export function useCatalogView(
  catalog: DesignSystemCatalogData,
): DesignSystemOverviewViewProps {
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [darkPreviewEnabled, setDarkPreviewEnabled] = useState(false);
  const [copiedIconName, setCopiedIconName] = useState<DsIconName | null>(null);

  const query = searchQuery.trim().toLowerCase();

  const matchesItem = (item: DesignSystemCatalogData["components"][number]) => {
    const matchesFilter =
      filter === "all" ||
      (filter === "synced" && item.syncedFromFigma) ||
      (filter === "unlinked" && !item.syncedFromFigma);
    const matchesQuery =
      query.length === 0 ||
      item.exportName.toLowerCase().includes(query) ||
      item.figmaName.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query);
    return matchesFilter && matchesQuery;
  };

  const visibleComponents = catalog.components.filter(matchesItem);
  const visibleBlocks = catalog.blocks.filter(matchesItem);

  const visibleIcons = catalog.icons.filter((icon) => {
    const matchesFilter =
      filter === "all" ||
      (filter === "synced" && icon.syncedFromFigma) ||
      (filter === "unlinked" && !icon.syncedFromFigma);
    const matchesQuery =
      query.length === 0 || icon.name.toLowerCase().includes(query);
    return matchesFilter && matchesQuery;
  });

  const handleCopyIconSnippet = useCallback((name: DsIconName) => {
    const snippet = `<DsIcon name="${name}" size="md" />`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(snippet);
    }
    setCopiedIconName(name);
    setTimeout(() => {
      setCopiedIconName((current) => (current === name ? null : current));
    }, 1800);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilter("all");
    setSearchQuery("");
  }, []);

  return {
    catalog,
    visibleComponents,
    visibleBlocks,
    visibleIcons,
    syncedComponentCount: catalog.components.filter((c) => c.syncedFromFigma)
      .length,
    syncedBlockCount: catalog.blocks.filter((b) => b.syncedFromFigma).length,
    syncedIconCount: catalog.icons.filter((i) => i.syncedFromFigma).length,
    filter,
    searchQuery,
    darkPreviewEnabled,
    copiedIconName,
    onFilterChange: setFilter,
    onSearchChange: setSearchQuery,
    onToggleDarkPreview: setDarkPreviewEnabled,
    onCopyIconSnippet: handleCopyIconSnippet,
    onResetFilters: handleResetFilters,
  };
}
