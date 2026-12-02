import {
  Aperture,
  Feather,
  Languages,
  type LucideIcon,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

export type WritingSkillScope = "chapter" | "rewrite" | "plot";

export type WritingSkill = {
  id: string;
  name: string;
  icon: LucideIcon;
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

/** 全部启用技法的 instructions 合计上限（字符）。 */
export const maxWritingSkillsCharacters = 1100;

export const writingSkills: WritingSkill[] = [
  {
    id: "scene-driven",
    name: "场景驱动",
    icon: Aperture,
    description: "用具体场景、动作和感官推进，少写总结式旁白。",
    appliesTo: ["chapter", "rewrite", "plot"],
    instructions:
      "优先用可感知的场景、动作与物件变化推进情节；少用抽象总结、情绪标签和作者旁白点题。一段里先写清人物在做什么、环境有何变化，再写反应。",
  },
  {
    id: "dialogue-first",
    name: "对白优先",
    icon: MessageSquareText,
    description: "信息差与潜台词走对白，避免作者替角色点破。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "关键信息、立场冲突和潜台词尽量通过对白与对话中的动作传递；不要用旁白替角色说出他们未说破的意图。对白保持身份口吻差异，避免轮流长篇解说。",
  },
  {
    id: "chapter-hook",
    name: "章末钩子",
    icon: Sparkles,
    description: "章末停在未决情境，不作总结或预告下一章。",
    appliesTo: ["chapter"],
    instructions:
      "章末停在具体未决的动作、对白或发现上，留出下一步压力；禁止章末总结、主题升华、预告下一章或空泛收束句。",
  },
  {
    id: "prose-imagery",
    name: "意象与余韵",
    icon: Feather,
    description: "偏散文：以感官意象与氛围收束，少硬推情节。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "以可感的物象、光影、气味与声音承载情绪，让氛围自然流转；少用情节硬推和结论式旁白。段末留一点未说尽的余味，避免主题升华、口号收束或抒情套话堆砌。",
  },
  {
    id: "bilingual-preserve",
    name: "双语保真",
    icon: Languages,
    description: "扩写/润色时保留原文双语排版与对应关系，不压成单语。",
    appliesTo: ["chapter", "rewrite", "plot"],
    instructions:
      "若原文已是双语或多语对照（如中英逐段/逐句、左右栏、原文+译文），扩写、润色、粘合时必须保留同一排版与语种对应：每种语言都写到位，不合并成单语，不删某一侧，不把双语压成规范简体中文。新增内容也按原文对照方式同步写出；仅当作者明确要求改为单语时才可放弃对照。",
  },
  {
    id: "psychological-depth",
    name: "心理刻画",
    icon: Sparkles,
    description: "让欲望、顾虑与自我辩解影响人物的选择，写出可信的内心冲突。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "从人物已有的经历、关系和当下处境推导反应。抓住关键时刻，让欲望和顾虑同时影响人物如何注意、误读或避开某件事，再用这些反应推动选择。用符合人物习惯的动作、停顿、潜台词或短促的内心独白表现变化，给读者留出推断空间。让态度变化有触发点和过渡，少用情绪标签与模板化的身体反应。遵守叙述视角，只写视角人物能感知或推断的心理，保持既定事件和修改范围。",
  },
  {
    id: "narrative-pacing",
    name: "叙事节奏",
    icon: Sparkles,
    description: "压缩重复与过渡，在关键抉择、冲突和转折处展开描写。",
    appliesTo: ["chapter", "rewrite", "plot"],
    instructions:
      "按情节变化分配篇幅。重复信息、例行行动和无变化的过渡可一笔带过，保留读者理解下一幕所需的因果与线索。用前一事件造成的结果引出下一步行动，避免按时间逐件罗列。在关键抉择、冲突升级或关系转折处放慢，用具体动作、对白、感官细节和视角人物的反应写清压力怎样累积、选择如何发生、后果如何落下。细节要加深情境或人物。润色或整理时遵守选定范围与既定剧情。",
  },
  {
    id: "desire-tension",
    name: "情欲张力",
    icon: Sparkles,
    description:
      "性欲与情节禁忌交织，并从形体、外貌、穿着写出女性之美，避免动作清单式黄文。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "性欲是最复杂的欲望，须与情节设定交织：第一次、出轨、见色起意、欲拒还迎、NTR、乱伦、露出等情境决定羞耻、禁忌、征服或不安如何扭曲触碰与自我说服。身体反应来自饥饿、孤独、愧疚与自欺，不跟器官与体位流水账。写女性之美从形体曲线、五官神态、衣料剪裁与穿脱间的暴露推进欲望。放慢越界瞬间；感官服务情绪与关系；高潮与事后落到具体情绪与物件，让人性裂缝比动作更锋利。",
  },
  {
    id: "vulgar-contrast",
    name: "反差脏话",
    icon: Sparkles,
    description:
      "人前温文、私下粗口；粗暴色情词与方言可自由发挥，不限示例词库。",
    appliesTo: ["chapter", "rewrite"],
    instructions:
      "亲密场面写出口是心非的反差：公开可温文尔雅，私下两人却爱用极粗暴的色情脏话互相挑逗、命令或乞求。不局限于常见黄词，可按人物与情境自由发明、混用方言土话；示例词只标尺度。脏话随兴奋加深并贴合身份；勿文雅旁白硬塞脏词，也勿无节制堆砌。让脏话推动羞耻、兴奋与权力感。",
  },
];

const skillById = new Map(writingSkills.map((skill) => [skill.id, skill]));

export function normalizeSkillIds(ids: string[] | undefined) {
  if (!ids?.length) return [];
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of ids) {
    if (!skillById.has(id) || seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  return next;
}

export function selectedWritingSkillIds(ids: string[] | undefined) {
  return ids === undefined
    ? writingSkills
        .filter((skill) => skill.default_selected)
        .map(({ id }) => id)
    : normalizeSkillIds(ids);
}

export function writingSkillIdsForScope(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  const scopes = new Set(Array.isArray(scope) ? scope : [scope]);
  return selectedWritingSkillIds(ids).filter((id) => {
    const skill = skillById.get(id);
    return skill?.appliesTo.some((item) => scopes.has(item));
  });
}

export function resolveWritingSkills(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
): WritingSkillPayload[] {
  const selected: WritingSkillPayload[] = [];
  let used = 0;
  for (const id of writingSkillIdsForScope(ids, scope)) {
    const skill = skillById.get(id);
    if (!skill) continue;
    const next = used + skill.instructions.length;
    if (next > maxWritingSkillsCharacters) break;
    selected.push({ id: skill.id, instructions: skill.instructions });
    used = next;
  }
  return selected;
}

export function resolveWritingSkillCatalog(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
): WritingSkillCatalogItem[] {
  return writingSkillIdsForScope(ids, scope).flatMap((id) => {
    const skill = skillById.get(id);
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
) {
  const skills = resolveWritingSkills(ids, scope);
  return skills.length ? { skills } : {};
}

/** 写入 prompt 的技法目录，取本轮任务范围内已选中的技法。 */
export function writingSkillCatalogField(
  ids: string[] | undefined,
  scope: WritingSkillScope | WritingSkillScope[],
) {
  const skillCatalog = resolveWritingSkillCatalog(ids, scope);
  return skillCatalog.length ? { skillCatalog } : {};
}
