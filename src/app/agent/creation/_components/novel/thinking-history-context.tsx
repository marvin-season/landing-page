"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Novel } from "./model";
import type { ChapterLineage, HistoryPlan } from "./novel-history-apply";

export type NovelHistoryWorkspace = {
  roomKey: string;
  book: Novel;
  lineage: ChapterLineage[];
  error: string;
  stage: (source: Novel, plan: HistoryPlan, question: string) => Promise<void>;
  restoreVersion?: (number: number) => Promise<void>;
  restoreVersionDisabled?: boolean;
};

const ThinkingHistoryContext = createContext<{
  workspace: NovelHistoryWorkspace | null;
  setWorkspace: (workspace: NovelHistoryWorkspace | null) => void;
} | null>(null);

export function NovelThinkingHistoryProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [workspace, setWorkspace] = useState<NovelHistoryWorkspace | null>(
    null,
  );
  // setWorkspace 稳定；不要把整个 {workspace,setWorkspace} 放进订阅方的 effect 依赖。
  const value = useMemo(() => ({ workspace, setWorkspace }), [workspace]);
  return (
    <ThinkingHistoryContext.Provider value={value}>
      {children}
    </ThinkingHistoryContext.Provider>
  );
}

/** NovelPanel 把当前作品的创作历史工作区上报给顶栏等入口。 */
export function usePublishThinkingHistory(workspace: NovelHistoryWorkspace) {
  const setWorkspace = useContext(ThinkingHistoryContext)?.setWorkspace;
  useEffect(() => {
    if (!setWorkspace) return;
    setWorkspace(workspace);
    return () => setWorkspace(null);
  }, [setWorkspace, workspace]);
}

export function useThinkingHistoryWorkspace() {
  return useContext(ThinkingHistoryContext)?.workspace ?? null;
}
