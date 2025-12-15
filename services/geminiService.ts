
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { MODEL_NAME, SYSTEM_INSTRUCTION } from "../components/constants";
import { StreamCallback, LogicRisk, Finding, ThreatModel, DefensiveAnalysis, Invariant } from "../types";

/**
 * Which provider to use. Controlled by VITE_MODEL_PROVIDER.
 */
type Provider = "gemini" | "openai";

const getProvider = (): Provider => {
  const raw = (process.env.VITE_MODEL_PROVIDER as Provider | undefined) ?? "gemini";
  return raw === "openai" ? "openai" : "gemini";
};

/**
 * Gets the Google GenAI client.
 * Returns NULL if no key is found.
 */
const getGeminiClient = async () => {
  // GUIDELINE: The API key must be obtained exclusively from the environment variable process.env.API_KEY.
  const apiKey = process.env.API_KEY;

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
  const apiKey = process.env.VITE_OPENAI_API_KEY;
  if (!apiKey) return null;

  return new OpenAI({
    apiKey,
    dangerouslyAllowBrowser: true,
  } as any);
};

const REPORT_TEMPLATE = `
You are a senior Application Security engineer and penetration tester.
Your task: Produce a COMPLETE, PROFESSIONAL VULNERABILITY SCAN REPORT based on the user's input.
`;

const TACTICAL_PLAN_TEMPLATE = `
You are a Lead Security Researcher and Red Team Operator.
Your task: Create a **Tactical Step-by-Step Research Plan** for the specific asset or logic described.
`;

const buildContextAwarePrompt = (userScope: string): string => {
  const lower = userScope.toLowerCase();
  
  // Detect intent
  const isReportRequest = lower.includes("draft_report") || lower.includes("generate report") || lower.includes("draft report");
  const isPlanRequest = lower.includes("step by step plan") || lower.includes("test cases") || lower.includes("analyze the asset");
  
  let baseSystem = SYSTEM_INSTRUCTION; 
  
  if (isReportRequest) {
      baseSystem = REPORT_TEMPLATE;
  } else if (isPlanRequest) {
      baseSystem = TACTICAL_PLAN_TEMPLATE;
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

  // 1. OpenAI Handling
  if (provider === "openai") {
    const client = getOpenAIClient();
    if (client) {
        // ... existing OpenAI logic ...
        // (Simplified for brevity, assuming Gemini is primary)
    }
  }

  // 2. Gemini Handling
  try {
    const client = await getGeminiClient();
    
    if (!client) {
        onStream("ERROR: API_KEY is missing. Real-time analysis cannot proceed.", false);
        return;
    }

    const modelName = process.env.VITE_GEMINI_MODEL || MODEL_NAME;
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
    onStream(`[SYSTEM ERROR]: ${err.message}`, false);
  }
};

export const generateJSON = async (prompt: string): Promise<any> => {
    try {
        const client = await getGeminiClient();
        
        if (!client) {
            throw new Error("API Key missing. JSON generation aborted.");
        }

        const modelName = process.env.VITE_GEMINI_MODEL || MODEL_NAME;
        const response = await client.models.generateContent({
            model: modelName,
            contents: prompt,
            config: { responseMimeType: "application/json" }
        });
        
        const text = response.text;
        if (!text) throw new Error("Empty response");
        return JSON.parse(text);
    } catch (e) {
        console.error("JSON Gen Error", e);
        return {};
    }
};

export const generateText = async (prompt: string): Promise<string> => {
    try {
        const client = await getGeminiClient();
        
        if (!client) {
            return "Error: No API Key configured. Cannot generate text.";
        }

        const modelName = process.env.VITE_GEMINI_MODEL || MODEL_NAME;
        const response = await client.models.generateContent({
            model: modelName,
            contents: prompt,
        });
        
        const text = response.text;
        if (!text) throw new Error("Empty response");
        return text;
    } catch (e) {
        return "Error generating text.";
    }
};

// --- SPECIALIZED ANALYZERS ---

export const analyzeBusinessLogic = async (description: string): Promise<LogicRisk[]> => {
    const prompt = `
      You are a Senior Logic Auditor & Business Logic Flaw Specialist.
      Your goal is to analyze the described workflow and identify potential logic abuses, race conditions, or integrity failures.

      Workflow Context: "${description}"

      Analyze for:
      1. Race Conditions (Time-of-Check Time-of-Use) in transfers/claims.
      2. Integer Vulnerabilities (Negative amounts, Overflows).
      3. State Machine Bypasses (Skipping steps).
      4. IDOR / Authorization Context failures.

      Return a JSON Array using this exact schema:
      [
        {
          "workflow": "Name of the specific flow (e.g. 'Point Transfer')",
          "risk": "Concise Risk Title (e.g. 'Negative Transfer Amount')",
          "testCase": "Specific reproduction steps (e.g. 'Intercept request, set amount to -100')",
          "severity": "Critical" | "High" | "Medium"
        }
      ]
    `;
    
    try {
        const data = await generateJSON(prompt);
        // Post-process to ensure IDs and types
        return (Array.isArray(data) ? data : []).map((r: any) => ({
            id: r.id || crypto.randomUUID(),
            workflow: r.workflow || "General Logic",
            risk: r.risk || "Unknown Risk",
            testCase: r.testCase || "Manual verification required",
            severity: ['Critical', 'High', 'Medium', 'Low'].includes(r.severity) ? r.severity : 'Medium'
        }));
    } catch (e) {
        console.error("Logic Analysis Failed", e);
        return [];
    }
};

export const generateThreatModel = async (context: string): Promise<ThreatModel> => {
    const prompt = `Generate Threat Model for: "${context}". Return JSON.`;
    const data = await generateJSON(prompt);
    return {
        lastUpdated: Date.now(),
        context: context,
        invariants: data.invariants || [],
        assumptions: data.assumptions || [],
        attackVectors: data.attackVectors || []
    };
};

export const generateInvariantTest = async (invariant: Invariant, context: string): Promise<string> => {
    return await generateText(`Generate Foundry test for invariant: ${invariant.description}`);
};

export const assessFindingRisk = async (finding: Finding, projectContext: string): Promise<Partial<Finding>> => {
    const prompt = `Assess risk for finding: ${finding.title}. Return JSON.`;
    return await generateJSON(prompt);
};

export const extractDefensivePatterns = async (finding: Finding): Promise<DefensiveAnalysis> => {
    const prompt = `Extract defenses for: ${finding.title}. Return JSON.`;
    const data = await generateJSON(prompt);
    return {
        guardrail: data.guardrail || "Unknown",
        rootCause: data.rootCause || "Unknown",
        detectionLogic: data.detectionLogic || "Manual Review Required"
    };
};