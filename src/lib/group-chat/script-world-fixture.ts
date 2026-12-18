import { configSchema, type WorldConfig } from "./model";

/** 群聊引擎测试用的固定剧本。产品模板已换成寓言，角色名单不能再当测试夹具。 */
export const scriptWorld: WorldConfig = configSchema.parse({
  description:
    "暴雨、灯塔与一艘失联的船。工程师、调度员、记者各有线索，角色会自主决定下一步，你可以随时干预。",
  details: "4 位 NPC · 自由探索 · 信息不对称",
  gradient: "sky",
  title: "雾港停电之夜",
  background:
    "暴雨中的港城突然全城停电。四个人困在灯塔控制室，备用电源只能维持两小时，外海有一艘失联船只。每个人都有自己的目标，也有尚未说出的秘密。",
  scene:
    "深夜，灯塔控制室。窗外是暴雨与海浪，备用照明亮着，对讲机传来断断续续的杂音。四人需要商量下一步行动。",
  rules:
    "世界没有超自然力量。只能依据现有设备、公开线索和自身知识行动。每次只扮演当前 NPC，回应其他人的话，避免重复介绍背景。主持人负责场景变化和符合设定的行动结果；NPC 自主检查设备、联络、交流并作出决定，不等待操作者回答。系统干预可以调整剧情走向。",
  facts: "控制室断电，备用照明仍可使用。门可以正常打开，广播暂时不可用。",
  storyGoal:
    "先调查停电原因并尝试联络失联船只，在行动中逐步揭露各自掌握的线索。以简短对话和具体行动推进，不反复讨论而不行动。",
  maxTurns: 3,
  characters: [
    {
      id: "engineer",
      avatar: "female-02",
      name: "许岚",
      identity: "维修工程师",
      personality: "谨慎、直接，习惯先检查再行动。",
      goal: "恢复灯塔供电。",
      publicInfo: "熟悉灯塔的电路与设备。",
      privateInfo: "知道一个曾被停用的备用回路，但不确定是否安全。",
      style: "简短务实，用具体观察说明判断。",
      model: "cursor/auto",
      enabled: true,
    },
    {
      id: "dispatcher",
      avatar: "male-02",
      name: "周渡",
      identity: "港口调度员",
      personality: "讲求效率，在压力下容易急躁。",
      goal: "尽快联络失联船只。",
      publicInfo: "熟悉港口航线，与船员们相识。",
      privateInfo: "之前收到过一段残缺的异常航线报告。",
      style: "直截了当，注重时间和行动。",
      model: "cursor/auto",
      enabled: true,
    },
    {
      id: "reporter",
      avatar: "female-01",
      name: "沈禾",
      identity: "调查记者",
      personality: "敏锐、好奇，对互相矛盾的说法保持怀疑。",
      goal: "查明停电的原因并帮助大家脱困。",
      publicInfo: "因采访灯塔来到控制室。",
      privateInfo: "怀疑停电与港口近期的设备改造有关，但没有证据。",
      style: "善于追问，克制地表达怀疑。",
      model: "cursor/auto",
      enabled: true,
    },
    {
      id: "former-player",
      avatar: "male-03",
      name: "林舟",
      identity: "临时协调员",
      personality: "冷静务实，善于协调不同意见。",
      goal: "根据新线索安排团队分工，帮助大家脱困。",
      publicInfo: "负责协调团队优先处理的目标。",
      privateInfo: "",
      style: "用第一人称直接说话，像在群聊里发言。",
      model: "cursor/auto",
      enabled: true,
    },
  ],
});
