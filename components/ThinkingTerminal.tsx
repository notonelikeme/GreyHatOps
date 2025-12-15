import React, { useEffect, useRef } from 'react';

interface ThinkingTerminalProps {
  thoughts: string;
  isVisible: boolean;
}

export const ThinkingTerminal: React.FC<ThinkingTerminalProps> = ({
  thoughts,
  isVisible,
}) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isVisible && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [thoughts, isVisible]);

  // If there's nothing to show, keep the UI clean.
  if (!isVisible && !thoughts) return null;

  return (
    <div className="bg-cyber-900 border border-cyber-700 rounded-xl shadow-xl flex flex-col h-64 overflow-hidden mb-8">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-cyber-700 bg-black/40">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyber-accent animate-pulse" />
          <span className="text-[10px] font-mono tracking-[0.2em] text-cyber-dim uppercase">
            Reasoning Channel
          </span>
        </div>
        <span className="text-[10px] font-mono text-cyber-dim">
          hidden · planning
        </span>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-3 text-xs font-mono text-cyber-dim overflow-y-auto custom-scrollbar whitespace-pre-wrap break-words">
        {thoughts || 'Agent is planning the scan and report structure...'}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};
