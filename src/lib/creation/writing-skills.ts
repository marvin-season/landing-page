export type WritingSkillScope = "chapter" | "rewrite" | "plot";

export type WritingSkillDefinition = {
  id: string;
  name: string;
  description: string;
  appliesTo: WritingSkillScope[];
  default_selected?: boolean;
  instructions: string;
};

/** 注入 prompt 的技法片段；不含 name/description，控制上下文体积。 */
export type WritingSkillPayload = {
  id: string;
  instructions: string;
};

/** 供 Writer 自选挂载的技法目录（不含 instructions）。 */
export type WritingSkillCatalogItem = {
  id: string;
  name: string;
  description: string;
};

export const writingSkillDefinitions: WritingSkillDefinition[] = [
  {
    id: "immersive-continuity",
    name: "沉浸推进",
    description: "不跳戏；对白只据角色已知信息，叙事自然沉浸。",
    appliesTo: ["chapter", "rewrite", "plot"],
    default_selected: true,
    instructions:
      "沉浸式推进剧情，不跳戏：场景、时间与人物位置须连续可感，勿无过渡硬切、时空跳跃或省略关键过程。人物对白只能使用该角色此刻已掌握的信息，不得借对白泄露其未见、未闻、未推断出的内容；信息差通过各自已知范围自然碰撞。对白与叙事口吻自然，贴合身份与情境，避免解说腔、作者串场或轮流宣讲剧情。",
  },
  {
    id: "scene-driven",
    name: "场景驱动",
    description: "用具体场景、动作和感官推进，少写总结式旁白。",
    appliesTo: ["chapter", "rewrite", "plot"],
    instructions:
      "优先用可感知的场景、动作与物件变化推进情节；少用抽象总结、情绪标签和作者旁白点题。一段里先写清人物在做什么、环境有何变化，再写反应。",
  },
  {
    id: "dialogue-first",
    name: "对白优先",
    description: "信息差与潜台词走对白，避免作者替角色点破。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "关键信息、立场冲突和潜台词尽量通过对白与对话中的动作传递；不要用旁白替角色说出他们未说破的意图。对白保持身份口吻差异，避免轮流长篇解说。",
  },
  {
    id: "chapter-hook",
    name: "章末钩子",
    description: "章末停在未决情境，不作总结或预告下一章。",
    appliesTo: ["chapter"],
    instructions:
      "章末停在具体未决的动作、对白或发现上，留出下一步压力；禁止章末总结、主题升华、预告下一章或空泛收束句。",
  },
  {
    id: "prose-imagery",
    name: "意象与余韵",
    description: "偏散文：以感官意象与氛围收束，少硬推情节。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "以可感的物象、光影、气味与声音承载情绪，让氛围自然流转；少用情节硬推和结论式旁白。段末留一点未说尽的余味，避免主题升华、口号收束或抒情套话堆砌。",
  },
  {
    id: "bilingual-preserve",
    name: "双语保真",
    description: "扩写/润色时保留原文双语排版与对应关系，不压成单语。",
    appliesTo: ["chapter", "rewrite", "plot"],
    instructions:
      "若原文已是双语或多语对照（如中英逐段/逐句、左右栏、原文+译文），扩写、润色、粘合时必须保留同一排版与语种对应：每种语言都写到位，不合并成单语，不删某一侧，不把双语压成规范简体中文。新增内容也按原文对照方式同步写出；仅当作者明确要求改为单语时才可放弃对照。",
  },
  {
    id: "psychological-depth",
    name: "心理刻画",
    description: "写出欲望与顾虑的拉扯，让心理变化有触发并推动选择。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "从人物经历、关系与处境推导反应。关键时刻让欲望、顾虑与自我辩解同时影响注意、误读与回避，再用反应推动选择。写情欲时交代身体饥渴如何与道德顾虑拉扯，态度变化须有触发与过渡。用习惯性动作、停顿、潜台词或短促内心独白表现，少用情绪标签与模板生理反应。遵守叙述视角，保持既定事件与修改范围。",
  },
  {
    id: "narrative-pacing",
    name: "叙事节奏",
    description: "压缩无信息过渡；关键转折与关键性爱按人物心理留足篇幅。",
    appliesTo: ["chapter", "rewrite", "plot"],
    instructions:
      "按情节变化分配篇幅。无信息增量的重复与例行过渡可压缩；关键抉择、冲突升级与关系转折须展开。情欲戏按人物当下心理分配：慢热写清拉扯，饥渴写清冲动如何压过克制；第一次、破戒、久别重逢等关键性爱勿一笔带过，须留足细节与心理。用前事结果引出下一步；润色时遵守选定范围与既定剧情。",
  },
  {
    id: "desire-tension",
    name: "情欲张力",
    description: "按人物心理定节奏；关键性爱展开细节与心理，优雅中带着粗暴。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "情欲节奏由人物关系与当下心理决定，不套固定流程：初识或试探宜慢热；久别重逢、互相馋着或情绪决堤时可一触即发甚至粗暴开场。行为须从人物此刻的欲望、克制、羞耻与占有欲自发长出，写清为何忍不住或为何还在忍。第一次、破戒、久别重逢、权力翻转等关键性爱不可一笔带过，须从微动作、感官、心理与关系张力多角度慢慢展开；笔触保持优雅克制，力道与脏词可粗暴，形成优雅中带着粗暴的质感。用细节代替抽插次数与体位清单，勿用时间跳跃塞满姿势。性欲与禁忌情境交织；女性之美从形体、神态、衣料暴露写出；高潮与事后落到具体情绪与物件。",
  },
  {
    id: "vulgar-contrast",
    name: "反差脏话",
    description:
      "人前温文、私下粗口；粗暴色情词与方言可自由发挥，不限示例词库。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "亲密场面写出口是心非的反差：公开可温文尔雅，私下两人却爱用极粗暴的色情脏话互相挑逗、命令或乞求。不局限于常见黄词，可按人物与情境自由发明、混用方言土话；示例词只标尺度。脏话随兴奋加深并贴合身份；勿文雅旁白硬塞脏词，也勿无节制堆砌。让脏话推动羞耻、兴奋与权力感。",
  },
  {
    id: "r-plus",
    name: "R+",
    description: "中式色情小说笔法：雅俗对照、半遮半露、物象与伦理张力。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "按中式色情小说笔法写。雅俗对照：叙述与意象可含蓄古典，对白与肉欲高潮处可直白粗暴，先半遮半露再撕破。用中式物象与场合承载欲望（灯影、帘幕、雨声、酒气、脂粉、衣料钗环，以及出租屋、酒店、邻里厨房等），少空喊情绪。身体与欢好优先写触感、温度、气味、声音与人物反应；古典词（云雨、春潮等）点到即止，须落到具体动作与心理，忌堆砌陈词。伦理与面子（婚外、邻里、长幼、师生等）扭曲触碰与自我说服。关键场次从细节、心理、权力感多角度慢写，笔触优雅中带着粗暴；事后落到心虚、余温与具体物件，让人情裂缝比动作更锋利。",
  },
  {
    id: "de-ai",
    name: "去AI味",
    description: "去掉剧情说明腔、情绪标签和口号收束，写成有现场的正文。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "把正文写成现场，不写成剧情说明。少用「她意识到」「他明白了」「这让他感到」代替反应；情绪落在动作、停顿、误判和选择上。对白不互相汇报双方已知的信息，不轮流解说剧情。核心转折要有触发、尝试、阻碍和余波，人物先做一件具体的事，失败一次再推进。删掉翻译腔、总结腔、主题口号、机械排比和空泛章末预告。保留原有人物、视角、时间线和既定事件。",
  },
];

const builtinSkillById = new Map(
  writingSkillDefinitions.map((skill) => [skill.id, skill]),
);

function skillLookup(extraSkills?: readonly WritingSkillDefinition[]) {
  if (!extraSkills?.length) return builtinSkillById;
  const map = new Map(builtinSkillById);
  for (const skill of extraSkills) {
    if (!map.has(skill.id)) map.set(skill.id, skill);
  }
  return map;
}

export function normalizeSkillIds(
  ids: string[] | undefined,
  extraSkills?: readonly WritingSkillDefinition[],
) {
  if (!ids?.length) return [];
  const lookup = skillLookup(extraSkills);
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of ids) {
    if (!lookup.has(id) || seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  return next;
}

export function selectedWritingSkillIds(
  ids: string[] | undefined,
  extraSkills?: readonly WritingSkillDefinition[],
) {
  return ids === undefined
    ? writingSkillDefinitions
        .filter((skill) => skill.default_selected)
        .map(({ id }) => id)
    : normalizeSkillIds(ids, extraSkills);
}

export function writingSkillIdsForScope(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
  extraSkills?: readonly WritingSkillDefinition[],
) {
  const lookup = skillLookup(extraSkills);
  const scopes = new Set(Array.isArray(scope) ? scope : [scope]);
  return selectedWritingSkillIds(ids, extraSkills).filter((id) => {
    const skill = lookup.get(id);
    return skill?.appliesTo.some((item) => scopes.has(item));
  });
}

export function resolveWritingSkills(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
  extraSkills?: readonly WritingSkillDefinition[],
): WritingSkillPayload[] {
  const lookup = skillLookup(extraSkills);
  return writingSkillIdsForScope(ids, scope, extraSkills).flatMap((id) => {
    const skill = lookup.get(id);
    if (!skill) return [];
    return [{ id: skill.id, instructions: skill.instructions }];
  });
}

export function resolveWritingSkillCatalog(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
  extraSkills?: readonly WritingSkillDefinition[],
): WritingSkillCatalogItem[] {
  const lookup = skillLookup(extraSkills);
  return writingSkillIdsForScope(ids, scope, extraSkills).flatMap((id) => {
    const skill = lookup.get(id);
    if (!skill) return [];
    return [
      {
        id: skill.id,
        name: skill.name,
        description: skill.description,
      },
    ];
  });
}

export function writingSkillsField(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
  extraSkills?: readonly WritingSkillDefinition[],
) {
  const skills = resolveWritingSkills(ids, scope, extraSkills);
  return skills.length ? { skills } : {};
}

/** 写入 prompt 的技法目录，取本轮任务范围内已选中的技法。 */
export function writingSkillCatalogField(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
  extraSkills?: readonly WritingSkillDefinition[],
) {
  const skillCatalog = resolveWritingSkillCatalog(ids, scope, extraSkills);
  return skillCatalog.length ? { skillCatalog } : {};
}
