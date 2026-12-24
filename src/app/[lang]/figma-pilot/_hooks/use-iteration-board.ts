"use client";

import { useCallback, useEffect, useState } from "react";
import {
  advanceIterationTaskStage,
  createIterationTaskRecord,
  fetchInitialIterationTasks,
  STRESS_TEST_TASKS,
} from "../_services/iteration-service";
import type {
  CreateIterationInput,
  IterationBoardViewProps,
  IterationStage,
  IterationSummary,
  IterationTask,
  PreviewScenario,
} from "../_types";

function computeSummary(items: IterationTask[]): IterationSummary {
  if (items.length === 0) {
    return {
      totalCount: 0,
      avgTokenCoverage: 0,
      avgUiReviewRounds: 0,
    };
  }

  const totalCoverage = items.reduce(
    (sum, item) => sum + item.tokenCoverage,
    0,
  );
  const totalRounds = items.reduce((sum, item) => sum + item.uiReviewRounds, 0);

  return {
    totalCount: items.length,
    avgTokenCoverage: Math.round(totalCoverage / items.length),
    avgUiReviewRounds: Number((totalRounds / items.length).toFixed(1)),
  };
}

export function useIterationBoard(): IterationBoardViewProps {
  const [tasks, setTasks] = useState<IterationTask[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<IterationStage | "all">("all");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isAdvancingId, setIsAdvancingId] = useState<string | null>(null);
  const [figmaTokensEnabled, setFigmaTokensEnabled] = useState(true);
  const [previewScenario, setPreviewScenario] =
    useState<PreviewScenario>("live");

  const loadTasks = useCallback(async () => {
    setIsFetching(true);
    setFetchError(null);
    try {
      const data = await fetchInitialIterationTasks();
      setTasks(data);
    } catch {
      setFetchError("加载试点任务失败，请检查数据源后重试。");
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const activeSourceItems =
    previewScenario === "stress"
      ? STRESS_TEST_TASKS
      : previewScenario === "empty"
        ? []
        : tasks;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredItems = activeSourceItems.filter((item) => {
    const matchesStage = stageFilter === "all" || item.stage === stageFilter;
    const matchesQuery =
      normalizedQuery.length === 0 ||
      item.title.toLowerCase().includes(normalizedQuery) ||
      item.moduleName.toLowerCase().includes(normalizedQuery) ||
      item.owner.toLowerCase().includes(normalizedQuery) ||
      item.id.toLowerCase().includes(normalizedQuery);
    return matchesStage && matchesQuery;
  });

  const isLoading =
    previewScenario === "loading" || (previewScenario === "live" && isFetching);

  const errorMessage =
    previewScenario === "error"
      ? "模拟异常态：Figma 节点同步服务暂时不可达（503），请点击重试恢复。"
      : previewScenario === "live"
        ? fetchError
        : null;

  const selectedTask =
    activeSourceItems.find((item) => item.id === selectedTaskId) ?? null;

  const handleAdvanceStage = useCallback(
    async (taskId: string) => {
      const target = tasks.find((item) => item.id === taskId);
      if (!target) return;
      setIsAdvancingId(taskId);
      try {
        const updated = await advanceIterationTaskStage(target);
        setTasks((prev) =>
          prev.map((item) => (item.id === taskId ? updated : item)),
        );
      } finally {
        setIsAdvancingId(null);
      }
    },
    [tasks],
  );

  const handleCreateTask = useCallback(
    async (input: CreateIterationInput) => {
      if (!input.title.trim()) return;
      setIsCreating(true);
      try {
        const created = await createIterationTaskRecord(input, tasks.length);
        setTasks((prev) => [created, ...prev]);
        setPreviewScenario("live");
        setIsCreateOpen(false);
      } finally {
        setIsCreating(false);
      }
    },
    [tasks.length],
  );

  const handleRetry = useCallback(() => {
    setPreviewScenario("live");
    void loadTasks();
  }, [loadTasks]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setStageFilter("all");
    if (previewScenario === "empty") {
      setPreviewScenario("live");
    }
  }, [previewScenario]);

  return {
    items: filteredItems,
    summary: computeSummary(filteredItems),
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
    onSearchChange: setSearchQuery,
    onStageFilterChange: setStageFilter,
    onSelectTask: setSelectedTaskId,
    onCloseDetail: () => setSelectedTaskId(null),
    onAdvanceStage: (taskId) => {
      void handleAdvanceStage(taskId);
    },
    onOpenCreate: () => setIsCreateOpen(true),
    onCloseCreate: () => setIsCreateOpen(false),
    onCreateTask: (input) => {
      void handleCreateTask(input);
    },
    onRetry: handleRetry,
    onResetFilters: handleResetFilters,
    onToggleFigmaTokens: setFigmaTokensEnabled,
    onPreviewScenarioChange: (scenario) => {
      setSelectedTaskId(null);
      setPreviewScenario(scenario);
    },
  };
}
