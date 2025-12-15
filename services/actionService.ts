


import { Project, SuggestedAction } from "../types";

export interface ActionContext {
  currentProject: Project | null;
}

export function getSuggestedActions(ctx: ActionContext): SuggestedAction[] {
  const { currentProject } = ctx;
  const actions: SuggestedAction[] = [];

  // 1. No Project -> Import
  if (!currentProject) {
    actions.push({
      id: 'import',
      label: 'IMPORT PROGRAM',
      description: 'Paste bug bounty scope text to begin.',
      type: 'IMPORT_PROGRAM'
    });
    return actions;
  }

  // 2. Project exists but no Assets -> Recon
  if (currentProject.assets.length === 0) {
    actions.push({
      id: 'recon',
      label: 'RUN RECONNAISSANCE',
      description: 'Discover subdomains and active assets.',
      type: 'RUN_RECON'
    });
  }

  // 3. THREAT MODEL PILLAR (New Priority)
  // If assets exist but no threat model, prioritize modeling over standard playbooks.
  if (currentProject.assets.length > 0 && !currentProject.threatModel) {
      actions.push({
          id: 'threat',
          label: 'THREAT LAB',
          description: 'Map invariants and atomic risks.',
          type: 'GENERATE_THREAT_MODEL'
      });
  }

  // 4. Assets exist but no Tactical Playbook (Items)
  // Check if playbook is missing OR if it exists but has no tactical items
  if (!currentProject.playbook || !currentProject.playbook.items || currentProject.playbook.items.length === 0) {
    actions.push({
      id: 'playbook',
      label: 'GENERATE PLAYBOOK',
      description: 'Create a tailored hunting strategy.',
      type: 'GENERATE_PLAYBOOK'
    });
  }

  // 5. Assets exist -> Hunting support
  if (currentProject.assets.length > 0) {
    actions.push({
      id: 'find_bugs',
      label: 'FIND VULNERABILITIES',
      description: 'Analyze assets for specific bugs.',
      type: 'HELP_FIND_BUGS'
    });
  }

  // 6. Findings exist -> Reporting
  if (currentProject.findings.length > 0) {
    actions.push({
      id: 'report',
      label: 'DRAFT REPORT',
      description: 'Compile findings into a submission.',
      type: 'DRAFT_REPORT'
    });
  }

  return actions;
}
