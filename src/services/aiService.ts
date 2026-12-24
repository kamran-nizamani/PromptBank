import { authenticatedFetch } from "./authenticatedFetch";

type Analysis = { total: number; clarity: number; specificity: number; structure: number; feedback: string };

async function requestAI<T>(operation: string, body: Record<string, string>): Promise<T> {
  const response = await authenticatedFetch(`/api/ai/${operation}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const messages: Record<number, string> = {
      400: "Check your prompt text and length.",
      401: "Sign in to use AI.",
      429: "AI usage limit reached. Try again later.",
      503: "AI is not enabled on this server.",
    };
    throw new Error(messages[response.status] ?? "AI request failed. Try again later.");
  }
  return response.json();
}

export async function generateAIPrompt(topic: string, context = "") {
  return (await requestAI<{ text: string }>("generate", { topic, context })).text;
}

export function analyzePrompt(content: string) {
  return requestAI<Analysis>("analyze", { content });
}

export async function refinePrompt(content: string, instruction: string) {
  return (await requestAI<{ text: string }>("refine", { content, instruction })).text;
}
