
import { generateJSON } from "./geminiService";
import { ProgramConfig, HuntingPlaybook, LogicRisk } from "../types";
import { scopeService } from "./scopeService";

export const programService = {
  /**
   * Advanced parser that extracts standard configuration AND strategic data (Playbooks, Risks).
   */
  async parseProgramText(rawText: string): Promise<ProgramConfig> {
    const prompt = `
      You are a specialized Bug Bounty Program Parser for Greyhat OS.
      Your job is to extract structured engagement details from raw program text.
      
      Instructions:
      1. Extract the "name" of the program.
      2. Extract the "targetDomain" (root domain).
      3. Extract all "inScope" targets (valid hostnames/CIDRs).
      4. Extract "outOfScope" targets.
      5. Infer a "HuntingPlaybook" strategy based on the text.
      6. Infer "LogicRisks" based on business functionality described.

      Output JSON Schema:
      {
        "name": "String",
        "targetDomain": "String",
        "inScope": ["String"],
        "outOfScope": ["String"],
        "notes": "String",
        "playbook": {
            "strategy": "High-level approach summary",
            "priorityPaths": ["/admin", "/api"],
            "recommendedTools": ["tool1", "tool2"],
            "restrictions": ["No DoS"]
        },
        "logicRisks": [
            {
                "id": "uuid",
                "workflow": "e.g. Password Reset",
                "risk": "e.g. Token Leakage",
                "testCase": "e.g. Check Referer header",
                "severity": "High"
            }
        ]
      }

      Input Text:
      """
      ${rawText.slice(0, 20000)}
      """
    `;

    try {
      const result = await generateJSON(prompt);
      
      // Post-process inScope using scopeService to ensure valid format and clean noise
      let cleanScope: string[] = [];
      if (Array.isArray(result.inScope)) {
          result.inScope.forEach((t: string) => {
              const extracted = scopeService.parseScopeText(t);
              cleanScope.push(...extracted);
          });
      }
      
      // Fallback: If LLM returns empty scope, try parsing raw text directly
      if (cleanScope.length === 0) {
          cleanScope = scopeService.parseScopeText(rawText);
      }

      // Basic validation
      if (cleanScope.length === 0) {
          throw new Error("No valid in-scope targets found in text. Please manually specify targets.");
      }

      const config: ProgramConfig = {
          name: result.name || "Unknown Program",
          targetDomain: result.targetDomain || cleanScope[0],
          inScope: Array.from(new Set(cleanScope)), // Deduplicate
          outOfScope: result.outOfScope || [],
          notes: result.notes || "",
          playbook: result.playbook,
          logicRisks: result.logicRisks
      };

      return config;
    } catch (e) {
      console.error("Program parsing failed:", e);
      // Fallback to basic parsing if AI fails completely
      const basicScope = scopeService.parseScopeText(rawText);
      if (basicScope.length > 0) {
          return {
              name: "Imported Program (Partial)",
              targetDomain: basicScope[0],
              inScope: basicScope,
              outOfScope: [],
              notes: "AI Parsing failed. Raw scope extraction used."
          };
      }
      throw new Error("Failed to parse program text. Please ensure the text contains clear scope definitions.");
    }
  }
};
