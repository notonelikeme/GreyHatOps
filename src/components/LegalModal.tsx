
import React, { useState } from 'react';

interface LegalModalProps {
  onAccept: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ onAccept }) => {
  const [isEngaging, setIsEngaging] = useState(false);

  const handleAccept = () => {
    setIsEngaging(true);
    // Slight delay to allow animation to play and UI to feel responsive before heavy DB init
    setTimeout(() => {
        onAccept();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#05050a] p-4">
        {/* Background Grid Animation */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,240,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,240,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none"></div>
      
        <div className="relative w-full max-w-lg bg-[#0a0a0f] border border-cyber-700 shadow-2xl rounded-2xl overflow-hidden flex flex-col">
            {/* Status Bar */}
            <div className="h-1 w-full bg-gradient-to-r from-cyber-danger via-purple-500 to-cyber-accent"></div>
            
            <div className="p-8 flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-cyber-800 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(0,240,255,0.1)] border border-cyber-700">
                    <svg className="w-8 h-8 text-cyber-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                </div>

                <h1 className="text-2xl font-bold text-white tracking-tight mb-2">Greyhat OS <span className="text-cyber-accent text-sm font-mono bg-cyber-accent/10 px-2 py-0.5 rounded ml-2">v7.0</span></h1>
                <p className="text-cyber-dim text-sm mb-8 max-w-sm mx-auto leading-relaxed">
                    Advanced Security Orchestration & Automated Research Toolkit.
                </p>

                <div className="w-full bg-cyber-800/50 border border-cyber-700/50 rounded-xl p-5 mb-8 text-left">
                    <h3 className="text-cyber-danger font-mono text-xs font-bold uppercase mb-3 flex items-center gap-2">
                        <span className="w-2 h-2 bg-cyber-danger rounded-full animate-pulse"></span>
                        Rules of Engagement
                    </h3>
                    <ul className="space-y-3 text-xs text-gray-400 font-medium">
                        <li className="flex items-start gap-2">
                            <span className="text-cyber-dim">01.</span>
                            Authorized testing only. You must have written permission.
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-cyber-dim">02.</span>
                            No unauthorized data destruction or service disruption.
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-cyber-dim">03.</span>
                            You assume full legal liability for generated exploits.
                        </li>
                    </ul>
                </div>

                <button
                    onClick={handleAccept}
                    disabled={isEngaging}
                    className={`
                        w-full py-4 rounded-xl font-bold text-sm tracking-widest transition-all duration-300 flex items-center justify-center gap-2
                        ${isEngaging 
                            ? 'bg-cyber-accent/10 text-cyber-accent cursor-wait border border-cyber-accent/20' 
                            : 'bg-white hover:bg-cyber-accent text-black hover:shadow-[0_0_20px_rgba(0,240,255,0.4)]'
                        }
                    `}
                >
                    {isEngaging ? (
                        <>
                            <span className="animate-spin w-4 h-4 border-2 border-cyber-accent border-t-transparent rounded-full"></span>
                            INITIALIZING KERNEL...
                        </>
                    ) : (
                        "INITIALIZE SYSTEM"
                    )}
                </button>
                
                <p className="mt-4 text-[10px] text-cyber-dim font-mono">
                    By proceeding, you verify authorization.
                </p>
            </div>
        </div>
    </div>
  );
};
