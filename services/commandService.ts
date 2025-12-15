
import { dbService } from "./db";
import { reconService } from "./reconService";
import { safetyService } from "./safetyService";
import { scopeService } from "./scopeService";
import { generateJSON, analyzeBusinessLogic, assessFindingRisk } from "./geminiService"; // Import analyzer
import { Project, Asset, Finding } from "../types";
import { TOKEN_LOGIC_LIBRARY } from "./tokenLogicLibrary";
import { FOUNDRY_HARNESS_BLUEPRINT } from "../blueprints";

export interface CommandResult {
  text: string;
  isAction: boolean;
  data?: any;
}

export const commandService = {
  
  async parse(input: string, currentProject: Project | null): Promise<CommandResult | null> {
    const clean = input.trim();
    if (!clean.startsWith('/')) return null;

    // Split by whitespace (spaces OR newlines) to handle pasted blocks
    const parts = clean.split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);
    
    const target = args[0]; // For simple commands

    // 1. Safety Check for Project creation/actions
    const safety = safetyService.validateInput(input);
    if (!safety.allowed) {
        return { text: safety.error || "Blocked", isAction: false };
    }

    switch (cmd.toLowerCase()) {
      case '/scope':
        if (!currentProject) return { text: "Error: No active project. Create one first using /project.", isAction: false };
        
        // Scope Guardian Check
        if (currentProject.modules && currentProject.modules.scopeGuardian === false) {
             return { text: "WARNING: Scope Guardian is DISABLED. Authorization checks are bypassed (NOT RECOMMENDED).", isAction: false };
        }

        const confirmIndex = args.indexOf('--confirm');
        const hasConfirm = confirmIndex !== -1;
        const contentToParse = args.filter(a => a !== '--confirm').join(' ');
        const parsedTargets = scopeService.parseScopeText(contentToParse);

        if (parsedTargets.length === 0) {
            return { text: "Error: No valid domains or IPs detected in input.", isAction: false };
        }

        if (hasConfirm) {
            const deepSafety = safetyService.validateInput(parsedTargets.join(' '));
            if (!deepSafety.allowed) return { text: deepSafety.error || "Blocked", isAction: false };

            safetyService.recordScopeAuthorization(parsedTargets);

            const uniqueScope = new Set([...currentProject.scope, ...parsedTargets]);
            currentProject.scope = Array.from(uniqueScope);

            const newAssets: Asset[] = parsedTargets
                .filter(t => !currentProject.assets.some(a => a.value === t))
                .map(t => ({
                    id: crypto.randomUUID(),
                    type: t.match(/^\d/) ? 'ip' : 'url',
                    value: t,
                    status: 'unknown',
                    techStack: []
                }));

            currentProject.assets = [...currentProject.assets, ...newAssets];
            await dbService.saveProject(currentProject);

            return {
                text: `[LEGAL] Authorization Verified.\nScope Updated successfully.\n\n[+] ${newAssets.length} New Assets Imported into Dashboard.\nTotal In-Scope Targets: ${currentProject.scope.length}`,
                isAction: true
            };
        } else {
            const preview = parsedTargets.slice(0, 10);
            const remainder = parsedTargets.length - 10;
            const previewText = preview.map(s => `- ${s}`).join('\n') + (remainder > 0 ? `\n...and ${remainder} more` : '');

            return {
                text: `⚠️ LEGAL CHECKPOINT\n\nFound ${parsedTargets.length} potential targets in your input:\n${previewText}\n\nBy proceeding, you attest that you have explicit, written permission to test these targets.\n\nTo confirm and import these assets, run:\n\`/scope ${parsedTargets.slice(0, 3).join(' ')}... --confirm\``,
                isAction: false
            };
        }
      
      case '/logic':
        // New Command: Business Logic Analysis
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        
        // Check Module
        if (currentProject.modules && !currentProject.modules.threatModel) {
            return { text: "MODULE DISABLED: Threat Modeler is currently OFF. Enable it in the Dashboard to run logic analysis.", isAction: false };
        }

        const description = args.join(' ');
        if (!description) return { text: "Usage: /logic <description of workflow>\nExample: /logic User transfers points to another user via gift ID.", isAction: false };

        // Call AI Logic Analyzer
        const risks = await analyzeBusinessLogic(description);
        
        // Append to Project Logic Risks
        const existingRisks = currentProject.logicRisks || [];
        const uniqueNewRisks = risks.filter(r => !existingRisks.some(e => e.risk === r.risk));
        
        if (uniqueNewRisks.length > 0) {
            currentProject.logicRisks = [...existingRisks, ...uniqueNewRisks];
            await dbService.saveProject(currentProject);
        }

        const riskOutput = risks.map(r => `[${r.severity}] ${r.risk}\n   Test: ${r.testCase}`).join('\n\n');
        
        return {
            text: `Analyzing Workflow: "${description}"\n\nPOTENTIAL LOGIC FLAWS DETECTED:\n--------------------------------\n${riskOutput}\n\n[+] Added ${uniqueNewRisks.length} vectors to Tactical Playbook.`,
            isAction: true
        };

      case '/contract':
         if (!currentProject) return { text: "Error: No active project.", isAction: false };
         if (!currentProject.modules?.web3) return { text: "MODULE DISABLED: Web3 Auditor is OFF. Enable it to import contracts.", isAction: false };

         if (!target || !target.match(/^0x[a-fA-F0-9]{40}$/)) {
             return { text: "Usage: /contract <0xAddress>\nExample: /contract 0x1f9840a85d5af5bf1d1762f925bdaddc4201f984", isAction: false };
         }
         
         // Add contract to scope
         if (!currentProject.scope.includes(target)) {
             currentProject.scope.push(target);
         }
         
         const contractAsset: Asset = {
             id: crypto.randomUUID(),
             type: 'contract',
             value: target,
             status: 'active',
             techStack: ['Solidity', 'EVM', 'Unverified'],
             network: 'ethereum'
         };
         
         currentProject.assets.push(contractAsset);
         await dbService.saveProject(currentProject);
         
         return {
             text: `Smart Contract ${target} added to Project Scope.\nNetwork: Ethereum (Default)\nType: EVM Smart Contract`,
             isAction: true
         };

      case '/token':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        if (!currentProject.modules?.web3) return { text: "MODULE DISABLED: Web3 Auditor is OFF.", isAction: false };

        const targetArg = args[0];
        const typeArg = (args[1] || 'ERC20').toUpperCase();
        
        let targetsToAnalyze: { address: string, type: string }[] = [];

        // 1. Single Target Mode
        if (targetArg && targetArg.match(/^0x[a-fA-F0-9]{40}$/)) {
             targetsToAnalyze.push({ address: targetArg, type: typeArg });
        } 
        // 2. Batch Mode (Scope-based)
        else if (!targetArg || targetArg === 'all') {
             const contractAssets = currentProject.assets.filter(a => 
                 a.type === 'contract' || 
                 (a.value.match(/^0x[a-fA-F0-9]{40}$/))
             );
             
             if (contractAssets.length === 0) {
                 return { text: "No smart contracts found in project scope. Add contracts first via /contract <address>.", isAction: false };
             }
             
             targetsToAnalyze = contractAssets.map(a => ({
                 address: a.value,
                 type: 'ERC20' // Default assumption, implies generic token logic checks
             }));
        } else {
             return { text: "Usage: /token [address] [type]\nOr /token (analyzes all in scope)", isAction: false };
        }

        let reportBuffer = "";
        let findingsAdded = 0;

        for (const t of targetsToAnalyze) {
            const logic = TOKEN_LOGIC_LIBRARY[t.type] || TOKEN_LOGIC_LIBRARY['ERC20'];
            
            const analysis = `
TARGET: ${t.address}
STANDARD: ${logic.name}

[SAFETY INVARIANTS]
${logic.invariants.map(i => `[ ] ${i}`).join('\n')}

[ATTACK VECTORS]
${logic.risks.map(r => `[!] ${r.name} (${r.severity})\n    Test: ${r.checkLogic}`).join('\n')}
`;
            reportBuffer += analysis + "\n";

            // Create Finding
            const finding: Finding = {
                id: crypto.randomUUID(),
                projectId: currentProject.id,
                title: `Token Logic Audit: ${t.address.slice(0, 8)}...`,
                severity: 'Info',
                description: analysis,
                status: 'open',
                targetId: t.address,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            
            // Deduplicate: Don't add if we already have a Token Logic finding for this target
            if (!currentProject.findings.some(f => f.targetId === t.address && f.title.startsWith("Token Logic"))) {
                currentProject.findings.push(finding);
                findingsAdded++;
            }
        }

        if (findingsAdded > 0) await dbService.saveProject(currentProject);

        return {
            text: `Analysis Complete for ${targetsToAnalyze.length} contracts.\n${findingsAdded} new findings generated.\n\n${reportBuffer}`,
            isAction: true
        };

      case '/simulate':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        const simTarget = args[0];
        const simVector = args[1] || "reentrancy";

        if (!simTarget || !simTarget.match(/^0x[a-fA-F0-9]{40}$/)) {
            return { text: "Usage: /simulate <address> <vector>\nVectors: reentrancy, oracle, access_control", isAction: false };
        }

        // Generate the Code Artifact
        const solidityTemplate = `
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;
import "forge-std/Test.sol";

interface ITarget {
    function deposit() external payable;
    function withdraw(uint256) external;
}

contract Simulation_${simTarget.slice(0,6)} is Test {
    ITarget target = ITarget(${simTarget});
    
    function setUp() public {
        vm.createSelectFork("${process.env.ETH_RPC_URL || 'https://eth.llamarpc.com'}");
        vm.label(address(target), "VICTIM");
    }

    function test_${simVector}() public {
        // AUTOMATED ATTACK VECTOR: ${simVector.toUpperCase()}
        vm.deal(address(this), 10 ether);
        target.deposit{value: 1 ether}();
        // ... exploit logic would be injected here by AI ...
        // assertGt(address(this).balance, 10 ether);
    }
}
`;
        return {
            text: `[SIMULATION DISPATCHED] Generating Mainnet Fork Harness...\n\nTarget: ${simTarget}\nVector: ${simVector}\n\nGenerated Artifact (Ready for Forge):\n\`\`\`solidity\n${solidityTemplate}\n\`\`\`\n\n[SYSTEM] To run this, deploy the attached 'harness_driver.py' blueprint in your backend infrastructure.`,
            isAction: true
        };

      case '/assess':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        if (!currentProject.modules?.threatModel) return { text: "MODULE DISABLED: Threat Modeler is OFF.", isAction: false };

        const fId = args[0];
        const targetFinding = currentProject.findings.find(f => f.id === fId);
        
        if (!targetFinding) return { text: "Error: Finding ID not found.", isAction: false };

        const context = `Target: ${currentProject.targetDomain}. Tech Stack: ${currentProject.assets.flatMap(a => a.techStack || []).join(', ')}`;
        
        // AI Assessment
        const assessment = await assessFindingRisk(targetFinding, context);
        
        // Update Finding in Place
        Object.assign(targetFinding, assessment);
        await dbService.saveProject(currentProject);

        return {
            text: `RISK ASSESSMENT COMPLETE // ${targetFinding.title}\n-----------------------------------\nSEVERITY: ${targetFinding.severity} (CVSS: ${targetFinding.cvssScore})\nIMPACT: ${targetFinding.businessImpact}\n\n"${targetFinding.impactStatement}"`,
            isAction: true
        };

      case '/recon':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        if (currentProject.modules && !currentProject.modules.recon) {
             return { text: "MODULE DISABLED: Passive Recon Agent is currently OFF. Enable it in the Dashboard.", isAction: false };
        }
        
        let reconTargets: string[] = [];
        if (target && target !== 'all') {
            // Validate specific target against scope
            if (!safetyService.isTargetInScope(target, currentProject)) {
                return { 
                    text: `⛔ SCOPE VIOLATION\n\nTarget '${target}' is not in the authorized scope list.\nPlease add it using /scope or update the program config.`, 
                    isAction: false 
                };
            }
            reconTargets = [target];
        } else {
            reconTargets = currentProject.scope.filter(s => !s.includes('*')); 
        }

        if (reconTargets.length === 0) return { text: "No valid targets to recon. Add scope first.", isAction: false };
        if (reconTargets.length > 5 && !target) return { text: `Target list too large (${reconTargets.length}). Specify a single domain or use '/recon <domain>'.`, isAction: false };

        return {
            text: `Initiating Passive Recon on: ${reconTargets.join(', ')}...`,
            isAction: true
        };

      case '/scan':
        if (!currentProject) return { text: "Error: No active project. Create one with /project <domain>", isAction: false };
        if (!currentProject.modules?.vulnScanner) return { text: "MODULE DISABLED: Vulnerability Scanner is OFF.", isAction: false };
        
        // Validate target if provided
        if (target && !safetyService.isTargetInScope(target, currentProject)) {
            return { 
                text: `⛔ SCOPE VIOLATION\n\nTarget '${target}' is not in the authorized scope list.`, 
                isAction: false 
            };
        }

        // STRICT MODE: NO SIMULATION
        // We do NOT generate a fake finding. We report that the task is dispatched to the backend.
        
        return {
            text: `[COMMAND DISPATCHED] Active Scan Task sent to 'agent_vuln' queue.\nTarget Scope: ${currentProject.scope.join(', ')}\n\nMonitor System Logs for agent callbacks.`,
            isAction: true
        };

      case '/poc':
         if (!currentProject) return { text: "Error: No active project.", isAction: false };
         const findingId = args[0];
         const finding = currentProject.findings.find(f => f.id === findingId);
         
         if (!finding) return { text: "Error: Finding ID not found.", isAction: false };
         
         // STRICT MODE: Template based on actual finding ID, not hardcoded logic
         const pocArtifact = `curl -X GET "${currentProject.targetDomain}/..." -H "X-Greyhat-Test-ID: ${finding.id}"`;
         finding.pocCode = pocArtifact;
         await dbService.saveProject(currentProject);

         return {
             text: `PoC Template Generated for ${finding.title}:\n\n\`\`\`bash\n${pocArtifact}\n\`\`\``,
             isAction: true
         };

      case '/project':
        if (!target) return { text: "Usage: /project <domain> (Creates a new project)", isAction: false };
        const newProj: Project = {
          id: crypto.randomUUID(),
          name: target,
          targetDomain: target,
          environment: 'CTF', // Default environment
          createdAt: Date.now(),
          scope: [target],
          assets: [{
             id: crypto.randomUUID(), 
             type: 'url', 
             value: target, 
             status: 'unknown',
             techStack: []
          }],
          findings: [],
          modules: {
             recon: true,
             scopeGuardian: true,
             activeProbe: false,
             vulnScanner: false,
             web3: false,
             mev: false,
             threatModel: true,
             redOps: false
          }
        };
        await dbService.saveProject(newProj);
        safetyService.recordScopeAuthorization([target]);
        return {
          text: `Project '${target}' initialized.\n[LEGAL] By creating this project, you confirm authorization to test: ${target}\n[MODULES] Default security posture applied. Review Active Modules in dashboard.`,
          isAction: true,
          data: newProj
        };

      case '/clear':
        return { text: "CLEAR_CONSOLE", isAction: true };
        
      case '/help':
        return {
          text: `
AVAILABLE COMMANDS:
-------------------
/project <domain>  : Create/Load project
/contract <addr>   : Add Smart Contract (Web3)
/token [addr]      : Analyze Token Logic (ERC20/4626). No args = All.
/simulate <addr>   : Generate Mainnet Forking Harness (Foundry)
/scope <text>      : Import targets (Requires --confirm)
/logic <text>      : Analyze workflow description for business logic flaws
/assess <id>       : Calculate CVSS & Impact for a finding
/recon <domain>    : Run passive subdomain enum
/scan              : Dispatch Active Scan Task (Backend)
/poc <id>          : Generate PoC Template
/report            : Compile findings
/clear             : Clear console
          `,
          isAction: true
        };

      default:
        return { text: `Unknown command: ${cmd}`, isAction: false };
    }
  }
};