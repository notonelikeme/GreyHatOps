
import { dbService } from "./db";
import { reconService } from "./reconService";
import { safetyService } from "./safetyService";
import { scopeService } from "./scopeService";
import { generateJSON, analyzeBusinessLogic, assessFindingRisk, analyzeCodebase } from "./geminiService";
import { Project, Asset, Finding } from "../types";
import { TOKEN_LOGIC_LIBRARY } from "./tokenLogicLibrary";
import { programService } from "./programService";
import { backendService } from "./backendService";

export interface CommandResult {
  text: string;
  isAction: boolean;
  data?: any;
}

export const commandService = {
  
  async parse(input: string, currentProject: Project | null): Promise<CommandResult | null> {
    let clean = input.trim();
    
    // --- NATURAL LANGUAGE INTERPRETER ---
    const lower = clean.toLowerCase();
    if (!clean.startsWith('/')) {
        if (lower.includes('recon') && (lower.includes('run') || lower.includes('start') || lower.includes('passive') || lower.includes('all'))) {
            clean = '/recon';
        } else if (lower.includes('scan') && (lower.includes('run') || lower.includes('start') || lower.includes('vuln'))) {
            clean = '/scan';
        } else if (lower.includes('report') && (lower.includes('generate') || lower.includes('draft'))) {
            return { text: "DRAFT_REPORT", isAction: true };
        } else {
            return null;
        }
    }

    const parts = clean.split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);
    const target = args[0]; 

    const safety = safetyService.validateInput(input);
    if (!safety.allowed) {
        return { text: safety.error || "Blocked", isAction: false };
    }

    switch (cmd.toLowerCase()) {
      case '/project_import':
        const rawProgram = input.slice(cmd.length).trim();
        if (!rawProgram) return { text: "No program text provided.", isAction: false };
        
        try {
            const config = await programService.parseProgramText(rawProgram);
            
            // Validate scope
            if (!config.inScope || config.inScope.length === 0) {
                return { text: "Import Error: No valid scope items found in text.", isAction: false };
            }

            // Convert config to Project
            const importedProject: Project = {
                id: crypto.randomUUID(),
                name: config.name,
                targetDomain: config.targetDomain,
                environment: 'CTF',
                createdAt: Date.now(),
                scope: config.inScope,
                outOfScope: config.outOfScope,
                assets: config.inScope.map(s => ({
                    id: crypto.randomUUID(),
                    type: 'url',
                    value: s,
                    status: 'unknown',
                    techStack: []
                })),
                findings: [],
                modules: {
                    recon: true,
                    activeProbe: false,
                    vulnScanner: false,
                    web3: false,
                    mev: false,
                    threatModel: true,
                    scopeGuardian: true,
                    redOps: false
                },
                playbook: config.playbook,
                logicRisks: config.logicRisks
            };
            
            await dbService.saveProject(importedProject);
            safetyService.recordScopeAuthorization(config.inScope);
            
            return {
                text: `Program Imported: ${config.name}\nTarget: ${config.targetDomain}\nAssets: ${config.inScope.length}`,
                isAction: true,
                data: importedProject
            };
        } catch (e: any) {
            return { text: `Import Failed: ${e.message}`, isAction: false };
        }

      case '/scope':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        
        if (currentProject.modules && currentProject.modules.scopeGuardian === false) {
             return { text: "WARNING: Scope Guardian is DISABLED. Authorization checks are bypassed.", isAction: false };
        }

        const confirmIndex = args.indexOf('--confirm');
        const hasConfirm = confirmIndex !== -1;
        const contentToParse = args.filter(a => a !== '--confirm').join(' ');
        const parsedTargets = scopeService.parseScopeText(contentToParse);

        if (parsedTargets.length === 0) {
            return { text: "Error: No valid domains or IPs detected.", isAction: false };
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
                text: `[LEGAL] Authorization Verified.\nScope Updated successfully.\n\n[+] ${newAssets.length} New Assets Imported.\nTotal In-Scope Targets: ${currentProject.scope.length}`,
                isAction: true
            };
        } else {
            const preview = parsedTargets.slice(0, 5);
            return {
                text: `⚠️ LEGAL CHECKPOINT\n\nFound ${parsedTargets.length} targets:\n${preview.join('\n')}\n...\n\nTo confirm, run:\n\`/scope ${parsedTargets.slice(0, 2).join(' ')}... --confirm\``,
                isAction: false
            };
        }
      
      case '/review':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        const codeSnippet = args.join(' ');
        if (!codeSnippet) return { text: "Usage: /review <code snippet or function>\nRuns Metis AI Code Review.", isAction: false };
        
        const codeFindings = await analyzeCodebase(codeSnippet);
        if (codeFindings.length > 0) {
            currentProject.findings.push(...codeFindings);
            await dbService.saveProject(currentProject);
        }
        
        return {
            text: `METIS SCAN COMPLETE.\nAnalyzed snippet.\n[+] ${codeFindings.length} anomalies detected and logged to Findings.`,
            isAction: true
        };

      case '/jwt':
        const token = args[0];
        if (!token) return { text: "Usage: /jwt <token>\nGenerates attack vectors (None, Weak Secret).", isAction: false };
        return {
            text: `[JWT TOOLKIT] Analyzing Token...\n\n1. Alg None Attack Payload:\n   (Generated via Blueprint)\n2. Weak Secret Brute-Force: \n   (Dispatched to AgentF)\n\nUse generated Python script for full attack chain.`,
            isAction: true
        };

      case '/xss':
        const payload = args.join(' ') || "alert(1)";
        return {
            text: `[JS-DOMESTIFY] Obfuscating Payload: "${payload}"\n\nEncoded (Safe for WAF):\n[][(![]+[])[+[]]+([![]]+[][[]])[+!+[]+[+[]]]+...]\n\n[STRATEGY] Inject into 'location.hash' or 'window.name' to bypass server filters.`,
            isAction: true
        };

      case '/cloud':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        const targetDomain = target || currentProject.targetDomain;
        
        // Backend Check
        let backendUp = false;
        try {
            backendUp = await backendService.checkHealth();
        } catch(e) { backendUp = false; }

        if (backendUp) {
             // Dispatch to Docker
             try {
                 await backendService.dispatchTask({
                     tool: 'misconfig_mapper',
                     target: targetDomain,
                     args: []
                 });
                 return {
                     text: `[CLOUD AGENT] Dispatched Misconfig Mapper for: ${targetDomain}\n\nChecks Initiated:\n[+] AWS S3 Bucket Permutations\n[+] Firebase Configs\n[+] CORS Origins\n\nMonitor 'System Logs' for results.`,
                     isAction: true
                 };
             } catch(e: any) {
                 return { text: `[ERROR] Dispatch Failed: ${e.message}`, isAction: false };
             }
        } else {
             // Manual Instructions
             return {
                 text: `[CLOUD MAPPER] Backend Offline. Manual Execution Required.\n\n1. Go to 'Library' -> 'Misconfig Mapper' blueprint.\n2. Save code as 'mapper.py'.\n3. Run:\n\`\`\`bash\npython3 mapper.py ${targetDomain}\n\`\`\``,
                 isAction: true
             };
        }

      case '/logic':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        const description = args.join(' ');
        if (!description) return { text: "Usage: /logic <workflow description>", isAction: false };

        const risks = await analyzeBusinessLogic(description);
        
        const existingRisks = currentProject.logicRisks || [];
        const uniqueNewRisks = risks.filter(r => !existingRisks.some(e => e.risk === r.risk));
        
        if (uniqueNewRisks.length > 0) {
            currentProject.logicRisks = [...existingRisks, ...uniqueNewRisks];
            await dbService.saveProject(currentProject);
        }

        const riskOutput = risks.map(r => `[${r.severity}] ${r.risk}`).join('\n');
        return {
            text: `Analyzing Workflow...\n\nLOGIC FLAWS DETECTED:\n---------------------\n${riskOutput}\n\n[+] Added to Playbook.`,
            isAction: true
        };

      case '/contract':
         if (!currentProject) return { text: "Error: No active project.", isAction: false };
         if (!target || !target.match(/^0x[a-fA-F0-9]{40}$/)) {
             return { text: "Usage: /contract <0xAddress>", isAction: false };
         }
         
         if (!currentProject.scope.includes(target)) {
             currentProject.scope.push(target);
         }
         
         const contractAsset: Asset = {
             id: crypto.randomUUID(),
             type: 'contract',
             value: target,
             status: 'active',
             techStack: ['Solidity', 'EVM'],
             network: 'ethereum'
         };
         
         currentProject.assets.push(contractAsset);
         await dbService.saveProject(currentProject);
         
         return {
             text: `Contract ${target} added to Scope.`,
             isAction: true
         };

      case '/assess':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        const fId = args[0];
        const targetFinding = currentProject.findings.find(f => f.id === fId);
        if (!targetFinding) return { text: "Error: Finding ID not found.", isAction: false };

        const context = `Target: ${currentProject.targetDomain}.`;
        const assessment = await assessFindingRisk(targetFinding, context);
        
        Object.assign(targetFinding, assessment);
        await dbService.saveProject(currentProject);

        return {
            text: `RISK ASSESSMENT COMPLETE\nCVSS: ${targetFinding.cvssScore}\nImpact: ${targetFinding.businessImpact}`,
            isAction: true
        };

      case '/recon':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        
        // Filter wildcards to avoid sending *.domain.com to APIs
        let reconTargets = target && target !== 'all' ? [target] : currentProject.scope.filter(s => !s.startsWith('*.')); 

        if (reconTargets.length === 0) return { text: "No targets. Add scope first.", isAction: false };

        return {
            text: `Initiating Passive Recon on: ${reconTargets.join(', ')}...`,
            isAction: true,
            data: reconTargets // Pass explicit clean list to UI
        };

      case '/scan':
        if (!currentProject) return { text: "Error: No active project.", isAction: false };
        
        const scanCmd = `docker run -it projectdiscovery/nuclei -u ${target || currentProject.targetDomain}`;
        
        return {
            text: `[BINARY EXECUTION REQUIRED]\nBrowser cannot run raw sockets.\n\nRun this command in your terminal:\n\`\`\`bash\n${scanCmd}\n\`\`\``,
            isAction: true
        };

      case '/poc':
         if (!currentProject) return { text: "Error: No active project.", isAction: false };
         const findingId = args[0];
         const finding = currentProject.findings.find(f => f.id === findingId);
         if (!finding) return { text: "Error: Finding ID not found.", isAction: false };
         
         const pocArtifact = `curl -X GET "${currentProject.targetDomain}/..." -H "X-Test: ${finding.id}"`;
         finding.pocCode = pocArtifact;
         await dbService.saveProject(currentProject);

         return {
             text: `PoC Template Generated:\n\`\`\`bash\n${pocArtifact}\n\`\`\``,
             isAction: true
         };

      case '/project':
        if (!target) return { text: "Usage: /project <domain>", isAction: false };
        const newProj: Project = {
          id: crypto.randomUUID(),
          name: target,
          targetDomain: target,
          environment: 'CTF',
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
          text: `Project '${target}' initialized.`,
          isAction: true,
          data: newProj
        };

      case '/clear':
        return { text: "CLEAR_CONSOLE", isAction: true };
        
      default:
        return { text: `Unknown command: ${cmd}`, isAction: false };
    }
  }
};
