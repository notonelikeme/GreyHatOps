
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { MODEL_NAME, SYSTEM_INSTRUCTION } from "../components/constants";
import { StreamCallback, LogicRisk, Finding, ThreatModel, DefensiveAnalysis, Invariant } from "../types";
import { getEnv } from "../utils/env";

/**
 * Which provider to use. Controlled by VITE_MODEL_PROVIDER.
 */
type Provider = "gemini" | "openai";

const getProvider = (): Provider => {
  const raw = getEnv("VITE_MODEL_PROVIDER") as Provider;
  return raw === "openai" ? "openai" : "gemini";
};

/**
 * Gets the Google GenAI client.
 * Returns NULL if no key is found.
 */
const getGeminiClient = async () => {
  const apiKey = getEnv("API_KEY");

  if (!apiKey) {
    console.error("CRITICAL: NO API KEY FOUND.");
    return null;
  }

  return new GoogleGenAI({ apiKey: apiKey });
};

/**
 * OpenAI client (optional).
 */
const getOpenAIClient = () => {
  const apiKey = getEnv("VITE_OPENAI_API_KEY");
  if (!apiKey) return null;

  return new OpenAI({
    apiKey,
    dangerouslyAllowBrowser: true,
  } as any);
};

// --- ERROR HANDLING UTILITIES ---

const formatGenAIError = (err: any): string => {
  const msg = err?.message || err?.toString() || "Unknown error";
  
  if (msg.includes("fetch failed") || msg.includes("NetworkError")) {
    return "NETWORK ERROR: Could not reach AI servers. Check internet connection.";
  }

  if (msg.includes("400")) return "API ERROR (400): Invalid request format.";
  if (msg.includes("401") || msg.includes("API key")) return "AUTH ERROR (401): Invalid API Key. Check .env file.";
  if (msg.includes("429")) return "RATE LIMIT (429): Quota exceeded. Please wait a moment.";
  if (msg.includes("SAFETY") || msg.includes("blocked")) return "SAFETY BLOCK: Content generation blocked by safety filters.";

  return `SYSTEM ERROR: ${msg.slice(0, 100)}...`;
};

const cleanJsonString = (text: string): string => {
    let clean = text.replace(/```json\n?|```/g, '').trim();
    const firstBrace = clean.indexOf('{');
    const firstBracket = clean.indexOf('[');
    
    if (firstBrace === -1 && firstBracket === -1) return clean;

    const start = (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) ? firstBrace : firstBracket;
    const endChar = clean[start] === '{' ? '}' : ']';
    const end = clean.lastIndexOf(endChar);

    if (end !== -1 && end > start) {
        return clean.substring(start, end + 1);
    }
    return clean;
};

// --- PROMPT CONTEXT ---

const REPORT_TEMPLATE = `
You are a senior Application Security engineer and penetration tester.
Your task: Produce a COMPLETE, PROFESSIONAL VULNERABILITY SCAN REPORT based on the user's input.
`;

const TACTICAL_PLAN_TEMPLATE = `
You are a Lead Security Researcher and Red Team Operator.
Your task: Create a **Tactical Step-by-Step Research Plan** for the specific asset or logic described.
`;

const CODE_REVIEW_TEMPLATE = `
You are Metis, an advanced AI Security Code Reviewer.
Your task: Analyze the provided code snippet for security vulnerabilities, logic flaws, and dangerous patterns.
`;

const buildContextAwarePrompt = (userScope: string): string => {
  const lower = userScope.toLowerCase();
  
  const isReportRequest = lower.includes("draft_report") || lower.includes("generate report");
  const isPlanRequest = lower.includes("step by step") || lower.includes("analyze the asset");
  const isCodeReview = lower.includes("review code") || lower.includes("analyze source");

  let baseSystem = SYSTEM_INSTRUCTION; 
  
  if (isReportRequest) {
      baseSystem = REPORT_TEMPLATE;
  } else if (isPlanRequest) {
      baseSystem = TACTICAL_PLAN_TEMPLATE;
  } else if (isCodeReview) {
      baseSystem = CODE_REVIEW_TEMPLATE;
  }

  return `
${baseSystem}

User Input / Project Context:
${userScope}
`;
};

const sendChunk = (onStream: StreamCallback, text: string) => {
  if (!text) return;
  onStream(text, false);
};

// --------------------------------------------------------

export const streamArchitectureGeneration = async (
  userPrompt: string,
  onStream: StreamCallback
): Promise<void> => {
  const provider = getProvider();
  const wrappedPrompt = buildContextAwarePrompt(userPrompt);

  try {
    const client = await getGeminiClient();
    
    if (!client) {
        onStream("CONFIGURATION ERROR: API_KEY is missing in .env file. Cannot connect to Brain.", false);
        return;
    }

    const modelName = getEnv("VITE_GEMINI_MODEL") || MODEL_NAME;
    const stream = await client.models.generateContentStream({
      model: modelName,
      contents: wrappedPrompt,
      config: { systemInstruction: SYSTEM_INSTRUCTION },
    });

    for await (const chunk of stream) {
      const text = (chunk as any).text ?? "";
      if (text) sendChunk(onStream, text);
    }
  } catch (err: any) {
    console.error("Stream Error", err);
    onStream(`[${formatGenAIError(err)}]`, false);
  }
};

export const generateJSON = async (prompt: string): Promise<any> => {
    try {
        const client = await getGeminiClient();
        if (!client) throw new Error("API Key missing.");

        const modelName = getEnv("VITE_GEMINI_MODEL") || MODEL_NAME;
        const response = await client.models.generateContent({
            model: modelName,
            contents: prompt,
            config: { responseMimeType: "application/json" }
        });
        
        const text = response.text;
        if (!text) throw new Error("Empty response.");
        
        return JSON.parse(cleanJsonString(text));
    } catch (e) {
        console.error("JSON Gen Error", e);
        throw new Error(formatGenAIError(e));
    }
};

export const generateText = async (prompt: string): Promise<string> => {
    try {
        const client = await getGeminiClient();
        if (!client) return "Error: No API Key configured.";

        const modelName = getEnv("VITE_GEMINI_MODEL") || MODEL_NAME;
        const response = await client.models.generateContent({
            model: modelName,
            contents: prompt,
        });
        return response.text || "";
    } catch (e) {
        return `Generation Failed: ${formatGenAIError(e)}`;
    }
};

export const analyzeCodebase = async (codeSnippet: string): Promise<Finding[]> => {
    const prompt = `
      You are Metis, an AI Security Code Reviewer.
      Analyze the following code for vulnerabilities.
      Return JSON Array of Finding objects.
      Code: "${codeSnippet.slice(0, 5000)}"
    `;
    try {
        const data = await generateJSON(prompt);
        return Array.isArray(data) ? data : [];
    } catch (e) { return []; }
};

export const analyzeBusinessLogic = async (description: string): Promise<LogicRisk[]> => {
    const prompt = `Analyze logic risks for: "${description}". Return JSON Array of LogicRisk.`;
    try {
        const data = await generateJSON(prompt);
        return Array.isArray(data) ? data : [];
    } catch (e) { return []; }
};

export const generateThreatModel = async (context: string): Promise<ThreatModel> => {
    const prompt = `Generate Threat Model for: "${context}". Return JSON.`;
    try {
      const data = await generateJSON(prompt);
      return data as ThreatModel;
    } catch (e) {
      return { lastUpdated: Date.now(), context, invariants: [], assumptions: [], attackVectors: [] };
    }
};

export const generateInvariantTest = async (invariant: Invariant, context: string): Promise<string> => {
    return await generateText(`Generate Foundry test for invariant: ${invariant.description}`);
};

export const assessFindingRisk = async (finding: Finding, projectContext: string): Promise<Partial<Finding>> => {
    const prompt = `Assess risk for finding: ${finding.title}. Return JSON.`;
    try { return await generateJSON(prompt); } catch (e) { return {}; }
};

export const extractDefensivePatterns = async (finding: Finding): Promise<DefensiveAnalysis> => {
    const prompt = `Extract defenses for: ${finding.title}. Return JSON.`;
    try { return await generateJSON(prompt); } catch (e) { return { guardrail: "Unknown", rootCause: "Unknown", detectionLogic: "Error" }; }
};
