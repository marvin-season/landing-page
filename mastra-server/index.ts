import { Mastra } from "@mastra/core/mastra";
import { PinoLogger } from "@mastra/loggers";
import {
  DefaultExporter,
  Observability,
  SensitiveDataFilter,
} from "@mastra/observability";
import { AgentConstant } from "~/mastra-server/constant";
import { storage } from "~/mastra-server/storage";
import { creationAgents } from "./agents/creation-agents";
import { generalAgent } from "./agents/general-agent";
import { knowledgeAgent } from "./agents/knowledge-agent";

export const mastra = new Mastra({
  agents: {
    [AgentConstant.GENERAL_AGENT]: generalAgent,
    [AgentConstant.KNOWLEDGE_AGENT]: knowledgeAgent,
    ...creationAgents,
  },
  storage,
  logger: new PinoLogger({
    name: "Mastra",
    level: "info",
  }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: "mastra",
        exporters: [
          new DefaultExporter(), // Persists traces to storage for Mastra Studio
        ],
        spanOutputProcessors: [
          new SensitiveDataFilter(), // Redacts sensitive data like passwords, tokens, keys
        ],
      },
    },
  }),
});
