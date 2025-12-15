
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
  const [attachedFile, setAttachedFile] = useState<{name: string, content: string} | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (ev.target?.result) {
                setAttachedFile({
                    name: file.name,
                    content: ev.target.result as string
                });
            }
        };
        // We read as text to inject into the prompt context for the AI
        reader.readAsText(file);
    }
  };

  const removeFile = () => {
      setAttachedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = () => {
      if ((localInput.trim() || attachedFile) && status === AgentStatus.IDLE) {
          let finalMessage = localInput;
          
          if (attachedFile) {
              // Context Injection: Wrap file content in markdown for the LLM
              finalMessage = `[CONTEXT FILE: ${attachedFile.name}]\n\`\`\`\n${attachedFile.content}\n\`\`\`\n\n${localInput}`;
          }

          onSendMessage(finalMessage);
          
          // Reset
          setLocalInput("");
          removeFile();
      }
  };

  const isBusy = status === AgentStatus.THINKING || status === AgentStatus.GENERATING;

  return (
    <div className="relative w-full group">
      <div className={`
        relative rounded-xl border transition-all duration-300 overflow-hidden shadow-2xl flex flex-col
        ${isBusy ? 'border-cyber-accent/50 bg-cyber-900/50' : 'border-cyber-700 bg-[#0a0a0f] hover:border-cyber-600 focus-within:border-cyber-accent'}
      `}>
        
        {/* FILE PREVIEW HEADER */}
        {attachedFile && (
            <div className="flex items-center justify-between px-4 py-2 bg-cyber-900/50 border-b border-cyber-700/50 animate-in slide-in-from-bottom-2">
                <div className="flex items-center gap-2 overflow-hidden">
                    <svg className="w-4 h-4 text-cyber-accent shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    <span className="text-xs font-mono text-gray-300 truncate max-w-[200px]">{attachedFile.name}</span>
                    <span className="text-[10px] text-cyber-dim">({(attachedFile.content.length / 1024).toFixed(1)} KB)</span>
                </div>
                <button onClick={removeFile} className="text-cyber-dim hover:text-red-400 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
        )}

        <textarea
          ref={textareaRef}
          value={localInput}
          onChange={(e) => setLocalInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || "Attach source code to analyze logic, or type a command..."}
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
          
          {/* File Upload Trigger */}
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            onChange={handleFileSelect} 
            disabled={isBusy}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`p-2 rounded transition-all ${attachedFile ? 'text-cyber-accent bg-cyber-accent/10' : 'text-gray-500 hover:text-white hover:bg-cyber-700'}`}
            title="Attach Context File (Code, Config, Logs)"
            disabled={isBusy}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
          </button>

          <button
            onClick={handleSubmit}
            disabled={(!localInput.trim() && !attachedFile) || isBusy}
            className={`
                h-8 px-4 text-xs font-bold rounded flex items-center justify-center transition-all
                ${(!localInput.trim() && !attachedFile) || isBusy 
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
          <span>COMMANDS: /recon, /logic, /assess, /project</span>
      </div>
    </div>
  );
};
