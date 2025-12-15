
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { streamArchitectureGeneration } from './services/geminiService';
import { ThinkingTerminal } from './components/ThinkingTerminal';
import { BlueprintDisplay } from './components/BlueprintDisplay';
import { InputConsole } from './components/InputConsole';
import { LegalModal } from './components/LegalModal';
import { ProgramImportModal } from './components/ProgramImportModal'; 
import { ReportModal } from './components/ReportModal';
import { LocalDeployModal } from './components/LocalDeployModal'; 
import { OperationsDashboard } from './components/OperationsDashboard';
import { TourGuide } from './components/TourGuide'; 
import { AgentStatus, Project, ReconLog } from './types';
import { commandService } from './services/commandService';
import { safetyService } from './services/safetyService';
import { dbService } from './services/db';
import { reconService } from './services/reconService'; 
import { importExportService } from './services/importExportService'; 
import { reportService } from './services/reportService';
import { useWallet } from './hooks/useWallet'; 
import { MASTER_BLUEPRINT_CODE, BUG_BOUNTY_SOL, MISCONFIG_MAPPER_CODE } from './blueprints';

// --- ICONS ---
const Icons = {
  Dashboard: () => <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>,
  Library: () => <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
  Bot: () => <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
};

// --- MODULE DEFINITIONS ---
const OFFLINE_MODULES = [
  { id: 'ref-master', label: 'Master Reference Arch', content: MASTER_BLUEPRINT_CODE, description: 'Production-ready Docker Compose & Python Orchestrator.' },
  { id: 'ref-bounty', label: 'Bug Bounty Contract', content: BUG_BOUNTY_SOL, description: 'Optimized Solidity (Mappings + Escrow).' },
  { id: 'ref-cloud', label: 'Misconfig Mapper', content: MISCONFIG_MAPPER_CODE || "# Error: Blueprint not found", description: 'Python script for S3/Firebase/CORS enumeration.' }
];

const interpolateTemplate = (text: string, project: Project | null) => {
    if (!project || !text.includes('{{')) return text;
    return text.replace(/\{\{\s*(\$)?([\w\.\[\]]+)\s*\}\}/g, (match, isVar, path) => {
        let cleanPath = path.startsWith('$') ? path.slice(1) : path;
        if (cleanPath.startsWith('currentProject.')) cleanPath = cleanPath.replace('currentProject.', '');
        if (cleanPath.startsWith('project.')) cleanPath = cleanPath.replace('project.', '');
        const keys = cleanPath.split('.').flatMap((k: string) => k.split(/\[|\]/).filter(Boolean));
        let value: any = project;
        for (const key of keys) {
            if (value && typeof value === 'object' && key in value) value = value[key];
            else return match; 
        }
        return String(value);
    });
};

const App: React.FC = () => {
  const [mainView, setMainView] = useState<'dashboard' | 'library'>('dashboard');
  const [isArchitectOpen, setIsArchitectOpen] = useState(true);
  const [status, setStatus] = useState<AgentStatus>(AgentStatus.IDLE);
  const [thoughtTrace, setThoughtTrace] = useState("");
  const [finalOutput, setFinalOutput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showTour, setShowTour] = useState(false);
  
  const [reconLogs, setReconLogs] = useState<ReconLog[]>([]);
  const [reconStatus, setReconStatus] = useState<{processed: number, total: number, running: boolean}>({ processed: 0, total: 0, running: false });
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportContent, setReportContent] = useState("");
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);
  
  const projectFileInputRef = useRef<HTMLInputElement>(null);
  const architectScrollRef = useRef<HTMLDivElement>(null);
  
  // Wallet Hook
  const { account, connectWallet, isCorrectNetwork, switchNetwork } = useWallet();

  useEffect(() => {
    const init = async () => {
      try {
        await dbService.init();
        const stored = await dbService.getProjects();
        setProjects(stored);
        if (stored.length > 0) setCurrentProject(stored[0]);
        
        const tourSeen = localStorage.getItem('greyhat_tour_completed');
        if (!tourSeen) setShowTour(true);
      } catch (e) { console.error("DB Init Failed", e); }
    };
    if (isAuthorized) init();
  }, [isAuthorized]);

  useEffect(() => {
    if (architectScrollRef.current) {
      architectScrollRef.current.scrollTop = architectScrollRef.current.scrollHeight;
    }
  }, [finalOutput, thoughtTrace]);

  const handleTourComplete = () => {
      localStorage.setItem('greyhat_tour_completed', 'true');
      setShowTour(false);
  };

  const handleLoadOffline = (module: any) => {
    if (!isArchitectOpen) setIsArchitectOpen(true);
    setStatus(AgentStatus.THINKING);
    setThoughtTrace(`Loading Reference Implementation: ${module.label}...\nVerifying Integrity...\nLoaded.`);
    setTimeout(() => {
        setFinalOutput(module.content);
        setStatus(AgentStatus.COMPLETE);
    }, 800);
  };

  const handleReconUpdate = useCallback((log: ReconLog) => {
      setReconLogs(prev => [...prev, log]);
  }, []);

  const handleReconProgress = useCallback((processed: number, total: number) => {
      setReconStatus({ processed, total, running: true });
  }, []);

  const handleProjectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          try {
              const proj = await importExportService.importProject(e.target.files[0]);
              setProjects(await dbService.getProjects());
              setCurrentProject(proj);
              setMainView('dashboard');
              alert("Project Imported Successfully");
          } catch (err) { alert("Import failed: " + err); }
      }
  };

  const handleExecute = useCallback(async (rawPrompt: string) => {
    if (!isArchitectOpen) setIsArchitectOpen(true);

    const prompt = interpolateTemplate(rawPrompt, currentProject);
    if (prompt !== rawPrompt) setThoughtTrace(prev => prev + `\n[SYSTEM] Interpolated: ${prompt}\n`);

    if (prompt === "DRAFT_REPORT" && currentProject) {
        setStatus(AgentStatus.THINKING);
        setThoughtTrace("Compiling findings...\nStructuring Executive Summary...\nFormatting Evidence...");
        try {
            const report = await reportService.draftReportFromFindings(currentProject, currentProject.findings);
            setReportContent(report);
            setIsReportModalOpen(true);
            setThoughtTrace(prev => prev + "\nReport Generated.");
            setStatus(AgentStatus.IDLE);
        } catch (e) { setErrorMsg("Failed to generate report."); setStatus(AgentStatus.ERROR); }
        return;
    }
    
    if (prompt === "REFRESH_PROJECT" && currentProject) {
        const fresh = await dbService.getProject(currentProject.id);
        if (fresh) setCurrentProject(fresh);
        return;
    }

    if (!prompt.trim()) return;

    const safety = safetyService.validateInput(prompt);
    if (!safety.allowed) {
        setErrorMsg(safety.error || "Blocked by Safety Policy");
        setStatus(AgentStatus.ERROR);
        return;
    }

    const commandResult = await commandService.parse(prompt, currentProject);
    if (commandResult) {
      if (commandResult.text === 'CLEAR_CONSOLE') {
        setFinalOutput("");
        setThoughtTrace("");
        setStatus(AgentStatus.IDLE);
        return;
      }
      if (commandResult.text.includes("Initiating Passive Recon")) {
           const targets = currentProject?.scope || [];
           setReconStatus({ processed: 0, total: targets.length, running: true });
           reconService.runBatchRecon(targets, handleReconUpdate, 2, handleReconProgress).then(async (results) => {
               if (currentProject) {
                   const deduped = [...currentProject.assets];
                   results.forEach(r => {
                       if (!deduped.some(d => d.value === r.value)) deduped.push({ ...r, projectId: currentProject.id });
                   });
                   currentProject.assets = deduped;
                   await dbService.saveProject(currentProject);
                   setCurrentProject({...currentProject});
                   setReconStatus(prev => ({ ...prev, running: false, processed: prev.total }));
               }
           });
           return; 
      }
      
      setThoughtTrace(`Executing Macro: ${prompt}\n${commandResult.text}`);
      
      if (commandResult.data && 'targetDomain' in commandResult.data) {
        setCurrentProject(commandResult.data as Project);
        const stored = await dbService.getProjects();
        setProjects(stored);
        setMainView('dashboard'); 
      } else if (commandResult.isAction && currentProject) {
        const updated = await dbService.getProjects();
        setProjects(updated);
        const freshCurrent = updated.find(p => p.id === currentProject.id);
        if (freshCurrent) setCurrentProject(freshCurrent);
      }

      if (!commandResult.isAction) {
        setFinalOutput(commandResult.text);
        return;
      }
      if (commandResult.text) {
          setFinalOutput(commandResult.text);
          setStatus(AgentStatus.COMPLETE);
          return; 
      }
    }
    
    setStatus(AgentStatus.THINKING);
    setThoughtTrace("");
    setFinalOutput("");
    setErrorMsg(null);

    try {
      let enrichedPrompt = prompt;
      if (currentProject) {
        enrichedPrompt = `[ACTIVE PROJECT: ${currentProject.targetDomain}]\n[ASSETS FOUND: ${currentProject.assets.length}]\n[STRATEGY: ${currentProject.playbook?.strategy || 'None'}]\n\n${prompt}`;
      }
      await streamArchitectureGeneration(enrichedPrompt, (chunk, isThought) => {
        if (isThought) {
          setStatus(AgentStatus.THINKING);
          setThoughtTrace(prev => prev + chunk);
        } else {
          setStatus(AgentStatus.GENERATING);
          setFinalOutput(prev => prev + chunk);
        }
      });
      setStatus(AgentStatus.COMPLETE);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Error generating content. Check API Key.");
      setStatus(AgentStatus.ERROR);
    }
  }, [status, currentProject, handleReconUpdate, handleReconProgress, isArchitectOpen]);

  if (!isAuthorized) return <LegalModal onAccept={() => setIsAuthorized(true)} />;

  return (
    <div className="h-screen bg-cyber-900 text-cyber-text font-sans flex overflow-hidden selection:bg-cyber-accent selection:text-cyber-900">
      
      {showTour && <TourGuide onComplete={handleTourComplete} />}
      <ProgramImportModal isOpen={isImportModalOpen} onClose={() => setIsImportModalOpen(false)} onImport={(text) => handleExecute(`/project_import ${text}`)} isLoading={isImporting} />
      <ReportModal isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)} reportContent={reportContent} />
      <LocalDeployModal isOpen={isDeployModalOpen} onClose={() => setIsDeployModalOpen(false)} />
      <input type="file" ref={projectFileInputRef} className="hidden" accept=".json" onChange={handleProjectFileUpload} />
      
      <nav className="w-16 bg-cyber-800 border-r border-cyber-700 flex flex-col shrink-0 z-30 flex-none">
        <div className="h-16 flex items-center justify-center bg-cyber-900 border-b border-cyber-700">
          <div className="w-6 h-6 bg-cyber-accent rounded-sm shadow-[0_0_15px_rgba(0,240,255,0.4)]"></div>
        </div>
        <div className="flex-1 py-6 flex flex-col gap-4 items-center">
            <NavIcon icon={<Icons.Dashboard />} label="Dashboard" isActive={mainView === 'dashboard'} onClick={() => setMainView('dashboard')} />
            <NavIcon icon={<Icons.Library />} label="Library" isActive={mainView === 'library'} onClick={() => setMainView('library')} />
        </div>
        <div className="p-4 border-t border-cyber-700 flex flex-col gap-4">
             <button onClick={() => setIsImportModalOpen(true)} className="p-2 rounded hover:bg-cyber-700 text-cyber-accent" title="New Target"><span className="text-xl font-bold">+</span></button>
             <button onClick={() => setIsDeployModalOpen(true)} className="p-2 rounded hover:bg-cyber-700 text-cyber-dim" title="Deploy Local"><span className="text-xl">🚀</span></button>
        </div>
      </nav>

      <div className="flex-1 flex min-w-0">
          <main className="flex-1 flex flex-col min-w-0 bg-cyber-900 relative">
              <header className="h-16 border-b border-cyber-700 bg-cyber-900/90 backdrop-blur flex items-center justify-between px-6 z-10 shrink-0">
                  <div>
                      <h2 className="text-white font-bold tracking-tight text-lg truncate max-w-[300px]">
                          {currentProject ? currentProject.name : 'OPERATIONS CENTER'}
                      </h2>
                      <div className="flex items-center gap-2 mt-0.5">
                          <span className={`w-2 h-2 rounded-full ${currentProject ? 'bg-cyber-success' : 'bg-cyber-dim'}`}></span>
                          <span className="text-[10px] font-mono text-cyber-dim uppercase">
                              {currentProject ? `${currentProject.environment}` : 'IDLE'}
                          </span>
                          {!isCorrectNetwork && account && (
                              <button onClick={switchNetwork} className="ml-2 px-2 py-0.5 bg-red-500/20 text-red-400 border border-red-500 rounded text-[9px] font-bold animate-pulse hover:bg-red-500/30">
                                  WRONG NETWORK
                              </button>
                          )}
                      </div>
                  </div>
                  <div className="flex items-center gap-4">
                      {reconStatus.running && (
                          <div className="flex items-center gap-2 px-3 py-1 bg-cyber-800 rounded border border-cyber-accent/30 animate-pulse">
                              <span className="text-xs font-mono text-cyber-accent">RECON: {reconStatus.processed}/{reconStatus.total}</span>
                          </div>
                      )}
                      
                      <button 
                         onClick={connectWallet}
                         className={`px-3 py-1.5 rounded font-mono text-xs font-bold border transition-colors ${account ? 'bg-cyber-800 border-cyber-accent text-cyber-accent' : 'bg-cyber-900 border-cyber-700 text-gray-400 hover:text-white'}`}
                      >
                         {account ? `● ${account.slice(0,6)}...` : 'CONNECT WALLET'}
                      </button>

                      <button 
                         onClick={() => setIsArchitectOpen(!isArchitectOpen)}
                         className={`p-2 rounded border transition-colors ${isArchitectOpen ? 'bg-cyber-accent text-cyber-900 border-cyber-accent' : 'bg-cyber-800 text-cyber-dim border-cyber-700'}`}
                         title="Toggle AI Architect"
                      >
                          <Icons.Bot />
                      </button>
                  </div>
              </header>

              <div className="flex-1 overflow-hidden relative">
                  {mainView === 'dashboard' && currentProject && (
                      <OperationsDashboard project={currentProject} onRunCommand={handleExecute} reconLogs={reconLogs} reconStatus={reconStatus} />
                  )}

                  {mainView === 'dashboard' && !currentProject && (
                      <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyber-800/20 to-cyber-900">
                          <div className="w-24 h-24 bg-cyber-800 rounded-full flex items-center justify-center mb-6 shadow-[0_0_50px_rgba(0,0,0,0.5)] border border-cyber-700">
                              <span className="text-4xl">📡</span>
                          </div>
                          <h3 className="text-2xl font-bold text-white mb-2">Ready for Assignment</h3>
                          <p className="text-cyber-dim max-w-md mb-8 leading-relaxed">System initialized. Import a scope or define a target to begin operations.</p>
                          <button onClick={() => setIsImportModalOpen(true)} className="px-8 py-3 bg-cyber-accent hover:bg-cyan-400 text-cyber-900 font-bold font-mono rounded shadow-lg transition-all">INITIALIZE NEW PROGRAM</button>
                      </div>
                  )}

                  {mainView === 'library' && (
                      <div className="h-full overflow-y-auto p-8 custom-scrollbar">
                          <h2 className="text-2xl font-bold text-white mb-6 font-mono border-b border-cyber-700 pb-4">MODULE LIBRARY</h2>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {OFFLINE_MODULES.map(mod => (
                                  <button key={mod.id} onClick={() => handleLoadOffline(mod)} className="text-left p-6 bg-cyber-800 border border-cyber-700 hover:border-cyber-accent rounded-lg group transition-all relative overflow-hidden">
                                      <div className="text-cyber-accent mb-2 font-mono text-xs font-bold uppercase tracking-wider">BLUEPRINT</div>
                                      <h3 className="text-lg font-bold text-white mb-2 group-hover:text-cyber-accent transition-colors">{mod.label}</h3>
                                      <p className="text-sm text-cyber-dim">{mod.description}</p>
                                  </button>
                              ))}
                          </div>
                      </div>
                  )}
              </div>
          </main>

          {isArchitectOpen && (
              <aside className="w-[450px] bg-cyber-800 border-l border-cyber-700 flex flex-col shrink-0 shadow-2xl transition-all duration-300">
                  <div className="h-14 flex items-center justify-between px-4 border-b border-cyber-700 bg-cyber-900/50">
                      <div className="flex items-center gap-2">
                          <Icons.Bot />
                          <span className="font-mono font-bold text-cyber-text tracking-wider text-sm">ARCHITECT // AI CORE</span>
                      </div>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${status === AgentStatus.THINKING ? 'border-cyber-accent text-cyber-accent animate-pulse' : 'border-cyber-dim text-cyber-dim'}`}>
                          {status}
                      </span>
                  </div>

                  <div ref={architectScrollRef} className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-[#0b0c15]">
                      {errorMsg && (
                          <div className="p-3 bg-red-500/10 border border-red-500/50 text-red-400 rounded font-mono text-xs mb-4">
                              ⚠️ {errorMsg}
                          </div>
                      )}
                      
                      <ThinkingTerminal thoughts={thoughtTrace} isVisible={!!thoughtTrace} />
                      
                      {finalOutput && (
                          <BlueprintDisplay content={finalOutput} />
                      )}

                      {!finalOutput && !thoughtTrace && (
                          <div className="h-64 flex flex-col items-center justify-center opacity-30 text-cyber-dim">
                              <span className="text-4xl mb-2">⚡</span>
                              <p className="font-mono text-xs">AWAITING INPUT</p>
                          </div>
                      )}
                  </div>

                  <div className="p-4 bg-cyber-900 border-t border-cyber-700">
                       <InputConsole 
                          onSendMessage={handleExecute} 
                          status={status} 
                          placeholder="Command the Architect..."
                       />
                  </div>
              </aside>
          )}
      </div>
    </div>
  );
};

const NavIcon = ({ icon, label, isActive, onClick }: { icon: React.ReactNode, label: string, isActive: boolean, onClick: () => void }) => (
    <button
        onClick={onClick}
        className={`p-3 rounded-xl transition-all duration-200 group relative flex items-center justify-center
            ${isActive 
                ? 'bg-cyber-accent text-cyber-900 shadow-[0_0_15px_rgba(0,240,255,0.5)]' 
                : 'text-cyber-dim hover:text-white hover:bg-cyber-700'}
        `}
    >
        {icon}
        <span className="absolute left-16 bg-cyber-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-cyber-700 z-50">
            {label}
        </span>
    </button>
);

export default App;
