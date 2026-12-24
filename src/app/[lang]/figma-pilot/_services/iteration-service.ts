import type {
  CreateIterationInput,
  IterationStage,
  IterationTask,
} from "../_types";

const STAGE_ORDER: IterationStage[] = [
  "figma_design",
  "ai_generated",
  "logic_wired",
  "ready_for_qa",
];

const INITIAL_TASKS: IterationTask[] = [
  {
    id: "PLT-101",
    title: "设计系统 Semantic Tokens 与暗黑模式同步",
    moduleName: "design-system",
    owner: "Lin (Design)",
    stage: "ready_for_qa",
    priority: "high",
    figmaNodeUrl: "https://www.figma.com/design/pilot-ds/Tokens?node-id=101-12",
    tokenCoverage: 100,
    componentHits: 12,
    uiReviewRounds: 0,
    updatedAt: "10 分钟前",
    notes:
      "Figma Variables 调整后通过 nr figma:sync-tokens 一键生成 figma-pilot.generated.css，零手写样式覆盖。",
  },
  {
    id: "PLT-102",
    title: "迭代看板列表与筛选工具栏（Figma MCP 出码）",
    moduleName: "figma-pilot",
    owner: "Lin (Design)",
    stage: "logic_wired",
    priority: "high",
    figmaNodeUrl:
      "https://www.figma.com/design/pilot-ds/Iteration-Board?node-id=204-88",
    tokenCoverage: 98,
    componentHits: 9,
    uiReviewRounds: 0,
    updatedAt: "35 分钟前",
    notes:
      "全部采用 Auto Layout 与 @landing-page/design-system 组件映射生成，已接入 _hooks 与 _services。",
  },
  {
    id: "PLT-103",
    title: "任务详情抽屉与阶段流转确认面板",
    moduleName: "figma-pilot",
    owner: "Marvin (Eng)",
    stage: "ai_generated",
    priority: "medium",
    figmaNodeUrl:
      "https://www.figma.com/design/pilot-ds/Detail-Sheet?node-id=312-45",
    tokenCoverage: 96,
    componentHits: 6,
    uiReviewRounds: 1,
    updatedAt: "2 小时前",
    notes:
      "Sheet 视图已通过 nr pilot:check 边界校验，等待后端真实持久化接口替换本地模拟服务。",
  },
  {
    id: "PLT-104",
    title: "多端断点适配与极端长文本压力校验",
    moduleName: "figma-pilot",
    owner: "Chen (Design)",
    stage: "figma_design",
    priority: "low",
    figmaNodeUrl:
      "https://www.figma.com/design/pilot-ds/Responsive?node-id=418-19",
    tokenCoverage: 92,
    componentHits: 5,
    uiReviewRounds: 0,
    updatedAt: "昨天",
    notes:
      "正在 Figma 补充移动端单列 Auto Layout 规范，完成后直接增量刷新 _views/ 而不影响容器逻辑。",
  },
];

export const STRESS_TEST_TASKS: IterationTask[] = [
  {
    id: "STRESS-999999",
    title:
      "超长标题压测：面向跨团队多品牌设计系统的 Figma Variables 自动同步管道与零代码样式漂移实时门禁验证模块（v2.4.0-rc.12）",
    moduleName: "enterprise-design-system-token-synchronization-pipeline",
    owner: "Alexandria Montgomery-Chen (Lead Design Engineer)",
    stage: "ai_generated",
    priority: "high",
    figmaNodeUrl:
      "https://www.figma.com/design/very-long-file-key-for-stress-testing-wrapping-behavior/Enterprise-Design-System?node-id=998123-441298",
    tokenCoverage: 100,
    componentHits: 42,
    uiReviewRounds: 0,
    updatedAt: "2026-12-24 14:09:03",
    notes:
      "此条数据专门用于在验收阶段验证长中文、长英文标识符、超长 URL 以及多行描述文本在卡片与抽屉中是否会发生容器撑爆、按钮挤压或文字截断异常。",
  },
  {
    id: "STRESS-999998",
    title: "Zero-Friction Figma-to-React Continuous Regeneration Stress Case",
    moduleName: "multi-theme-tokenized-layout",
    owner: "Marvin",
    stage: "ready_for_qa",
    priority: "medium",
    figmaNodeUrl: "https://www.figma.com/design/pilot-ds/Stress?node-id=999-1",
    tokenCoverage: 95,
    componentHits: 18,
    uiReviewRounds: 1,
    updatedAt: "刚刚",
    notes: "用于验证不同长度卡片混排时的基线对齐与按钮操作区稳定性。",
  },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getNextIterationStage(
  stage: IterationStage,
): IterationStage | null {
  const index = STAGE_ORDER.indexOf(stage);
  if (index === -1 || index >= STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[index + 1];
}

export async function fetchInitialIterationTasks(): Promise<IterationTask[]> {
  await delay(80);
  return INITIAL_TASKS.map((item) => ({ ...item }));
}

export async function createIterationTaskRecord(
  input: CreateIterationInput,
  currentCount: number,
): Promise<IterationTask> {
  await delay(140);
  return {
    id: `PLT-${105 + currentCount}`,
    title: input.title.trim(),
    moduleName: input.moduleName.trim() || "figma-pilot",
    owner: input.owner.trim() || "Design Engineer",
    stage: "figma_design",
    priority: input.priority,
    figmaNodeUrl:
      input.figmaNodeUrl.trim() ||
      "https://www.figma.com/design/pilot-ds/New-Frame?node-id=1-1",
    tokenCoverage: 100,
    componentHits: 4,
    uiReviewRounds: 0,
    updatedAt: "刚刚",
    notes:
      input.notes.trim() ||
      "由试点工作台创建，待绑定 Figma 节点后通过 Figma MCP 一键生成视图代码。",
  };
}

export async function advanceIterationTaskStage(
  task: IterationTask,
): Promise<IterationTask> {
  await delay(100);
  const nextStage = getNextIterationStage(task.stage);
  if (!nextStage) return task;
  return {
    ...task,
    stage: nextStage,
    updatedAt: "刚刚",
  };
}
