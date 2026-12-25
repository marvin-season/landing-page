import { CreationError } from "./model";

export function stripJsonFence(text: string) {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

export function parseModelJson(
  rawText: string,
  errorCode: string,
  errorMessage: string,
): unknown {
  try {
    return JSON.parse(stripJsonFence(rawText));
  } catch {
    throw new CreationError(errorCode, errorMessage, 502);
  }
}
