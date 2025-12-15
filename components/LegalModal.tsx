
import React, { useState } from 'react';

interface LegalModalProps {
  onAccept: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ onAccept }) => {
  const [isChecked, setIsChecked] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-cyber-900 border border-cyber-danger shadow-[0_0_50px_rgba(255,42,109,0.2)] rounded-lg overflow-hidden">
        <div className="bg-cyber-danger/10 border-b border-cyber-danger/30 p-4 flex items-center gap-3">
          <svg className="w-6 h-6 text-cyber-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-mono font-bold text-cyber-danger tracking-wider">AUTHORIZED USE ONLY</h2>
        </div>
        
        <div className="p-8 space-y-6">
          <p className="text-cyber-text font-sans leading-relaxed">
            You are accessing <span className="text-cyber-accent font-bold">Greyhat OS</span>, an advanced security architecture and scanning toolkit.
            This tool generates production-ready exploitation code, reconnaissance scripts, and vulnerability proofs-of-concept.
          </p>

          <div className="bg-black/40 p-4 rounded border border-cyber-700 font-mono text-sm text-cyber-dim space-y-2">
            <p className="text-cyber-danger font-bold">STRICT RULES OF ENGAGEMENT:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>I confirm that I have explicit, written authorization to test the targets I input.</li>
              <li>I will not use this tool for unauthorized access, data destruction, or denial of service.</li>
              <li>I assume full legal responsibility for the code generated and executed by this system.</li>
              <li>I understand that this system runs locally but relies on external AI models (Gemini/OpenAI) for logic generation.</li>
            </ul>
          </div>

          <label className="flex items-start gap-3 cursor-pointer group">
            <div className={`mt-1 w-5 h-5 border rounded flex items-center justify-center transition-colors ${isChecked ? 'bg-cyber-success border-cyber-success' : 'border-cyber-dim group-hover:border-cyber-text'}`}>
              {isChecked && <svg className="w-3 h-3 text-black" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/></svg>}
            </div>
            <input type="checkbox" className="hidden" checked={isChecked} onChange={(e) => setIsChecked(e.target.checked)} />
            <span className={`text-sm select-none ${isChecked ? 'text-cyber-success' : 'text-cyber-dim'}`}>
              I accept the Rules of Engagement and verify my authorization.
            </span>
          </label>
        </div>

        <div className="p-4 bg-cyber-800 border-t border-cyber-700 flex justify-end">
          <button
            onClick={onAccept}
            disabled={!isChecked}
            className="px-8 py-3 bg-cyber-danger hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-mono font-bold tracking-widest rounded transition-all shadow-lg"
          >
            INITIALIZE SYSTEM
          </button>
        </div>
      </div>
    </div>
  );
};
