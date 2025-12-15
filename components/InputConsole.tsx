
import React, { useState, KeyboardEvent, useEffect, useRef } from 'react';
import { AgentStatus } from '../types';

interface InputConsoleProps {
  onSendMessage: (text: string) => void;
  status: AgentStatus;
  externalInput?: string;
  placeholder?: string;
}

export const InputConsole: React.FC<InputConsoleProps> = ({ onSendMessage, status, externalInput, placeholder }) => {
  const [localInput, setLocalInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (externalInput && externalInput !== localInput) {
      setLocalInput(externalInput);
      textareaRef.current?.focus();
    }
  }, [externalInput]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
      if (localInput.trim() && status === AgentStatus.IDLE) {
          onSendMessage(localInput);
          setLocalInput("");
      }
  };

  const isBusy = status === AgentStatus.THINKING || status === AgentStatus.GENERATING;

  return (
    <div className="relative w-full">
      <div className={`
        relative rounded-xl border transition-all duration-300 overflow-hidden shadow-2xl
        ${isBusy ? 'border-cyber-accent/50 bg-cyber-900/50' : 'border-cyber-700 bg-cyber-800 hover:border-cyber-600 focus-within:border-cyber-accent'}
      `}>
        <textarea
          ref={textareaRef}
          value={localInput}
          onChange={(e) => setLocalInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || "Ask Greyhat to generate tools, scan targets, or explain vulnerabilities..."}
          disabled={isBusy}
          className="w-full bg-transparent p-4 pr-32 text-white font-mono placeholder:font-sans placeholder:text-gray-500 focus:outline-none resize-none h-24 sm:h-32 text-sm leading-relaxed custom-scrollbar"
        />
        
        {/* ACTION BAR */}
        <div className="absolute bottom-3 right-3 flex items-center gap-3">
          {isBusy && (
             <span className="text-xs font-mono text-cyber-accent animate-pulse flex items-center gap-2 bg-black/50 px-2 py-1 rounded">
               <span className="w-1.5 h-1.5 bg-cyber-accent rounded-full"></span>
               AI PROCESSING...
             </span>
          )}
          
          <button
            onClick={handleSubmit}
            disabled={!localInput.trim() || isBusy}
            className={`
                h-8 px-4 text-xs font-bold rounded flex items-center justify-center transition-all
                ${!localInput.trim() || isBusy 
                    ? 'bg-cyber-700 text-gray-500 cursor-not-allowed' 
                    : 'bg-cyber-accent text-cyber-900 hover:bg-cyan-300 shadow-[0_0_10px_rgba(0,240,255,0.3)]'}
            `}
          >
            SEND ↵
          </button>
        </div>
      </div>
      
      {/* HINT */}
      <div className="flex justify-between mt-2 px-2 text-[10px] text-cyber-dim font-mono">
          <span>SHIFT+ENTER for new line</span>
          <span>COMMANDS: /recon, /scan, /poc, /assess</span>
      </div>
    </div>
  );
};
