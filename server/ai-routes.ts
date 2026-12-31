import express from "express";
import { GoogleGenAI, Type } from "@google/genai";
import { requireIdentity } from "./identity.ts";
import type { VerifyIdentity } from "./identity.ts";

type AiRequest =
  | { operation: "generate"; topic: string; context: string }
  | { operation: "analyze"; content: string }
  | { operation: "refine"; content: string; instruction: string };
export type AiProvider = (request: AiRequest) => Promise<string | undefined>;

const MAX_TEXT = 12_000;
const MAX_OUTPUT = 16_000;
const DAILY_USER_LIMIT = 10;
const DAILY_GLOBAL_LIMIT = 100;
const MAX_CONCURRENT = 2;

function field(value: unknown, max: number, optional = false): string | null {
  if (value === undefined && optional) return "";
  if (typeof value !== "string" || value.length > max) return null;
  const trimmed = value.trim();
  return trimmed || (optional ? "" : null);
}

function parseRequest(operation: string, value: unknown): AiRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const allowed = operation === "generate" ? ["topic", "context"] :
    operation === "analyze" ? ["content"] : ["content", "instruction"];
  if (Object.keys(body).some(key => !allowed.includes(key))) return null;
  if (operation === "generate") {
    const topic = field(body.topic, 1000);
    const context = field(body.context, 4000, true);
    return topic && context !== null ? { operation, topic, context } : null;
  }
  const content = field(body.content, MAX_TEXT);
  if (!content) return null;
  if (operation === "analyze") return { operation, content };
  if (operation === "refine") {
    const instruction = field(body.instruction, 2000);
    return instruction ? { operation, content, instruction } : null;
  }
  return null;
}

function parseResult(request: AiRequest, raw: string | undefined) {
  if (!raw?.trim() || raw.length > MAX_OUTPUT) throw new Error("Invalid AI response");
  if (request.operation !== "analyze") return { text: raw.trim() };
  const result = JSON.parse(raw);
  const scores = ["total", "clarity", "specificity", "structure"] as const;
  if (!result || scores.some(key => typeof result[key] !== "number" ||
    !Number.isFinite(result[key]) || result[key] < 0 || result[key] > 100) ||
    typeof result.feedback !== "string" || !result.feedback.trim() || result.feedback.length > 4000) {
    throw new Error("Invalid analysis");
  }
  return { total: result.total, clarity: result.clarity, specificity: result.specificity,
    structure: result.structure, feedback: result.feedback };
}

// Only a configured, explicitly enabled server may invoke the provider.
export function createGeminiProvider(key: string | undefined, enabled: boolean): AiProvider | undefined {
  if (!enabled || !key?.trim()) return undefined;
  const ai = new GoogleGenAI({ apiKey: key.trim(), vertexai: false,
    httpOptions: { timeout: 30_000, retryOptions: { attempts: 1 } } });
  return async request => {
    const contents = request.operation === "generate" ?
      `Create a professional AI prompt for: ${request.topic}. Context: ${request.context || "None"}. Return only the prompt text.` :
      request.operation === "refine" ?
        `Refine the prompt according to these instructions: ${request.instruction}. Original prompt: ${request.content}. Return only the improved prompt text.` :
        `Analyze the quality and effectiveness of this AI prompt: ${request.content}`;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", contents,
      config: request.operation === "analyze" ? {
        maxOutputTokens: 2048,
        systemInstruction: "Return a JSON object with scores (0-100) for total, clarity, specificity and structure, plus feedback string.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: { total: { type: Type.NUMBER }, clarity: { type: Type.NUMBER },
            specificity: { type: Type.NUMBER }, structure: { type: Type.NUMBER }, feedback: { type: Type.STRING } },
          required: ["total", "clarity", "specificity", "structure", "feedback"],
        },
      } : { maxOutputTokens: 2048 },
    });
    return response.text;
  };
}

export function createAiRouter(verify: VerifyIdentity, provider: AiProvider | undefined, now = Date.now) {
  const router = express.Router();
  // Process-local quotas: at most 100 charged attempts per UTC day and two concurrent calls.
  // The map cannot grow beyond the global quota. Failed calls are counted; no automatic retries.
  let day = -1;
  let total = 0;
  let active = 0;
  const perUser = new Map<string, number>();
  router.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  router.use(requireIdentity(verify));
  router.post("/:operation", async (req, res) => {
    const operation = req.params.operation;
    if (!["generate", "analyze", "refine"].includes(operation)) {
      return res.status(404).json({ error: "Unknown AI operation." });
    }
    const request = parseRequest(operation, req.body);
    if (!request) return res.status(400).json({ error: "Invalid AI request fields." });
    if (!provider) return res.status(503).json({ error: "AI is not enabled on this server." });

    const currentDay = Math.floor(now() / 86_400_000);
    if (currentDay > day) { day = currentDay; total = 0; perUser.clear(); }
    const uid = res.locals.userId as string;
    const used = perUser.get(uid) ?? 0;
    if (total >= DAILY_GLOBAL_LIMIT || used >= DAILY_USER_LIMIT || active >= MAX_CONCURRENT) {
      return res.status(429).json({ error: "AI usage limit reached. Try again later." });
    }
    total++;
    perUser.set(uid, used + 1);
    active++;
    try {
      res.json(parseResult(request, await provider(request)));
    } catch {
      // Provider failures may contain credentials, request text or upstream details.
      res.status(502).json({ error: "AI request failed. Try again later." });
    } finally {
      active--;
    }
  });
  router.use((_req, res) => res.status(404).json({ error: "Unknown AI operation." }));
  return router;
}
