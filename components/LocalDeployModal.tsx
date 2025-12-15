import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { DOCKER_COMPOSE_SOURCE, ENV_TEMPLATE, SETUP_SCRIPT, LOCAL_README_CONTENT } from '../blueprints';

interface LocalDeployModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'docker' | 'env' | 'setup' | 'readme';

export const LocalDeployModal: React.FC<LocalDeployModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<Tab>('readme');
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  const getContent = () => {
    switch (activeTab) {
      case 'docker': return DOCKER_COMPOSE_SOURCE;
      case 'env': return ENV_TEMPLATE;
      case 'setup': return SETUP_SCRIPT;
      case 'readme': return LOCAL_README_CONTENT;
      default: return '';
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getContent());
    setCopyStatus('COPIED!');
    setTimeout(() => setCopyStatus(null), 2000);
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadConfig = () => {
    downloadFile('docker-compose.yml', DOCKER_COMPOSE_SOURCE);
    setTimeout(() => downloadFile('.env', ENV_TEMPLATE), 200);
    setTimeout(() => downloadFile('setup.sh', SETUP_SCRIPT), 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl h-[85vh] bg-cyber-900 border border-cyber-accent shadow-[0_0_50px_rgba(0,240,255,0.1)] rounded-lg flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="bg-cyber-800 border-b border-cyber-700 p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚀</span>
            <div className="flex flex-col">
                <h2 className="text-lg font-mono font-bold text-cyber-text tracking-wider leading-none">
                  DEPLOYMENT CENTER
                </h2>
                <span className="text-[10px] text-cyber-dim font-mono mt-1">LOCAL INFRASTRUCTURE GENERATOR</span>
            </div>
          </div>
          <button onClick={onClose} className="text-cyber-dim hover:text-white">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-cyber-700 bg-cyber-900/50">
            <TabButton 
                label="📘 GUIDE (README)" 
                isActive={activeTab === 'readme'} 
                onClick={() => setActiveTab('readme')} 
            />
            <TabButton 
                label="docker-compose.yml" 
                isActive={activeTab === 'docker'} 
                onClick={() => setActiveTab('docker')} 
            />
            <TabButton 
                label=".env (Config)" 
                isActive={activeTab === 'env'} 
                onClick={() => setActiveTab('env')} 
            />
            <TabButton 
                label="setup.sh (Auto)" 
                isActive={activeTab === 'setup'} 
                onClick={() => setActiveTab('setup')} 
            />
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden flex flex-col relative bg-[#0c0c0c]">
            <div className="absolute top-4 right-4 z-10">
                <button 
                    onClick={handleCopy}
                    className="px-4 py-2 bg-cyber-accent hover:bg-cyan-300 text-cyber-900 font-bold font-mono text-xs rounded shadow-lg transition-all"
                >
                    {copyStatus || 'COPY FILE CONTENT'}
                </button>
            </div>
            
            {activeTab === 'readme' ? (
                <div className="flex-1 overflow-auto p-8 custom-scrollbar">
                    <div className="prose prose-invert prose-cyber max-w-none prose-h2:text-cyber-accent prose-code:text-orange-300 prose-pre:bg-gray-900">
                        <ReactMarkdown>{getContent()}</ReactMarkdown>
                    </div>
                </div>
            ) : (
                <pre className="flex-1 overflow-auto p-6 font-mono text-xs text-gray-300 leading-relaxed custom-scrollbar selection:bg-cyber-accent selection:text-black">
                    {getContent()}
                </pre>
            )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-cyber-800 border-t border-cyber-700 flex flex-col md:flex-row justify-between items-center gap-4">
             <div className="text-xs font-mono text-cyber-dim">
                DEPLOYMENT VERSION: v6.0-ELITE • SECURE LOCAL ENVIRONMENT
             </div>
             <button 
                onClick={handleDownloadConfig}
                className="px-6 py-2 bg-cyber-accent hover:bg-cyan-300 text-cyber-900 font-bold font-mono text-xs rounded shadow-lg transition-all flex items-center gap-2"
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4-4m0 0l-4 4m4-4v12" /></svg>
                DOWNLOAD CONFIGURATION
             </button>
        </div>
      </div>
    </div>
  );
};

const TabButton = ({ label, isActive, onClick }: { label: string, isActive: boolean, onClick: () => void }) => (
    <button
        onClick={onClick}
        className={`px-6 py-3 text-xs font-mono font-bold border-r border-cyber-700 transition-colors relative
            ${isActive ? 'bg-cyber-900 text-cyber-accent' : 'bg-cyber-800 text-cyber-dim hover:text-white hover:bg-cyber-700'}
        `}
    >
        {label}
        {isActive && <div className="absolute top-0 left-0 w-full h-0.5 bg-cyber-accent"></div>}
    </button>
);