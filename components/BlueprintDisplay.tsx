import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';

interface BlueprintDisplayProps {
  content: string;
}

export const BlueprintDisplay: React.FC<BlueprintDisplayProps> = ({ content }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [viewMode, setViewMode] = useState<'compact' | 'full'>('compact');

  return (
    <div className="w-full bg-cyber-800 rounded-lg border border-cyber-700 shadow-xl overflow-hidden relative transition-all duration-300 my-4 group">
      <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-cyber-danger via-cyber-accent to-cyber-success opacity-50 group-hover:opacity-100 transition-opacity"></div>
      
      {/* Header */}
      <div 
        className="flex items-center justify-between p-3 border-b border-cyber-700 bg-cyber-900 cursor-pointer hover:bg-cyber-800 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
            <svg className={`w-4 h-4 text-cyber-accent transition-transform duration-300 ${isExpanded ? 'rotate-90' : 'rotate-0'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <h2 className="text-xs font-bold text-cyber-text tracking-widest font-mono flex items-center gap-2">
            GENERATED_BLUEPRINT.MD
            </h2>
        </div>
        
        <div className="flex gap-2">
           {isExpanded && (
               <button
                 onClick={(e) => { e.stopPropagation(); setViewMode(viewMode === 'compact' ? 'full' : 'compact'); }}
                 className="px-2 py-1 text-[10px] font-mono font-bold border border-cyber-700 hover:border-cyber-dim text-cyber-dim hover:text-white transition-colors rounded bg-cyber-900"
               >
                 {viewMode === 'full' ? 'MINIMIZE' : 'EXPAND'}
               </button>
           )}
           <button 
             onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(content); }}
             className="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-cyber-500 hover:border-cyber-accent text-cyber-dim hover:text-cyber-accent transition-colors rounded bg-cyber-900"
           >
             COPY
           </button>
        </div>
      </div>

      {/* Content Body */}
      {isExpanded && (
          <div className={`p-4 overflow-y-auto custom-scrollbar bg-[#0c0c0c] transition-all duration-500 ease-in-out ${viewMode === 'full' ? 'max-h-[800px]' : 'max-h-[160px]'}`}>
            <div className="prose prose-invert prose-sm prose-pre:bg-cyber-900 prose-pre:border prose-pre:border-cyber-700 max-w-none font-sans text-cyber-text">
                <ReactMarkdown
                components={{
                    code({node, inline, className, children, ...props}: any) {
                    const match = /language-(\w+)/.exec(className || '')
                    return !inline && match ? (
                        <div className="relative group my-2 rounded-lg overflow-hidden border border-cyber-700">
                        <div className="bg-cyber-900 px-3 py-1 border-b border-cyber-700 flex justify-between items-center">
                            <span className="text-[9px] text-cyber-accent font-mono font-bold uppercase">{match[1]}</span>
                        </div>
                        <code className={`${className} block p-3 bg-[#0c0c0c] text-xs font-mono text-gray-300 leading-relaxed overflow-x-auto`} {...props}>
                            {children}
                        </code>
                        </div>
                    ) : (
                        <code className="bg-cyber-700/50 px-1 py-0.5 rounded text-cyber-accent font-mono text-xs border border-cyber-700/50" {...props}>
                        {children}
                        </code>
                    )
                    },
                    h1: ({node, ...props}) => <h1 className="text-lg font-bold text-white mb-3 border-b border-cyber-700 pb-1" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-sm font-bold text-cyber-accent mt-4 mb-2 flex items-center gap-2" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-xs font-semibold text-white mt-3 mb-1" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc pl-4 space-y-1 text-cyber-dim text-xs" {...props} />,
                    p: ({node, ...props}) => <p className="text-xs leading-relaxed mb-2 text-gray-400" {...props} />,
                }}
                >
                {content}
                </ReactMarkdown>
            </div>
            
            {/* Gradient Overlay for Compact Mode */}
            {viewMode === 'compact' && (
                <div className="absolute bottom-0 left-0 w-full h-12 bg-gradient-to-t from-[#0c0c0c] to-transparent pointer-events-none flex items-end justify-center pb-2">
                    <span className="text-[9px] font-mono text-cyber-dim opacity-60">SCROLL OR EXPAND TO SEE MORE</span>
                </div>
            )}
        </div>
      )}
    </div>
  );
};
