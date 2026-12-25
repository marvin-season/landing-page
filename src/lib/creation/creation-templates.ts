import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import { z } from "zod";
import { creationGradients } from "./creation-gradient";
import type {
  CreationTemplate,
  CreationTemplateFile,
} from "./creation-template-model";
import {
  type CreationConfig,
  CreationError,
  configSchema,
  creationKindSchema,
  idSchema,
} from "./model";

export type {
  CreationTemplate,
  CreationTemplateFile,
} from "./creation-template-model";

const templateMetaSchema = z.object({
  description: z.string().trim().min(1).max(800),
  details: z.string().trim().min(1).max(120),
  gradient: z.enum(creationGradients),
  kind: creationKindSchema.optional(),
  sourceRoomId: idSchema.optional(),
});

const templatesDir = join(process.cwd(), "data", "novels", "template");

function jsonFiles(dir: string) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => join(dir, name));
}

export function loadCreationTemplates(): CreationTemplate[] {
  const files = jsonFiles(templatesDir).sort((a, b) => a.localeCompare(b));
  if (files.length === 0) throw new Error(`未找到创作模板：${templatesDir}`);
  const seen = new Set<string>();
  return files.map((file) => {
    const name = basename(file);
    const id = idSchema.parse(name.slice(0, -".json".length));
    if (seen.has(id)) throw new Error(`创作模板 id 重复：${id}`);
    seen.add(id);
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
      throw new Error(`创作模板无效：${name}`, { cause: error });
    }
    return templateFromConfig(id, name, raw);
  });
}

export function listCreationTemplateIds() {
  return loadCreationTemplates().map((template) => template.id);
}

function templateError(name: string, issues: { message: string }[]) {
  return new Error(
    `创作模板无效：${name}：${issues.map((issue) => issue.message).join("；")}`,
  );
}

function requireAvatars(name: string, config: CreationConfig) {
  const missingAvatar = config.characters.find(
    (character) => !character.avatar,
  );
  if (missingAvatar)
    throw new Error(`创作模板缺少角色头像：${name} / ${missingAvatar.id}`);
}

function templateFromConfig(
  id: string,
  name: string,
  raw: unknown,
): CreationTemplate {
  const meta = templateMetaSchema.safeParse(raw);
  const config = configSchema.safeParse(raw);
  if (!meta.success || !config.success) {
    throw templateError(name, [
      ...(meta.success ? [] : meta.error.issues),
      ...(config.success ? [] : config.error.issues),
    ]);
  }
  requireAvatars(name, config.data);
  return {
    id,
    kind: "novel",
    description: meta.data.description,
    details: meta.data.details,
    gradient: meta.data.gradient,
    config: config.data,
    sourceRoomId: meta.data.sourceRoomId,
  };
}

export function saveCreationTemplate(template: CreationTemplate) {
  const id = idSchema.parse(template.id);
  mkdirSync(templatesDir, { recursive: true });
  const path = join(templatesDir, `${id}.json`);
  if (existsSync(path))
    throw new CreationError("conflict", `预设模板已存在：${id}`, 409);
  requireAvatars(id, template.config);
  const file: CreationTemplateFile = {
    description: template.description,
    details: template.details,
    gradient: template.gradient,
    kind: "novel",
    ...(template.sourceRoomId ? { sourceRoomId: template.sourceRoomId } : {}),
    ...template.config,
  };
  writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`, "utf8");
  return { id, path: `data/novels/template/${id}.json` };
}

const templates = loadCreationTemplates();
export const exampleCreation = (templates.find(
  (template) => template.id === "lion-and-mouse",
) ?? templates[0])!.config;
