
import React, { useMemo, useState, useEffect } from 'react';
import { Project, ReconLog, ProjectModules } from '../types';
import { dbService } from '../services/db';
import { findingService } from '../services/findingService';
import { generateThreatModel } from '../services/geminiService';
import { backendService } from '../services/backendService';
import { TOKEN_LOGIC_LIBRARY } from '../services/tokenLogicLibrary';

interface OperationsDashboardProps {
  project: Project;
  onRunCommand?: (command: string) => void;
  reconLogs?: ReconLog[];
  reconStatus?: { processed: number; total: number; running: boolean };
}

type Tab = 'overview' | 'assets' | 'findings' | 'strategy';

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

const TOOLS_LIST = [
    { name: "Amass", cat: "Recon", status: "READY" },
    { name: "Httprobe", cat: "Probe", status: "READY" },
    { name: "Metis", cat: "Code", status: "READY" },
    { name: "Nuclei", cat: "Vuln", status: "READY" },
    { name: "CloudMapper", cat: "Cloud", status: "READY" }
];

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
  const [threatContext, setThreatContext] = useState("");
  const [isGeneratingThreats, setIsGeneratingThreats] = useState(false);
  const [backendOnline, setBackendOnline] = useState(false);

  useEffect(() => {
      const check = async () => {
          try {
              const status = await backendService.checkHealth();
              setBackendOnline(status);
          } catch(e) {
              setBackendOnline(false);
          }
      };
      check();
      const interval = setInterval(check, 10000); 
      return () => clearInterval(interval);
  }, []);

  const modules = project.modules || DEFAULT_MODULES;

  const stats = useMemo(() => ({
      totalAssets: project.assets.length,
      vulns: project.findings.length,
      critical: project.findings.filter(f => f.severity === 'Critical').length,
      high: project.findings.filter(f => f.severity === 'High').length
  }), [project]);

  const filteredFindings = useMemo(() => {
      let res = project.findings;
      if (filterSeverity !== 'ALL') {
          res = res.filter(f => f.severity === filterSeverity);
      }
      const severityRank: Record<string, number> = { 'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3, 'Info': 4 };
      return [...res].sort((a, b) => (severityRank[a.severity] ?? 99) - (severityRank[b.severity] ?? 99));
  }, [project.findings, filterSeverity]);

  const handleAction = (cmd: string) => onRunCommand?.(cmd);

  const toggleModule = async (key: keyof ProjectModules) => {
      const updatedModules = { ...modules, [key]: !modules[key] };
      const updatedProject = { ...project, modules: updatedModules };
      if (key === 'scopeGuardian' && modules.scopeGuardian === true) {
          if (!window.confirm("WARNING: Disabling Scope Guardian removes safety checks. Continue?")) return;
      }
      await dbService.saveProject(updatedProject);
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
      if (!modules.threatModel) { alert("Enable Threat Model Agent first."); return; }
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
    <div className="h-full flex flex-col bg-[#05050a] text-gray-200">
        {/* Navigation Tabs */}
        <div className="flex justify-between items-center px-6 border-b border-cyber-700 bg-[#0a0a0f] sticky top-0 z-20">
            <div className="flex">
                <TabButton label="Overview" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
                <TabButton label={`Assets (${stats.totalAssets})`} active={activeTab === 'assets'} onClick={() => setActiveTab('assets')} />
                <TabButton label={`Findings (${stats.vulns})`} active={activeTab === 'findings'} onClick={() => setActiveTab('findings')} isDanger={stats.vulns > 0} />
                <TabButton label="Strategy Lab" active={activeTab === 'strategy'} onClick={() => setActiveTab('strategy')} />
            </div>
            
            <div className="flex items-center gap-2 pr-2">
                <span className={`w-2 h-2 rounded-full ${backendOnline ? 'bg-green-500 shadow-[0_0_5px_#0f0]' : 'bg-red-500'}`}></span>
                <span className={`text-[10px] font-mono font-bold ${backendOnline ? 'text-green-400' : 'text-red-400'}`}>
                    {backendOnline ? 'UPLINK ONLINE' : 'UPLINK OFFLINE'}
                </span>
            </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            
            {/* OVERVIEW */}
            {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
                        <StatCard label="Scope Size" value={stats.totalAssets} unit="ASSETS" />
                        <StatCard label="Critical" value={stats.critical} unit="ISSUES" isDanger />
                        <StatCard label="Total Vulns" value={stats.vulns} unit="FINDINGS" />
                        <StatCard label="Env Mode" value={project.environment} unit="ACTIVE" />
                    </div>

                    <div className="lg:col-span-2 space-y-6">
                        <div className="bg-[#0a0a0f] border border-cyber-700 rounded-xl p-6 shadow-lg">
                             <div className="flex justify-between items-center mb-6">
                                <h3 className="font-bold text-white text-sm tracking-wider">ACTIVE AGENT MATRIX</h3>
                             </div>
                             <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                 <ModuleSwitch label="RECON" active={modules.recon} icon="🔭" onClick={() => toggleModule('recon')} />
                                 <ModuleSwitch label="PROBE" active={modules.activeProbe} icon="🔌" onClick={() => toggleModule('activeProbe')} />
                                 <ModuleSwitch label="SCANNER" active={modules.vulnScanner} icon="💉" onClick={() => toggleModule('vulnScanner')} />
                                 <ModuleSwitch label="WEB3" active={modules.web3} icon="⛓️" onClick={() => toggleModule('web3')} />
                                 <ModuleSwitch label="MEV" active={modules.mev} icon="💸" onClick={() => toggleModule('mev')} />
                                 <ModuleSwitch label="THREAT" active={modules.threatModel} icon="🧠" onClick={() => toggleModule('threatModel')} />
                                 <ModuleSwitch label="RED OPS" active={modules.redOps} icon="👹" onClick={() => toggleModule('redOps')} isDanger />
                                 <ModuleSwitch label="GUARD" active={modules.scopeGuardian} icon="🛡️" onClick={() => toggleModule('scopeGuardian')} isCritical />
                             </div>
                        </div>

                        <div className="bg-[#0a0a0f] border border-cyber-700 rounded-xl p-6 shadow-lg">
                            <h3 className="font-bold text-white text-sm tracking-wider mb-4">QUICK ACTIONS</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <ActionButton label="Start Recon" desc="Enum Subdomains" onClick={() => handleAction('/recon')} disabled={!modules.recon} />
                                <ActionButton label="Metis Code Audit" desc="Review Source Code" onClick={() => handleAction("/review")} />
                                <ActionButton label="JWT Lab" desc="Attack Tokens" onClick={() => handleAction("/jwt")} />
                                <ActionButton label="Cloud Mapper" desc="Check Misconfigs" onClick={() => handleAction("/cloud")} />
                                <ActionButton label="JS-DOMestify" desc="Obfuscate XSS" onClick={() => handleAction("/xss")} />
                                <ActionButton label="Draft Report" desc="Generate Markdown" onClick={() => handleAction("DRAFT_REPORT")} />
                            </div>
                        </div>
                    </div>

                    {/* TOOL ARSENAL & LOGS */}
                    <div className="bg-[#0a0a0f] border border-cyber-700 rounded-xl p-0 flex flex-col h-[500px] overflow-hidden">
                        <div className="p-4 border-b border-cyber-700 bg-[#0c0c12]">
                            <span className="text-xs font-bold text-gray-300">TOOL ARSENAL STATUS</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 p-4 border-b border-cyber-700">
                            {TOOLS_LIST.map(tool => (
                                <div key={tool.name} className="flex justify-between items-center text-[10px] bg-cyber-800/30 p-2 rounded">
                                    <span className="text-gray-300 font-bold">{tool.name}</span>
                                    <span className="text-green-400 font-mono">● {tool.status}</span>
                                </div>
                            ))}
                        </div>
                        <div className="p-2 border-b border-cyber-700 bg-[#0c0c12] flex justify-between items-center">
                            <span className="text-xs font-bold text-gray-300 ml-2">LIVE FEED</span>
                            {reconStatus.running && <span className="animate-pulse text-cyber-accent text-[10px] mr-2">● PROCESSING</span>}
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] space-y-2 custom-scrollbar bg-black/40">
                            {reconLogs.length === 0 && <div className="text-center text-cyber-dim mt-4">System Idle.</div>}
                            {reconLogs.slice().reverse().map(log => (
                                <div key={log.id} className={`flex gap-2 ${log.status === 'error' ? 'text-red-400' : 'text-gray-400'}`}>
                                    <span className="opacity-40 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span> 
                                    <span>{log.message}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ASSETS */}
            {activeTab === 'assets' && (
                <div className="bg-[#0a0a0f] border border-cyber-700 rounded-xl overflow-hidden shadow-lg">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#0c0c12] text-gray-400 font-semibold uppercase tracking-wider border-b border-cyber-700">
                            <tr>
                                <th className="p-4">Target</th>
                                <th className="p-4">Type</th>
                                <th className="p-4">Tech</th>
                                <th className="p-4 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-cyber-700/50">
                            {project.assets.map(asset => (
                                <tr key={asset.id} className="hover:bg-cyber-800/30 transition-colors">
                                    <td className="p-4 font-mono text-white">{asset.value}</td>
                                    <td className="p-4 text-gray-400">{asset.type}</td>
                                    <td className="p-4 flex gap-1 flex-wrap">
                                        {asset.techStack?.map((t, i) => <span key={i} className="px-2 py-0.5 bg-cyber-800 rounded border border-cyber-700 text-cyber-accent">{t}</span>)}
                                    </td>
                                    <td className="p-4 text-right"><span className="text-green-400 font-bold">{asset.status}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {project.assets.length === 0 && <div className="p-10 text-center text-gray-500">No assets. Run reconnaissance.</div>}
                </div>
            )}

            {/* FINDINGS */}
            {activeTab === 'findings' && (
                <div className="space-y-4">
                    {isAddingFinding && (
                        <div className="bg-[#0a0a0f] p-4 rounded-xl border border-cyber-700 mb-4 animate-in fade-in slide-in-from-top-2">
                            <textarea 
                                value={findingNotes}
                                onChange={(e) => setFindingNotes(e.target.value)}
                                className="w-full bg-[#05050a] border border-cyber-700 rounded p-3 text-sm text-white focus:border-cyber-accent focus:outline-none min-h-[100px]"
                                placeholder="Enter finding details..."
                            />
                            <div className="flex justify-end gap-2 mt-2">
                                <button onClick={() => setIsAddingFinding(false)} className="px-3 py-1 text-xs text-gray-400 hover:text-white">Cancel</button>
                                <button onClick={handleAddFinding} className="px-4 py-2 bg-cyber-accent text-cyber-900 font-bold text-xs rounded">Save</button>
                            </div>
                        </div>
                    )}
                    <div className="grid gap-3">
                        {filteredFindings.map(f => (
                            <div key={f.id} className="bg-[#0a0a0f] border border-cyber-700 p-4 rounded-lg flex justify-between items-start hover:border-cyber-accent/50 transition-colors">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${f.severity === 'Critical' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : f.severity === 'High' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'}`}>
                                            {f.severity}
                                        </span>
                                        <h3 className="font-bold text-gray-100 text-sm">{f.title}</h3>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1 line-clamp-2">{f.description}</p>
                                </div>
                                <button onClick={() => onRunCommand?.(`/poc ${f.id}`)} className="px-3 py-1.5 bg-cyber-800 text-[10px] font-bold text-white border border-cyber-600 rounded hover:bg-cyber-700">PoC</button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* STRATEGY */}
            {activeTab === 'strategy' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
                    <div className="bg-[#0a0a0f] border border-cyber-700 rounded-xl p-6 overflow-y-auto">
                        <h3 className="font-bold text-cyber-accent mb-4 text-sm tracking-wider">TACTICAL PLAYBOOK</h3>
                        {project.playbook ? (
                            <div className="space-y-4 text-sm text-gray-300">
                                <div className="p-4 bg-cyber-800/30 rounded border border-cyber-700">
                                    <strong className="text-gray-100 block mb-1">Strategy</strong>
                                    {project.playbook.strategy}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {project.playbook.priorityPaths.map((p,i) => <span key={i} className="px-2 py-1 bg-cyber-900 text-xs rounded border border-cyber-700">{p}</span>)}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center p-8">
                                <button onClick={() => onRunCommand?.("GENERATE_PLAYBOOK")} className="px-4 py-2 bg-cyber-accent text-cyber-900 font-bold text-xs rounded">Generate Playbook</button>
                            </div>
                        )}
                    </div>
                    <div className="bg-[#0a0a0f] border border-cyber-700 rounded-xl p-6 overflow-y-auto">
                        <h3 className="font-bold text-white mb-4 text-sm tracking-wider">THREAT LAB</h3>
                        {!project.threatModel ? (
                            <div className="flex flex-col gap-3">
                                <textarea className="w-full h-32 bg-black/50 border border-cyber-700 rounded p-3 text-xs text-gray-300 focus:outline-none" placeholder="Paste context..." value={threatContext} onChange={(e) => setThreatContext(e.target.value)} disabled={!modules.threatModel} />
                                <button onClick={handleGenerateThreats} disabled={isGeneratingThreats || !modules.threatModel} className="w-full py-2 bg-cyber-danger text-white font-bold text-xs rounded disabled:opacity-50">GENERATE MODEL</button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {project.threatModel.invariants.map(inv => (
                                    <div key={inv.id} className="p-3 bg-cyber-800/30 border border-cyber-700 rounded text-xs text-gray-300">
                                        <div className="font-bold text-white mb-1">{inv.description}</div>
                                        <div className="text-[10px] text-cyber-dim">{inv.type}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};

// Sub-components
const TabButton = ({ label, active, onClick, isDanger }: any) => (
    <button onClick={onClick} className={`px-6 py-4 text-xs font-bold border-b-2 transition-all ${active ? (isDanger ? 'border-red-500 text-red-400' : 'border-cyber-accent text-cyber-accent') : 'border-transparent text-gray-500 hover:text-white'}`}>{label}</button>
);

const StatCard = ({ label, value, unit, isDanger }: any) => (
    <div className={`p-4 rounded-xl border ${isDanger ? 'bg-red-900/10 border-red-500/30' : 'bg-[#0a0a0f] border-cyber-700'}`}>
        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">{label}</div>
        <div className={`text-2xl font-bold ${isDanger ? 'text-red-400' : 'text-white'}`}>{value} <span className="text-[10px] text-gray-600 align-middle ml-1">{unit}</span></div>
    </div>
);

const ModuleSwitch = ({ label, active, onClick, icon, isCritical, isDanger }: any) => (
    <div onClick={onClick} className={`cursor-pointer p-3 rounded-lg border flex flex-col items-center justify-center gap-2 h-24 transition-all relative overflow-hidden group ${active ? 'bg-cyber-900 border-cyber-accent/50' : 'bg-cyber-800/30 border-cyber-700/50 opacity-60'}`}>
        <span className="text-xl group-hover:scale-110 transition-transform">{icon}</span>
        <span className={`text-[10px] font-bold ${active ? (isDanger ? 'text-red-400' : 'text-white') : 'text-gray-500'}`}>{label}</span>
        {active && <div className={`w-1.5 h-1.5 rounded-full absolute top-2 right-2 ${isDanger ? 'bg-red-500 shadow-[0_0_5px_red]' : 'bg-cyber-accent shadow-[0_0_5px_cyan]'}`}></div>}
    </div>
);

const ActionButton = ({ label, desc, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled} className={`text-left p-3 bg-cyber-800/30 border border-cyber-700/50 rounded hover:bg-cyber-800 hover:border-cyber-accent/50 transition-all ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        <div className="text-xs font-bold text-white">{label}</div>
        <div className="text-[10px] text-gray-500">{desc}</div>
    </button>
);
