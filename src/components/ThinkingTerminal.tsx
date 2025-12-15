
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

  if (!isVisible && !thoughts) return null;

  // Split lines for cleaner rendering
  const lines = thoughts.split('\n').filter(line => line.trim() !== '');

  return (
    <div className="bg-[#05050a] border border-cyber-700 rounded-lg overflow-hidden mb-6 font-mono text-[10px]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-cyber-700 bg-cyber-900/50">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
             <div className="w-2 h-2 rounded-full bg-red-500/20 border border-red-500/50"></div>
             <div className="w-2 h-2 rounded-full bg-yellow-500/20 border border-yellow-500/50"></div>
             <div className="w-2 h-2 rounded-full bg-green-500/20 border border-green-500/50"></div>
          </div>
          <span className="text-cyber-dim ml-2">agent_trace.log</span>
        </div>
        <span className="text-cyber-accent animate-pulse text-[9px]">LIVE</span>
      </div>

      {/* Body */}
      <div className="p-3 max-h-60 overflow-y-auto custom-scrollbar space-y-1">
        {lines.length > 0 ? (
            lines.map((line, i) => (
                <div key={i} className="flex gap-2">
                    <span className="text-cyber-dim opacity-50 w-6 shrink-0 text-right">{i+1}</span>
                    <span className="text-gray-400 break-words leading-tight">{line}</span>
                </div>
            ))
        ) : (
            <div className="flex items-center gap-2 text-cyber-dim animate-pulse">
                <span>_</span> Initializing Reasoning Engine...
            </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};
