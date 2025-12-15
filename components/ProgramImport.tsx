import React, { useState, useRef } from 'react';
import { ProgramConfig } from '../types';
import { programService } from '../services/programService';

interface ProgramImportProps {
  onProgramReady: (config: ProgramConfig) => void;
  isLoading: boolean;
}

const EXAMPLE_PROGRAM = `Program Name: Acme Corp Bug Bounty
Policy:
- No DoS, No Phishing, No Physical attacks.
- Testing is only allowed on production assets listed below.

Scope:
- *.acme-corp.com
- api.acme-corp.com
- 192.168.50.0/24

Out of Scope:
- dev.acme-corp.com
- /admin/login (Do not bruteforce)
- Third party assets (AWS S3 buckets not owned by us)
`;

export const ProgramImport: React.FC<ProgramImportProps> = ({ onProgramReady, isLoading }) => {
  const [text, setText] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleParse = async () => {
    if (!text.trim()) return;
    setIsParsing(true);
    setError(null);
    
    try {
        const config = await programService.parseProgramText(text);
        onProgramReady(config);
    } catch (e: any) {
        setError(e.message || "Failed to parse program.");
    } finally {
        setIsParsing(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
              if (ev.target?.result) {
                  setText(ev.target.result as string);
              }
          };
          reader.readAsText(file);
      }
  };

  return (
      <div className="flex flex-col flex-1 w-full h-full min-h-[500px] text-cyber-text">
        {/* Header Section */}
        <div className="mb-6 shrink-0">
             <h2 className="text-xl font-mono font-bold text-white flex items-center gap-2">
                <span className="text-cyber-accent">⚡</span> MISSION INITIALIZATION
             </h2>
             <p className="text-sm text-cyber-dim font-sans mt-2 max-w-2xl">
                Configure your engagement parameters. Paste your Bug Bounty scope, policy, or target list below. 
                Greyhat OS will automatically extract domains and enforce rules of engagement.
             </p>
        </div>

        {/* Unified Editor Pane */}
        <div className="flex-1 bg-cyber-800 border border-cyber-700 rounded-lg overflow-hidden flex flex-col shadow-2xl relative group">
             
             {/* Editor Toolbar */}
             <div className="flex items-center justify-between px-4 py-2 bg-cyber-900 border-b border-cyber-700 shrink-0">
                 <div className="flex items-center gap-4">
                     <span className="text-[10px] font-mono font-bold text-cyber-accent uppercase tracking-wider">RAW_SCOPE_DATA.TXT</span>
                     <span className="text-[10px] text-cyber-dim font-mono hidden md:inline">|</span>
                     <span className="text-[10px] text-cyber-dim font-mono hidden md:inline">UTF-8</span>
                 </div>
                 <button 
                    onClick={() => setText(EXAMPLE_PROGRAM)} 
                    className="text-[10px] text-cyber-dim hover:text-white font-mono hover:underline flex items-center gap-1 transition-colors"
                 >
                    <span>+</span> LOAD TEMPLATE
                 </button>
             </div>
             
             {/* Main Input Area */}
             <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="// PASTE BUG BOUNTY SCOPE, DOMAINS, OR POLICY HERE..."
                disabled={isParsing || isLoading}
                className="flex-1 w-full p-6 bg-black/40 text-sm font-mono text-gray-300 focus:outline-none focus:bg-black/60 transition-colors resize-none custom-scrollbar leading-relaxed"
             />

             {/* Action Footer */}
             <div className="p-4 bg-cyber-900 border-t border-cyber-700 flex flex-col md:flex-row items-center justify-between gap-4 shrink-0">
                 
                 <div className="flex items-center gap-3 w-full md:w-auto">
                     <input 
                        type="file" 
                        ref={fileInputRef}
                        className="hidden"
                        accept=".txt,.md,.json,.csv"
                        onChange={handleFileSelect}
                    />
                     <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2 px-4 py-2 bg-cyber-800 hover:bg-cyber-700 border border-cyber-600 hover:border-cyber-500 rounded text-xs font-bold font-mono text-cyber-dim hover:text-white transition-colors"
                     >
                        <span>📂</span> UPLOAD CONFIG
                     </button>
                     
                     {error && (
                        <span className="text-xs text-cyber-danger font-mono animate-pulse bg-cyber-danger/10 px-2 py-1 rounded border border-cyber-danger/30">
                           ERR: {error}
                        </span>
                     )}
                 </div>

                 <button
                    onClick={handleParse}
                    disabled={!text.trim() || isParsing || isLoading}
                    className={`
                        w-full md:w-auto px-8 py-3 font-bold font-mono text-xs tracking-widest rounded transition-all shadow-lg flex items-center justify-center gap-3
                        ${!text.trim() || isParsing || isLoading 
                            ? 'bg-cyber-800 text-gray-600 border border-cyber-700 cursor-not-allowed opacity-50' 
                            : 'bg-cyber-accent hover:bg-cyan-400 text-cyber-900 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transform hover:-translate-y-0.5'
                        }
                    `}
                >
                    {isParsing || isLoading ? (
                         <>
                            <span className="animate-spin w-4 h-4 border-2 border-cyber-900 border-t-transparent rounded-full"></span>
                            INITIALIZING...
                         </>
                    ) : (
                         <>
                            INITIALIZE OPERATIONS <span className="text-lg">→</span>
                         </>
                    )}
                </button>
             </div>
        </div>
      </div>
  );
};
