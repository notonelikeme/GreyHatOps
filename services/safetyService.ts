
import { Project } from "../types";

export const safetyService = {
  // Restricted High-Risk Domains
  RESTRICTED_DOMAINS: ['gov', 'mil', 'nasa', 'whitehouse', 'police', 'bank'],
  
  /**
   * Checks if a prompt or target contains restricted keywords requiring explicit auth.
   */
  validateInput(input: string): { allowed: boolean; error?: string } {
    const lower = input.toLowerCase();
    for (const term of this.RESTRICTED_DOMAINS) {
      if (lower.includes(term) && !lower.includes('authorized') && !lower.includes('simulation')) {
        return { 
          allowed: false, 
          error: `SAFETY BLOCK: Target or term '${term}' is restricted. You must explicitly state "Authorized" in your prompt to proceed.` 
        };
      }
    }
    return { allowed: true };
  },

  /**
   * Validates if a target URL is within the defined project scope.
   * Handles wildcards (e.g., *.example.com).
   */
  isTargetInScope(target: string, project: Project): boolean {
    // If no project or scope defined, we assume Architect/Builder mode (Fail Open for generation)
    if (!project || !project.scope || project.scope.length === 0) return true; 

    const cleanTarget = target.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();

    return project.scope.some(scopeItem => {
      const cleanScope = scopeItem.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
      
      // 1. Exact Match
      if (cleanTarget === cleanScope) return true;
      
      // 2. Wildcard Match (*.example.com matches sub.example.com)
      if (cleanScope.startsWith('*.')) {
        const root = cleanScope.slice(2);
        return cleanTarget.endsWith(root) || cleanTarget === root;
      }

      // 3. Subdomain inclusion (scope: example.com matches sub.example.com)
      // Note: This assumes scope implies subdomains unless strict.
      if (cleanTarget.endsWith('.' + cleanScope)) return true;

      return false;
    });
  },

  /**
   * Logs a legal confirmation event (Simulated Audit Trail).
   */
  recordScopeAuthorization(targets: string[]) {
    console.info(`[LEGAL_AUDIT] User CONFIRMED authorization for targets: ${targets.join(', ')} at ${new Date().toISOString()}`);
    // In a real production environment, this would write to an immutable ledger or secure audit log.
    return true;
  }
};
