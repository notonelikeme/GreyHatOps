
import { generateText } from "./geminiService";
import { Project, Finding } from "../types";

export const reportService = {
  /**
   * Generates a full Bug Bounty Report in Markdown.
   */
  async draftReportFromFindings(
    project: Project,
    findings: Finding[]
  ): Promise<string> {
    if (findings.length === 0) {
      return "# No Findings to Report\n\nPlease add findings to the project before generating a report.";
    }

    const findingsText = findings.map((f, i) => `
    FINDING #${i + 1}:
    - Title: ${f.title}
    - Severity: ${f.severity}
    - CVSS: ${f.cvssScore || 'N/A'}
    - Description: ${f.description}
    - Impact: ${f.impactStatement || 'N/A'}
    - PoC: ${f.pocCode || 'Not provided'}
    `).join('\n\n');

    const prompt = `
      You are a professional Bug Bounty Hunter. 
      Write a comprehensive Final Report for the following engagement.
      
      Target: ${project.name} (${project.targetDomain})
      Stats: ${findings.length} vulnerabilities found.

      Findings Data:
      ${findingsText}

      INSTRUCTIONS:
      1. Write in professional Markdown.
      2. Include an Executive Summary.
      3. Create a "Vulnerability Summary" table.
      4. Detail each finding with: Description, Impact, Steps to Reproduce (use PoC if available), and Remediation.
      5. Use "If I was a malicious actor..." phrasing for impact.
      6. Keep it actionable for developers.
    `;

    try {
      return await generateText(prompt);
    } catch (e) {
      console.error("Report generation failed", e);
      return "# Error Generating Report\n\nAI Service Unavailable.";
    }
  }
};
