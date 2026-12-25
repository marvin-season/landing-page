import type {
  AiProspectItem,
  FutureHorizonItem,
  PrincipleGroup,
  ProfileSignalItem,
} from "../_types";

export interface ProfileActionLink {
  href: string;
  label: string;
  variant: "default" | "outline";
  analyticsId: string;
}

export const profileContent = {
  eyebrow: "个人介绍 · AI 观察笔记",
  authorName: "Marvin",
  authorRole: "AI 应用工程师 / 产品建造者",
  headline:
    "AI 正在从「回答问题的窗口」，演变成「理解上下文并持续协作的工作环境」。",
  lead: "我是一名前端与 AI 应用工程师，长期在真实产品里打磨对话工作台、知识阅读与内容创作工具。相比追逐每天翻新的模型榜单，我更关心一个更本质的问题：当智能的边际成本不断下降，软件形态、个人能力边界和人类创造力会被重新塑造成什么样。",
  signals: [
    {
      label: "我是谁",
      value: "专注 Web 工程与 AI 交互落地的实践者",
    },
    {
      label: "当前关注",
      value: "Agent 工作流、上下文工程与可验证的人机协作界面",
    },
    {
      label: "核心判断",
      value: "模型会逐渐基础设施化，真正持久的价值在于场景定义与判断力",
    },
  ] satisfies ProfileSignalItem[],
  prospectsHeading: "对 AI 前景的认知",
  prospectsLead:
    "剥离短期喧嚣后，我认为这一轮技术浪潮里有四条最确定、也最值得长期押注的脉络。",
  prospects: [
    {
      index: "01",
      tag: "交互范式",
      title: "从「单轮问答」走向「常驻工作空间」",
      summary:
        "对话框只是 AI 的起点，不是终点。真正的生产力拐点，发生在 AI 能够读取上下文、调用工具、记住偏好并直接操作产物的时候。",
      detail:
        "过去我们把问题复制进聊天框，再把答案搬回文档或编辑器；下一代软件会把 AI 直接嵌进阅读、写作、检索与编码的现场，减少人的搬运成本，让协作连续发生。",
    },
    {
      index: "02",
      tag: "产品壁垒",
      title: "模型能力趋同后，胜负在于「任务拆解与体验设计」",
      summary:
        "基础模型正在像云计算一样快速商品化。单纯套壳调用 API 很难形成护城河，决定产品好不好用的，是对真实工作流的拆解精度。",
      detail:
        "好的 AI 产品不是把一个万能输入框丢给用户，而是明确什么时候该自动推进、什么时候该暂停确认、什么时候该展示依据，把不确定的模型输出包装成稳定可靠的结果。",
    },
    {
      index: "03",
      tag: "个体杠杆",
      title: "「一人团队」的边界被极大拓宽",
      summary:
        "AI 正在把设计、工程、写作与调研的门槛同时拉低。过去需要一个小团队才能启动的想法，现在一个人就能在几天内做出可运行原型。",
      detail:
        "这并不意味着专业能力失效，恰恰相反：具备跨领域理解力和系统思维的个体，会借助 AI 放大十倍执行力，让大量小众、高频、高度定制的个人软件变得成立。",
    },
    {
      index: "04",
      tag: "信任边界",
      title: "幻觉不会凭空消失，关键是「可验证」与「人在回路」",
      summary:
        "与其期待一个永远不出错的黑盒，不如从一开始就围绕可追溯、可对比、可回退来设计系统。",
      detail:
        "引用定位、差异对照、版本记录和人工确认，并不是过渡期的妥协，而是让 AI 真正进入严肃工作场景的前提。把最终判断权留给人，AI 才能放心放手去干脏活累活。",
    },
  ] satisfies AiProspectItem[],
  horizonsHeading: "对将来的看法",
  horizonsLead:
    "技术演进从来不是一夜切换，按时间尺度拆开来看，未来几年的变化路径其实很清晰。",
  horizons: [
    {
      id: "near",
      tabLabel: "近期 · 1–2 年",
      timeframe: "2026 — 2028",
      headline: "工程重心转向可靠性、上下文管理与 Agent 闭环",
      summary:
        "大家会从「惊叹模型能做什么」迅速切换到「它能不能稳定做对一百次」。工作流编排、评测验收与人机分工将成为日常标配。",
      shifts: [
        "开发者从逐行手写实现，转向定义规范、拆分任务与审查变更。",
        "垂直场景里会出现更多轻巧、顺手、上下文感知的专用 AI 工具，而不是单一超级入口。",
        "记忆、检索与本地/云端数据结合变得更自然，AI 开始真正理解你的长期项目背景。",
      ],
      signal: "关键词：可靠性 / 上下文工程 / 审阅式协作",
    },
    {
      id: "mid",
      tabLabel: "中期 · 3–5 年",
      timeframe: "2028 — 2031",
      headline: "个人数字系统成型，软件从「固定界面」走向「按意图编排」",
      summary:
        "每个认真工作的人都会沉淀出一套属于自己的知识库、工具集与多智能体协作方式，AI 不再只是外挂助手，而是个人认知系统的延伸。",
      shifts: [
        "跨文档、跨工具的长期任务可以异步推进，人只需在关键节点给出方向与反馈。",
        "大量通用 CRUD 界面会被弱化，界面开始围绕具体任务动态生成、按需呈现。",
        "创作、研究与软件构建之间的边界变模糊，每个人都能更直接地把想法转成作品。",
      ],
      signal: "关键词：个人知识系统 / 异步 Agent / 动态界面",
    },
    {
      id: "long",
      tabLabel: "远期 · 5 年以上",
      timeframe: "2031+",
      headline: "执行趋近零成本后，稀缺的是「审美、品味与提出好问题的能力」",
      summary:
        "当写代码、画原型、做总结都能被廉价且高质量地完成，真正区分人与人、作品与作品的，是背后的眼光、共情力与承担责任的意愿。",
      shifts: [
        "「能做出来」不再稀缺，「知道什么值得做、做到什么程度才算克制与准确」变得最值钱。",
        "人类不会退出舞台，而是从繁琐执行中解放出来，把精力投入到定义问题、建立信任与原创表达。",
        "长期来看，最好的技术会退到背景里，让人更专注于生活本身与真正重要的人和事。",
      ],
      signal: "关键词：判断力 / 审美与品味 / 责任归属",
    },
  ] satisfies FutureHorizonItem[],
  principlesHeading: "我如何面对这个变化",
  principlesLead:
    "对未来的判断最终要落到每天的行动里。下面是我目前坚持投入的方向，以及刻意保持的距离。",
  principles: [
    {
      icon: "sparkles",
      label: "持续投入",
      title: "用真实建造替代空谈",
      items: [
        "把 AI 融进自己每天都会用的工具里——对话工作台、文档知识库、长篇创作辅助，用真实高频使用来检验体验。",
        "坚持把复杂能力做简单，保留清晰的引用、差异对比与可回退路径，不牺牲确定性去换表面酷炫。",
        "保持一线动手能力，同时训练自己定义问题、设计边界与快速验证想法的能力。",
      ],
    },
    {
      icon: "triangle-alert",
      label: "保持警惕",
      title: "拒绝被焦虑与噱头牵着走",
      items: [
        "不为「看起来像 AI」堆砌浮夸动效或伪需求，如果传统交互更快更稳，就不强行套一层对话。",
        "不把核心思考外包给模型——AI 可以帮我加速推演与落地，但对逻辑、代码和文字的最终判断必须自己过手。",
        "不陷入盲目乐观或替代焦虑，把每一项新能力拆成具体场景去试、去用、去留存。",
      ],
    },
  ] satisfies PrincipleGroup[],
  closingQuote:
    "AI 不会替我们决定想成为什么样的人，但它会把每个人的好奇心与行动力，放大到前所未有的尺度。",
  closingNote:
    "如果你也对 AI 应用、人机交互或个人工具的未来感兴趣，欢迎直接体验我在这个站点里正在打磨的几个项目。",
  actions: [
    {
      href: "/agent",
      label: "进入对话工作台",
      variant: "default",
      analyticsId: "profile_to_agent",
    },
    {
      href: "/knowledge",
      label: "查看知识库实验",
      variant: "outline",
      analyticsId: "profile_to_knowledge",
    },
    {
      href: "/agent/creation",
      label: "体验 AI 创作",
      variant: "outline",
      analyticsId: "profile_to_creation",
    },
  ] satisfies ProfileActionLink[],
};
