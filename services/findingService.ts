
import { generateJSON } from "./geminiService";
import { Project, Target, Finding } from "../types";

export interface FindingTemplate {
    title: string;
    description: string;
    impactStatement: string;
    remediation: string;
}

export const findingService = {
  /**
   * Returns a list of standard Finding Templates to speed up reporting.
   */
  getTemplates(): Record<string, FindingTemplate> {
      return {
          "IDOR": {
              title: "Insecure Direct Object Reference (IDOR)",
              description: "## Summary\nThe application fails to verify object ownership when accessing resources by ID.\n\n## Vulnerable Endpoint\n`GET /api/resource/{id}`\n\n## Preconditions\n1. Two valid user accounts.\n2. Knowledge of another user's ID.",
              impactStatement: "If I was a malicious actor, I could access or modify sensitive data belonging to other users, leading to a breach of confidentiality and integrity.",
              remediation: "Implement ownership checks in the controller logic (e.g., `if (resource.owner_id != session.user_id) throw 403`)."
          },
          "Race Condition": {
              title: "Race Condition (Limit Bypass)",
              description: "## Summary\nThe application processes parallel requests without proper locking, allowing a user to perform an action more times than allowed.\n\n## Scenario\nSending 10 concurrent requests to `/withdraw` or `/redeem` endpoint.",
              impactStatement: "If I was a malicious actor, I could drain funds or bypass rate limits, causing financial loss.",
              remediation: "Use atomic database transactions or mutex locks (SELECT FOR UPDATE) to serialize requests."
          },
          "Broken Access Control": {
              title: "Broken Access Control (Privilege Escalation)",
              description: "## Summary\nAn unprivileged user can access administrative functionality.\n\n## Evidence\nAccessing `/admin/users` as a standard user returns 200 OK or leaks data.",
              impactStatement: "If I was a malicious actor, I could gain administrative privileges and fully compromise the system.",
              remediation: "Enforce role-based access control (RBAC) middleware on all sensitive endpoints."
          },
          "XSS (Reflected)": {
              title: "Reflected Cross-Site Scripting (XSS)",
              description: "## Summary\nUser input is reflected in the HTTP response without output encoding.\n\n## Payload\n`<script>alert(origin)</script>`",
              impactStatement: "If I was a malicious actor, I could execute arbitrary JavaScript in the victim's browser to steal session tokens.",
              remediation: "Contextually encode all user-supplied data before rendering (HTML Entity Encoding)."
          },
          "SQL Injection": {
              title: "SQL Injection",
              description: "## Summary\nUser input is concatenated directly into a SQL query, allowing manipulation of the query structure.\n\n## Evidence\nInputting `' OR 1=1--` bypasses authentication.",
              impactStatement: "If I was a malicious actor, I could dump the entire database, including passwords and PII.",
              remediation: "Use parameterized queries (Prepared Statements) for all database access."
          }
      };
  },

  /**
   * Checks for duplicate findings in a project using fuzzy matching.
   */
  isDuplicate(newTitle: string, existingFindings: Finding[]): boolean {
      const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      const target = normalize(newTitle);
      return existingFindings.some(f => {
          const check = normalize(f.title);
          return check.includes(target) || target.includes(check);
      });
  },

  /**
   * Transforms free-form notes into a structured Finding object.
   */
  async createFindingFromNotes(
    notes: string,
    context: { project: Project }
  ): Promise<Finding> {
    const prompt = `
      You are a Security Triage Assistant. 
      Convert the following raw security notes into a structured vulnerability finding.

      Project Scope: ${context.project.targetDomain}
      
      Raw Notes:
      "${notes}"

      Output JSON Schema (Strict):
      {
        "title": "Professional vulnerability title (e.g. 'Reflected XSS in Search Bar')",
        "severity": "Critical | High | Medium | Low | Info",
        "description": "Technical description of the issue.",
        "businessImpact": "Short summary of business risk.",
        "impactStatement": "If I was a malicious actor...",
        "remediation": "Short fix recommendation."
      }
    `;

    try {
      const data = await generateJSON(prompt);
      
      const finding: Finding = {
        id: crypto.randomUUID(),
        projectId: context.project.id,
        title: data.title || "Untitled Finding",
        severity: data.severity || "Info",
        description: data.description || notes,
        businessImpact: data.businessImpact,
        impactStatement: data.impactStatement,
        remediation: data.remediation, // Added mapping
        status: 'open',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      return finding;
    } catch (e) {
      console.error("Failed to parse finding notes", e);
      // Fallback
      return {
        id: crypto.randomUUID(),
        projectId: context.project.id,
        title: "Manual Finding (Parse Failed)",
        severity: "Info",
        description: notes,
        status: 'open',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
    }
  }
};
