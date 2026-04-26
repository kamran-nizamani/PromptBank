import { GoogleGenAI, Type } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

function getAI() {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is missing. Please ensure you are in the AI Studio environment.");
    }
    aiInstance = new GoogleGenAI({ apiKey: key });
  }
  return aiInstance;
}

export async function generateAIPrompt(topic: string, context?: string) {
  try {
    const ai = getAI();
    const prompt = `Create a highly effective and expert-level AI prompt for: ${topic}. 
    Context provided: ${context || "None"}. 
    The response should be structured, use advanced techniques like chain-of-thought or few-shot where appropriate, and be ready for professional use. Return ONLY the prompt text.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    if (!response.text) throw new Error("No response from AI");
    return response.text.trim();
  } catch (error) {
    console.error("AI Generation Error:", error);
    throw error;
  }
}

export async function analyzePrompt(content: string) {
  try {
    const ai = getAI();
    const prompt = `Analyze the following AI prompt for quality and effectiveness. 
    Content: "${content}"`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: "Analyze the prompt and return a JSON object with scores (0-100) for total, clarity, specificity, and structure, plus feedback string.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            total: { type: Type.NUMBER },
            clarity: { type: Type.NUMBER },
            specificity: { type: Type.NUMBER },
            structure: { type: Type.NUMBER },
            feedback: { type: Type.STRING }
          },
          required: ["total", "clarity", "specificity", "structure", "feedback"]
        }
      }
    });

    if (!response.text) return null;
    return JSON.parse(response.text);
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return null;
  }
}

export async function refinePrompt(content: string, instruction: string) {
  try {
    const ai = getAI();
    const prompt = `Refine and improve the following AI prompt based on these instructions: "${instruction}".
    Original Prompt: "${content}"
    
    The refined version should be significantly more effective, clearer, and follow best practices in prompt engineering. Provide ONLY the improved prompt text.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    if (!response.text) throw new Error("No response from AI");
    return response.text.trim();
  } catch (error) {
    console.error("AI Refinement Error:", error);
    throw error;
  }
}
