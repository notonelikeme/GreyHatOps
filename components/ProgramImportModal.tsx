
import React, { useState } from 'react';

interface ProgramImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    onImport: (text: string) => void;
    isLoading: boolean;
}

export const ProgramImportModal: React.FC<ProgramImportModalProps> = ({ isOpen, onClose, onImport, isLoading }) => {
    const [text, setText] = useState("");

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
            <div className="w-full max-w-4xl bg-cyber-900 border border-cyber-accent shadow-[0_0_50px_rgba(0,240,255,0.2)] rounded-lg overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-cyber-800 border-b border-cyber-700 p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-3 h-3 bg-cyber-accent rounded-sm shadow-[0_0_10px_#00f0ff]"></div>
                        <h2 className="text-xl font-mono font-bold text-cyber-text tracking-wider">PROGRAM LOADER // <span className="text-cyber-accent">PASTE & DEPLOY</span></h2>
                    </div>
                    <button onClick={onClose} className="text-cyber-dim hover:text-white">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="p-6 flex-1 flex flex-col gap-4">
                    <p className="text-cyber-dim font-mono text-sm">
                        Paste the full Bug Bounty policy or Engagement Scope below. Greyhat will extract targets, exclusions, and generate a hunting strategy automatically.
                    </p>
                    <textarea 
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Paste Scope / Rules / domains here..."
                        className="flex-1 w-full bg-black/50 border border-cyber-700 rounded p-4 text-xs font-mono text-cyber-text focus:border-cyber-accent focus:outline-none resize-none custom-scrollbar"
                    />
                </div>

                <div className="p-4 bg-cyber-800 border-t border-cyber-700 flex justify-end gap-4">
                    <button onClick={onClose} className="px-6 py-2 text-cyber-dim hover:text-white font-mono text-xs">CANCEL</button>
                    <button 
                        onClick={() => onImport(text)}
                        disabled={!text.trim() || isLoading}
                        className="px-8 py-3 bg-cyber-accent hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-cyber-900 font-mono font-bold tracking-widest rounded transition-all shadow-lg flex items-center gap-2"
                    >
                        {isLoading ? (
                            <>
                                <span className="animate-spin">⟳</span> PARSING & RECON...
                            </>
                        ) : (
                            <>
                                ⚡ ARM & DEPLOY
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};
