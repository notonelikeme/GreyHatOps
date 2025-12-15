
import { Project, ReconLog, AgentStatus } from "../types";
import { generateJSON } from "./geminiService";
import { reconService } from "./reconService";
import { backendService } from "./backendService";

export const autoPilotService = {
    /**
     * 1. ANALYZE SCOPE
     * 2. DETERMINE TOOLS
     * 3. EXECUTE (REAL) OR DELEGATE (CLI GENERATION)
     */
    async start(
        project: Project, 
        updateLog: (text: string) => void,
        updateStatus: (status: AgentStatus) => void,
        onReconLog: (log: ReconLog) => void
    ) {
        updateStatus(AgentStatus.THINKING);
        updateLog(`[AUTOPILOT] Engaging Neural Hive for target: ${project.targetDomain}...`);
        
        // Check Backend Uplink
        const isBackendOnline = await backendService.checkHealth();
        if (isBackendOnline) {
            updateLog(`[SYSTEM] UPLINK ESTABLISHED: Local Execution Plane (Docker) is ONLINE.`);
        } else {
            updateLog(`[SYSTEM] UPLINK OFFLINE: Binary tools will generate manual CLI commands.`);
        }

        // 1. LLM DECISION PHASE
        const availableTools = [
            "Subfinder (Passive API)",
            "Amass (Active - Requires Backend)", 
            "Httprobe (Active - Requires Backend)",
            "Nuclei (Vuln Scan - Requires Backend)",
            "Subjack (Takeover - Requires Backend)",
            "Kiterunner (API Scanner - Requires Backend)",
            "UniswapRouter (Web3 API)"
        ];

        const prompt = `
            You are the Greyhat Mission Commander.
            Target Scope: ${JSON.stringify(project.scope)}
            Primary Domain: ${project.targetDomain}
            Backend Available: ${isBackendOnline}
            
            Available Arsenal: ${JSON.stringify(availableTools)}

            TASK:
            Analyze the target. Determine the optimal attack chain. 
            Select the best 3-4 tools to run.
            
            RETURN JSON ONLY:
            {
                "analysis": "Brief tactical analysis.",
                "plan": [
                    {
                        "step": 1,
                        "tool": "Tool Name",
                        "tool_slug": "amass|nuclei|subfinder|subjack|kiterunner", 
                        "target": "Specific Domain or 'ALL'",
                        "reasoning": "Why this tool?",
                        "command_signature": "CLI command (fallback)"
                    }
                ]
            }
        `;

        let plan;
        try {
            plan = await generateJSON(prompt);
        } catch (e) {
            updateLog(`[AUTOPILOT] Planning Failed: ${e}`);
            updateStatus(AgentStatus.ERROR);
            return;
        }

        updateStatus(AgentStatus.GENERATING);
        updateLog(`[AUTOPILOT] STRATEGY LOCKED: ${plan.analysis}`);
        
        // 2. EXECUTION PHASE
        for (const step of plan.plan) {
            updateLog(`\n--- STEP ${step.step}: ${step.tool} ---`);
            updateLog(`[REASONING] ${step.reasoning}`);

            const toolName = step.tool.toLowerCase();

            // A. Browser-Native Execution (Real API Calls)
            if (toolName.includes('subfinder') || toolName.includes('passive')) {
                updateLog(`[SYSTEM] Executing Browser-Native API Recon...`);
                await reconService.runBatchRecon(project.scope, onReconLog, 5); 
                updateLog(`[SYSTEM] Asset Graph Updated.`);
            }
            // B. Web3 Execution (Real RPC Calls)
            else if (toolName.includes('uniswap') || toolName.includes('contract') || toolName.includes('web3')) {
                 updateLog(`[SYSTEM] Querying Live On-Chain State...`);
                 await reconService.runBatchRecon([project.targetDomain], onReconLog);
            }
            // C. Binary Execution (Backend API or CLI Fallback)
            else {
                const toolSlug = step.tool_slug || 'nuclei';
                let args: string[] = [];

                // Configure specific arguments for binary tools
                if (toolSlug === 'subjack') {
                    args = ["-w", "subdomains.txt", "-t", "100", "-ssl", "-c", "fingerprints.json", "-v", "3"];
                } else if (toolSlug === 'kiterunner') {
                    args = ["scan", project.targetDomain, "-w", "routes-large.kite"];
                } else if (toolSlug === 'nuclei') {
                    args = ["-silent", "-json"];
                }

                if (isBackendOnline) {
                    // REAL BACKEND CALL
                    updateLog(`[UPLINK] Dispatching task to Agent Swarm via API...`);
                    try {
                        const response = await backendService.dispatchTask({
                            tool: toolSlug,
                            target: project.targetDomain,
                            args: args
                        });
                        updateLog(`[ORCHESTRATOR] Task Accepted: ${response.taskId}`);
                        updateLog(`[STATUS] ${response.status}: ${response.message}`);
                    } catch (e: any) {
                        updateLog(`[ERROR] API Dispatch Failed: ${e.message}`);
                    }
                } else {
                    // MANUAL CLI FALLBACK
                    updateLog(`[SYSTEM] Tool requires Binary Execution Environment (Backend Offline).`);
                    updateLog(`[ACTION] Execute this manually in your terminal:`);
                    updateLog(`\n$ ${step.command_signature}\n`);
                }
            }
        }

        updateLog(`\n[AUTOPILOT] MISSION CYCLE COMPLETE.`);
        updateStatus(AgentStatus.IDLE);
    }
};
