import React, { useMemo, useState } from 'react';
import { Project, ReconLog, Finding, IntelRecord, ProjectModules } from '../types';
import { dbService } from '../services/db';
import { findingService } from '../services/findingService';
import { extractDefensivePatterns, generateThreatModel, generateInvariantTest } from '../services/geminiService';
import { dataPipelineService } from '../services/dataPipelineService';
import { TOKEN_LOGIC_LIBRARY } from '../services/tokenLogicLibrary';

interface OperationsDashboardProps {
  project: Project;
  onRunCommand?: (command: string) => void;
  reconLogs?: ReconLog[];
  reconStatus?: { processed: number; total: number; running: boolean };
}

type Tab = 'overview' | 'assets' | 'findings' | 'strategy';

// Default modules if legacy project loaded
const DEFAULT_MODULES: ProjectModules = {
    recon: true,
    activeProbe: false,
    vulnScanner: false,
    web3: false,
    mev: false,
    threatModel: true,
    scopeGuardian: true,
    redOps: false
};

// --- SUB-COMPONENTS (Moved to top for visibility) ---

const ModuleSwitch = ({ label, active, onClick, icon, isCritical, isDanger }: any) => (
    <div onClick={onClick} className={`cursor-pointer p-3 rounded-lg border flex flex-col justify-between h-20 transition-all relative overflow-hidden group ${active ? 'bg-cyber-900 border-cyber-accent/50' : 'bg-cyber-800/50 border-cyber-700 grayscale opacity-60'}`}>
        <div className="flex justify-between items-start">
            <span className="text-lg group-hover:scale-110 transition-transform">{icon}</span>
            <div className={`w-2 h-2 rounded-full ${active ? (isDanger ? 'bg-red-500 shadow-[0_0_5px_#ff0000]' : 'bg-cyber-accent shadow-[0_0_5px_#00f0ff]') : 'bg-red-900'}`}></div>
        </div>
        <span className={`font-mono text-[10px] font-bold tracking-wider ${isDanger && active ? 'text-red-400' : 'text-gray-300'}`}>{label}</span>
        {isCritical && active && <div className="absolute inset-0 border border-cyber-accent/20 rounded-lg pointer-events-none"></div>}
        {isDanger && active && <div className="absolute inset-0 border border-red-500/20 rounded-lg pointer-events-none animate-pulse"></div>}
    </div>
);

const TabButton = ({ label, count, active, onClick, isDanger }: any) => (
    <button 
        onClick={onClick}
        className={`px-6 py-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2
            ${active 
                ? (isDanger ? 'border-cyber-danger text-cyber-danger' : 'border-cyber-accent text-cyber-accent') 
                : 'border-transparent text-cyber-dim hover:text-white'}
        `}
    >
        {label}
        {count !== undefined && <span className="bg-cyber-900 px-1.5 py-0.5 rounded text-[10px] opacity-70">{count}</span>}
    </button>
);

const StatCard = ({ label, value, icon, isDanger }: any) => (
    <div className={`p-4 rounded-lg border ${isDanger ? 'bg-red-500/10 border-red-500/30' : 'bg-cyber-800 border-cyber-700'}`}>
        <div className="flex justify-between mb-2">
            <span className="text-[10px] font-mono text-cyber-dim uppercase">{label}</span>
            <span>{icon}</span>
        </div>
        <div className={`text-2xl font-bold font-mono ${isDanger ? 'text-red-400' : 'text-white'}`}>{value}</div>
    </div>
);

const ActionButton = ({ label, desc, icon, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled} className={`flex items-center gap-3 p-3 text-left bg-cyber-900 border border-cyber-700 rounded hover:border-cyber-accent transition-all group ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        <div className="text-2xl group-hover:scale-110 transition-transform">{icon}</div>
        <div>
            <div className={`text-xs font-bold ${disabled ? 'text-gray-500' : 'text-white group-hover:text-cyber-accent'}`}>{label}</div>
            <div className="text-[10px] text-cyber-dim">{desc}</div>
        </div>
    </button>
);

// --- MAIN COMPONENT ---

export const OperationsDashboard: React.FC<OperationsDashboardProps> = ({ 
    project, 
    onRunCommand, 
    reconLogs = [],
    reconStatus = { processed: 0, total: 0, running: false }
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [isAddingFinding, setIsAddingFinding] = useState(false);
  const [findingNotes, setFindingNotes] = useState("");
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  
  // Strategy State
  const [threatContext, setThreatContext] = useState("");
  const [isGeneratingThreats, setIsGeneratingThreats] = useState(false);
  const [selectedTokenStandard, setSelectedTokenStandard] = useState<string | null>(null);

  // Ensure modules exist
  const modules = project.modules || DEFAULT_MODULES;

  const stats = useMemo(() => ({
      totalAssets: project.assets.length,
      vulns: project.findings.length,
      critical: project.findings.filter(f => f.severity === 'Critical').length,
      high: project.findings.filter(f => f.severity === 'High').length
  }), [project]);

  // Findings Filter & Sort Logic
  const filteredFindings = useMemo(() => {
      let res = project.findings;
      if (filterSeverity !== 'ALL') {
          res = res.filter(f => f.severity === filterSeverity);
      }
      // Sort: Critical -> High -> Medium -> Low -> Info
      const severityRank: Record<string, number> = { 'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3, 'Info': 4 };
      return [...res].sort((a, b) => (severityRank[a.severity] ?? 99) - (severityRank[b.severity] ?? 99));
  }, [project.findings, filterSeverity]);

  const handleAction = (cmd: string) => onRunCommand?.(cmd);

  const toggleModule = async (key: keyof ProjectModules) => {
      const updatedModules = { ...modules, [key]: !modules[key] };
      const updatedProject = { ...project, modules: updatedModules };
      
      // If turning off Scope Guardian, warn user
      if (key === 'scopeGuardian' && modules.scopeGuardian === true) {
          const confirm = window.confirm("WARNING: Disabling Scope Guardian removes safety checks for authorization. Are you sure?");
          if (!confirm) return;
      }
      
      // If turning on Red Ops
      if (key === 'redOps' && modules.redOps === false) {
           const confirm = window.confirm("ADVERSARIAL SIMULATION MODE\n\nEnabling Red Ops unlocks blueprints for C2 Agents, Persistence, and Exfiltration.\n\nEnsure this is only used in AUTHORIZED environments (CTF/Red Team). Proceed?");
           if (!confirm) return;
      }

      await dbService.saveProject(updatedProject);
      // Trigger refresh
      if (onRunCommand) onRunCommand("REFRESH_PROJECT");
  };

  const handleAddFinding = async () => {
      if (!findingNotes.trim()) return;
      try {
          const newFinding = await findingService.createFindingFromNotes(findingNotes, { project });
          await dbService.saveFinding(newFinding);
          onRunCommand?.("REFRESH_PROJECT");
          setFindingNotes("");
          setIsAddingFinding(false);
      } catch (e) { alert("Failed to add finding"); }
  };

  const handleGenerateThreats = async () => {
      if (!modules.threatModel) {
          alert("Enable Threat Model Agent first.");
          return;
      }
      setIsGeneratingThreats(true);
      try {
          const model = await generateThreatModel(threatContext || project.targetDomain);
          project.threatModel = model;
          await dbService.saveProject(project);
          onRunCommand?.("REFRESH_PROJECT");
      } catch(e) { alert("Generation failed"); }
      finally { setIsGeneratingThreats(false); }
  };

  return (
    <div className="h-full flex flex-col bg-[#0b0c15]">
        {/* SUB-NAV */}
        <div className="flex px-6 border-b border-cyber-700 bg-cyber-900/50 backdrop-blur-md sticky top-0 z-20">
            <TabButton label="OVERVIEW" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
            <TabButton label="ASSETS" count={stats.totalAssets} active={activeTab === 'assets'} onClick={() => setActiveTab('assets')} />
            <TabButton label="VULNERABILITIES" count={stats.vulns} active={activeTab === 'findings'} onClick={() => setActiveTab('findings')} isDanger={stats.vulns > 0} />
            <TabButton label="STRATEGY LAB" active={activeTab === 'strategy'} onClick={() => setActiveTab('strategy')} />
        </div>

        {/* CONTENT AREA */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            
            {/* --- OVERVIEW TAB --- */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Stats Row */}
                    <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
                        <StatCard label="ASSETS IDENTIFIED" value={stats.totalAssets} icon="📡" />
                        <StatCard label="CRITICAL RISKS" value={stats.critical} icon="☣️" isDanger={stats.critical > 0} />
                        <StatCard label="HIGH RISKS" value={stats.high} icon="🔥" isDanger={stats.high > 0} />
                        <StatCard label="ENVIRONMENT" value={project.environment} icon="🌐" />
                    </div>

                    {/* Left Col: Actions & Modules */}
                    <div className="lg:col-span-2 space-y-6">
                        
                        {/* ACTIVE MODULES MATRIX */}
                        <div className="bg-cyber-800 border border-cyber-700 rounded-lg p-6">
                             <div className="flex justify-between items-center mb-4">
                                <h3 className="font-mono font-bold text-white">ACTIVE MODULES MATRIX</h3>
                                <span className="text-[10px] text-cyber-dim font-mono">TOGGLE AGENTS</span>
                             </div>
                             <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                 <ModuleSwitch label="RECON AGENT" active={modules.recon} icon="🔭" onClick={() => toggleModule('recon')} />
                                 <ModuleSwitch label="ACTIVE PROBE" active={modules.activeProbe} icon="🔌" onClick={() => toggleModule('activeProbe')} />
                                 <ModuleSwitch label="VULN SCANNER" active={modules.vulnScanner} icon="💉" onClick={() => toggleModule('vulnScanner')} />
                                 <ModuleSwitch label="WEB3 AUDITOR" active={modules.web3} icon="⛓️" onClick={() => toggleModule('web3')} />
                                 <ModuleSwitch label="MEV SNIPER" active={modules.mev} icon="💸" onClick={() => toggleModule('mev')} />
                                 <ModuleSwitch label="THREAT MODEL" active={modules.threatModel} icon="🧠" onClick={() => toggleModule('threatModel')} />
                                 <ModuleSwitch label="RED OPS" active={modules.redOps} icon="👹" onClick={() => toggleModule('redOps')} isDanger />
                                 <ModuleSwitch label="SCOPE GUARD" active={modules.scopeGuardian} icon="🛡️" onClick={() => toggleModule('scopeGuardian')} isCritical />
                             </div>
                        </div>

                        {/* Quick Actions */}
                        <div className="bg-cyber-800 border border-cyber-700 rounded-lg p-6">
                            <h3 className="font-mono font-bold text-white mb-4">MISSION ACTIONS</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <ActionButton label="RUN RECONNAISSANCE" desc="Passive Subdomain Enum" icon="🔭" onClick={() => handleAction('/recon')} disabled={!modules.recon} />
                                <ActionButton label="THREAT MODEL" desc="Generate AI Attack Vectors" icon="🧠" onClick={() => setActiveTab('strategy')} disabled={!modules.threatModel} />
                                <ActionButton label="ADD FINDING" desc="Log Manual Vulnerability" icon="📝" onClick={() => { setActiveTab('findings'); setIsAddingFinding(true); }} />
                                <ActionButton label="GENERATE REPORT" desc="Export Markdown" icon="📄" onClick={() => handleAction("DRAFT_REPORT")} />
                            </div>
                        </div>
                    </div>

                    {/* Recon Feed */}
                    <div className="bg-cyber-900 border border-cyber-700 rounded-lg p-0 flex flex-col h-auto max-h-[600px]">
                        <div className="p-3 border-b border-cyber-700 bg-black/20 flex justify-between items-center">
                            <span className="text-xs font-mono font-bold text-cyber-dim">SYSTEM LOGS</span>
                            {reconStatus.running && <span className="animate-pulse text-cyber-accent text-xs">● LIVE</span>}
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 font-mono text-[10px] space-y-1 custom-scrollbar">
                            {reconLogs.length === 0 && <div className="text-center text-cyber-dim mt-10">No logs available.</div>}
                            {reconLogs.slice().reverse().map(log => (
                                <div key={log.id} className={`${log.status === 'error' ? 'text-red-400' : 'text-gray-400'}`}>
                                    <span className="opacity-50">[{new Date(log.timestamp).toLocaleTimeString()}]</span> {log.message}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* --- ASSETS TAB --- */}
            {activeTab === 'assets' && (
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h2 className="text-xl font-bold text-white">Asset Inventory</h2>
                        <button onClick={() => handleAction('/recon')} disabled={!modules.recon} className="px-4 py-2 bg-cyber-accent text-cyber-900 font-bold text-xs rounded hover:bg-cyan-400 disabled:opacity-50">↻ RESCAN SCOPE</button>
                    </div>
                    <div className="bg-cyber-800 border border-cyber-700 rounded-lg overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-cyber-900 text-cyber-dim font-mono text-xs uppercase">
                                <tr>
                                    <th className="p-4">Target</th>
                                    <th className="p-4">Type</th>
                                    <th className="p-4">Tech Stack</th>
                                    <th className="p-4 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-cyber-700">
                                {project.assets.map(asset => (
                                    <tr key={asset.id} className="hover:bg-cyber-700/50 transition-colors">
                                        <td className="p-4 font-mono text-white">{asset.value}</td>
                                        <td className="p-4 text-cyber-dim">{asset.type}</td>
                                        <td className="p-4">
                                            <div className="flex gap-2">
                                                {asset.techStack?.map((t, i) => (
                                                    <span key={i} className="px-2 py-0.5 bg-cyber-900 rounded text-[10px] text-cyber-accent border border-cyber-700">{t}</span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="p-4 text-right">
                                            <span className={`px-2 py-1 rounded text-[10px] font-bold ${asset.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-gray-700 text-gray-400'}`}>
                                                {asset.status.toUpperCase()}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {project.assets.length === 0 && (
                            <div className="p-8 text-center text-cyber-dim">No assets found. Run reconnaissance to populate.</div>
                        )}
                    </div>
                </div>
            )}

            {/* --- FINDINGS TAB --- */}
            {activeTab === 'findings' && (
                <div className="space-y-4">
                    <div className="flex flex-col gap-4">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-bold text-white">Vulnerability Feed</h2>
                            <button onClick={() => setIsAddingFinding(!isAddingFinding)} className="px-4 py-2 bg-cyber-danger text-white font-bold text-xs rounded hover:bg-red-600">+ LOG VULN</button>
                        </div>
                        
                        {/* Filter Controls */}
                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                            <span className="text-[10px] font-mono text-cyber-dim mr-2 shrink-0">SEVERITY FILTER:</span>
                            {['ALL', 'Critical', 'High', 'Medium', 'Low', 'Info'].map(sev => (
                                <button 
                                    key={sev}
                                    onClick={() => setFilterSeverity(sev)}
                                    className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all whitespace-nowrap ${
                                        filterSeverity === sev 
                                        ? (sev === 'ALL' ? 'bg-cyber-accent text-cyber-900 border-cyber-accent' : 
                                           sev === 'Critical' ? 'bg-red-500 text-white border-red-500' :
                                           sev === 'High' ? 'bg-orange-500 text-black border-orange-500' :
                                           sev === 'Medium' ? 'bg-yellow-500 text-black border-yellow-500' :
                                           sev === 'Low' ? 'bg-blue-500 text-white border-blue-500' :
                                           'bg-gray-500 text-white border-gray-500')
                                        : 'bg-transparent border-cyber-700 text-cyber-dim hover:border-cyber-500 hover:text-white'
                                    }`}
                                >
                                    {sev} {sev !== 'ALL' && <span className="ml-1 opacity-60 text-[9px]">({project.findings.filter(f => f.severity === sev).length})</span>}
                                </button>
                            ))}
                        </div>
                    </div>

                    {isAddingFinding && (
                        <div className="bg-cyber-800 p-4 rounded border border-cyber-700 mb-4 animate-in slide-in-from-top-2">
                            <textarea 
                                value={findingNotes}
                                onChange={(e) => setFindingNotes(e.target.value)}
                                className="w-full bg-cyber-900 border border-cyber-700 rounded p-3 text-sm text-white focus:border-cyber-accent focus:outline-none min-h-[100px]"
                                placeholder="Describe the vulnerability (Title, Severity, Steps)..."
                            />
                            <div className="flex justify-end gap-2 mt-2">
                                <button onClick={() => setIsAddingFinding(false)} className="px-3 py-1 text-xs text-cyber-dim hover:text-white">CANCEL</button>
                                <button onClick={handleAddFinding} className="px-4 py-2 bg-cyber-accent text-cyber-900 font-bold text-xs rounded">SAVE FINDING</button>
                            </div>
                        </div>
                    )}

                    <div className="grid gap-4">
                        {filteredFindings.map(f => (
                            <div key={f.id} className="bg-cyber-800 border-l-4 border-cyber-danger p-4 rounded shadow-lg flex justify-between items-start group">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${f.severity === 'Critical' ? 'bg-red-500 text-white' : f.severity === 'High' ? 'bg-orange-500 text-black' : 'bg-yellow-500 text-black'}`}>
                                            {f.severity}
                                        </span>
                                        <h3 className="font-bold text-white">{f.title}</h3>
                                    </div>
                                    <p className="text-sm text-cyber-dim line-clamp-2">{f.description}</p>
                                </div>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button disabled={!modules.threatModel} onClick={() => onRunCommand?.(`/assess ${f.id}`)} className="px-2 py-1 bg-cyber-900 text-[10px] text-cyber-accent border border-cyber-700 rounded disabled:opacity-50">AI ASSESS</button>
                                    <button onClick={() => onRunCommand?.(`/poc ${f.id}`)} className="px-2 py-1 bg-cyber-900 text-[10px] text-cyber-accent border border-cyber-700 rounded">GEN POC</button>
                                </div>
                            </div>
                        ))}
                        {filteredFindings.length === 0 && <div className="text-center text-cyber-dim p-8 border border-dashed border-cyber-700 rounded">No vulnerabilities found matching this filter.</div>}
                    </div>
                </div>
            )}

            {/* --- STRATEGY TAB --- */}
            {activeTab === 'strategy' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
                    {/* Playbook Column */}
                    <div className="bg-cyber-800 border border-cyber-700 rounded-lg p-6 overflow-y-auto">
                        <h3 className="font-mono font-bold text-cyber-accent mb-4">TACTICAL PLAYBOOK</h3>
                        {project.playbook ? (
                            <div className="space-y-6">
                                <div className="bg-black/20 p-4 rounded border-l-2 border-cyber-accent">
                                    <h4 className="text-xs font-bold text-cyber-dim mb-1">STRATEGY</h4>
                                    <p className="text-sm text-gray-300">{project.playbook.strategy}</p>
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-cyber-dim mb-2">PRIORITY TARGETS</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {project.playbook.priorityPaths.map((p,i) => <span key={i} className="px-2 py-1 bg-cyber-900 text-white text-xs rounded border border-cyber-700">{p}</span>)}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center p-8">
                                <p className="text-cyber-dim mb-4">No playbook generated.</p>
                                <button onClick={() => onRunCommand?.("GENERATE_PLAYBOOK")} className="px-4 py-2 bg-cyber-accent text-cyber-900 font-bold text-xs rounded">GENERATE TACTICS</button>
                            </div>
                        )}
                        
                        {/* Token Logic Library Viewer */}
                        <div className="mt-8 pt-8 border-t border-cyber-700">
                             <h3 className="font-mono font-bold text-cyber-accent mb-4 flex items-center gap-2">
                                <span>📚</span> TOKEN LOGIC LIBRARY
                             </h3>
                             <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                                 {Object.keys(TOKEN_LOGIC_LIBRARY).map(key => (
                                     <button 
                                        key={key}
                                        onClick={() => setSelectedTokenStandard(key)}
                                        className={`px-3 py-1 text-[10px] font-bold rounded border transition-colors whitespace-nowrap ${
                                            selectedTokenStandard === key 
                                            ? 'bg-cyber-accent text-cyber-900 border-cyber-accent' 
                                            : 'bg-cyber-900 text-cyber-dim border-cyber-700 hover:border-cyber-500'
                                        }`}
                                     >
                                         {key}
                                     </button>
                                 ))}
                             </div>
                             
                             {selectedTokenStandard && TOKEN_LOGIC_LIBRARY[selectedTokenStandard] ? (
                                 <div className="bg-black/30 p-4 rounded border border-cyber-700">
                                     <div className="flex justify-between items-start mb-2">
                                         <h4 className="text-sm font-bold text-white">{TOKEN_LOGIC_LIBRARY[selectedTokenStandard].name}</h4>
                                         <span className="text-[10px] bg-cyber-800 px-2 py-1 rounded text-cyber-dim">{selectedTokenStandard}</span>
                                     </div>
                                     
                                     <div className="mb-4">
                                         <span className="text-[10px] font-bold text-cyber-dim uppercase">Invariants</span>
                                         <ul className="mt-1 space-y-1">
                                             {TOKEN_LOGIC_LIBRARY[selectedTokenStandard].invariants.map((inv, i) => (
                                                 <li key={i} className="text-xs text-green-400 font-mono flex items-start gap-2">
                                                     <span>✓</span> {inv}
                                                 </li>
                                             ))}
                                         </ul>
                                     </div>
                                     
                                     <div>
                                         <span className="text-[10px] font-bold text-cyber-dim uppercase">Known Attack Vectors</span>
                                         <div className="mt-1 space-y-2">
                                             {TOKEN_LOGIC_LIBRARY[selectedTokenStandard].risks.map((risk, i) => (
                                                 <div key={i} className="p-2 bg-cyber-900 rounded border border-red-900/30">
                                                     <div className="flex justify-between text-xs mb-1">
                                                         <span className="font-bold text-red-400">{risk.name}</span>
                                                         <span className="text-[9px] uppercase border border-red-500/50 text-red-500 px-1 rounded">{risk.severity}</span>
                                                     </div>
                                                     <p className="text-[10px] text-gray-400 mb-1">{risk.description}</p>
                                                     <div className="text-[9px] font-mono text-cyber-dim bg-black/50 p-1 rounded">
                                                         CHECK: {risk.checkLogic}
                                                     </div>
                                                 </div>
                                             ))}
                                         </div>
                                     </div>
                                 </div>
                             ) : (
                                 <div className="text-xs text-cyber-dim italic">Select a standard to view invariants and known vulnerabilities.</div>
                             )}
                        </div>
                    </div>

                    {/* Threat Model Column */}
                    <div className="bg-cyber-800 border border-cyber-danger/50 rounded-lg p-6 overflow-y-auto">
                        <h3 className="font-mono font-bold text-cyber-danger mb-4">THREAT MODELING</h3>
                        {!modules.threatModel && <div className="mb-4 text-xs bg-red-900/20 text-red-400 p-2 border border-red-500/20 rounded">MODULE DISABLED</div>}
                        
                        {!project.threatModel ? (
                            <div className="flex flex-col gap-4">
                                <textarea 
                                    className="w-full h-32 bg-cyber-900 border border-cyber-700 rounded p-3 text-xs font-mono text-gray-300 focus:outline-none" 
                                    placeholder="Paste protocol logic or context here for analysis..."
                                    value={threatContext}
                                    onChange={(e) => setThreatContext(e.target.value)}
                                    disabled={!modules.threatModel}
                                />
                                <button 
                                    onClick={handleGenerateThreats} 
                                    disabled={isGeneratingThreats || !modules.threatModel}
                                    className="w-full py-2 bg-cyber-danger text-white font-bold font-mono text-xs rounded disabled:opacity-50"
                                >
                                    {isGeneratingThreats ? 'ANALYZING...' : 'GENERATE MODEL'}
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {project.threatModel.invariants.map(inv => (
                                    <div key={inv.id} className="p-3 bg-cyber-900/50 border border-cyber-700 rounded hover:border-cyber-danger transition-colors">
                                        <div className="text-xs font-bold text-white mb-1">{inv.description}</div>
                                        <div className="text-[10px] text-cyber-dim uppercase">{inv.type}</div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* NEW: BUSINESS LOGIC VECTORS */}
                        {project.logicRisks && project.logicRisks.length > 0 && (
                            <div className="mt-8 pt-8 border-t border-cyber-700">
                                <h3 className="font-mono font-bold text-orange-400 mb-4 flex items-center gap-2">
                                    <span>♟️</span> BUSINESS LOGIC VECTORS
                                </h3>
                                <div className="space-y-3">
                                    {project.logicRisks.map((risk, i) => (
                                        <div key={risk.id || i} className="p-3 bg-cyber-900/50 border border-orange-500/30 rounded relative group">
                                            <div className="flex justify-between items-start mb-1">
                                                <span className="text-xs font-bold text-orange-300">{risk.risk}</span>
                                                <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded border ${risk.severity === 'Critical' ? 'bg-red-900/50 border-red-500 text-red-400' : 'bg-orange-900/50 border-orange-500 text-orange-400'}`}>
                                                    {risk.severity}
                                                </span>
                                            </div>
                                            <div className="text-[10px] text-cyber-dim mb-2 font-mono">{risk.workflow}</div>
                                            <div className="bg-black/40 p-2 rounded text-[10px] font-mono text-gray-400 break-words">
                                                {risk.testCase}
                                            </div>
                                            <button 
                                                onClick={() => navigator.clipboard.writeText(risk.testCase)}
                                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 bg-cyber-700 rounded hover:text-white transition-opacity"
                                                title="Copy Test Case"
                                            >
                                                📋
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};