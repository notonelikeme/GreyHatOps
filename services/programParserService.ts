
import { generateJSON } from "./geminiService";
import { HuntingPlaybook, LogicRisk } from "../types";

export interface ParsedProgram {
    name: string;
    targetDomain: string;
    inScope: string[];
    outOfScope: string[];
    playbook: HuntingPlaybook;
    logicRisks: LogicRisk[];
}

export const programParserService = {
    async parseProgramText(rawText: string): Promise<ParsedProgram> {
        const prompt = `
            Analyze the following Bug Bounty Program / Security Engagement text.
            Extract the engagement details into a strict JSON format.
            
            CRITICAL: Also infer potential "Business Logic Risks" based on the functionality described (e.g. if it mentions 'payments', infer 'Race Conditions' or 'Negative Amounts').

            JSON Schema:
            {
                "name": "Program Name (e.g. 'HackerOne: Airbnb' or 'Example Corp')",
                "targetDomain": "The primary root domain (e.g. airbnb.com)",
                "inScope": ["Array of domains/IPs explicitly allowed"],
                "outOfScope": ["Array of domains/paths explicitly excluded"],
                "playbook": {
                    "strategy": "A high-level paragraph (2-3 sentences) on how to approach this target based on its tech stack or business type.",
                    "priorityPaths": ["List of high-value targets mentioned or inferred (e.g. /graphql, /admin)"],
                    "recommendedTools": ["List of tools suited for this stack (e.g. 'wpscan' if Wordpress, 'nuclei' for general)"],
                    "restrictions": ["Short list of strict rules (e.g. 'No DoS', 'No Social Engineering')"]
                },
                "logicRisks": [
                    {
                        "id": "uuid",
                        "workflow": "Inferred workflow (e.g. 'Gift Card Redemption')",
                        "risk": "Potential flaw (e.g. 'Double Spending')",
                        "testCase": "Steps to verify (e.g. 'Race condition on redemption endpoint')",
                        "severity": "High"
                    }
                ]
            }

            Constraint:
            - If "inScope" is empty, try to infer it from the context or use the targetDomain.
            - Ensure "targetDomain" is a valid hostname.
            
            Input Text:
            ${rawText.slice(0, 15000)} // Limit context window
        `;

        try {
            const data = await generateJSON(prompt);
            return data as ParsedProgram;
        } catch (e) {
            console.error("Program Parsing Error", e);
            // Fallback if AI fails
            return {
                name: "Imported Program (Parse Failed)",
                targetDomain: "unknown.com",
                inScope: [],
                outOfScope: [],
                playbook: {
                    strategy: "Manual Analysis Required. AI Parsing failed.",
                    priorityPaths: [],
                    recommendedTools: [],
                    restrictions: []
                },
                logicRisks: []
            };
        }
    }
};
