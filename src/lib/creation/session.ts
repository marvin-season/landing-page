import { createHash } from "node:crypto";
import type { CreationAgentPurpose } from "~/mastra-server/agents/creation-agents";
import type { CreationRoom } from "./model";

export function creationSessionId(
  room: CreationRoom,
  purpose: CreationAgentPurpose,
  model: string,
  characterId?: string,
) {
  // Runs, messages and summaries change every turn; configuration changes start
  // a new cache identity. Hashing keeps private configuration out of headers.
  const hash = createHash("sha256")
    .update(
      JSON.stringify([
        room.ownerId,
        room.id,
        purpose,
        characterId ?? "",
        model,
        room.config,
      ]),
    )
    .digest("hex");
  return `world-${purpose}-${hash}`;
}
