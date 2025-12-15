
import { generateJSON } from "./geminiService";
import { Project, HuntingPlaybookItem } from "../types";

export const playbookService = {
  async generateHuntingPlaybook(project: Project): Promise<HuntingPlaybookItem[]> {
    const assets = project.assets.map(a => `${a.value} (${a.techStack?.join(', ') || 'unknown'})`).join('\n');
    const existingStrategy = project.playbook?.strategy || "Standard Web Assessment";
    
    const prompt = `
      You are a senior Bug Bounty Hunter and Red Team Lead. 
      Create a specific, tactical Hunting Playbook for this project based on the known assets and tech stack.

      Project Context:
      - Name: ${project.name}
      - Target Domain: ${project.targetDomain}
      - Strategy: ${existingStrategy}
      - In-Scope Assets: 
      ${assets.slice(0, 5000)}

      Task:
      Generate a list of 5-10 highly specific, actionable hunting tasks. 
      Focus on likely attack vectors given the tech stack (e.g., if React -> check for DOM XSS, source map leaks; if API -> check for IDOR, Mass Assignment).
      Do NOT give generic advice like "Run Nmap". Give specific manual testing steps.

      Output strictly a JSON Array of objects with this schema:
      [
        {
          "id": "uuid",
          "targetDomain": "The specific subdomain or 'ALL' this applies to",
          "category": "One of: Auth, IDOR, Injection, Business Logic, Config, Client-Side",
          "description": "Concise description of the hunt (e.g. 'Test for tenant isolation bypass in /api/v2/orgs')",
          "suggestedTests": ["Step 1", "Step 2", "Step 3"],
          "priority": "high"
        }
      ]
    `;
    
    try {
        const items = await generateJSON(prompt);
        if (Array.isArray(items)) {
            return items.map((item: any) => ({
                ...item,
                id: item.id || crypto.randomUUID(),
                priority: ['high', 'medium', 'low'].includes(item.priority?.toLowerCase()) ? item.priority.toLowerCase() : 'medium'
            }));
        }
        return [];
    } catch (e) {
        console.error("Playbook generation failed", e);
        return [];
    }
  }
};
