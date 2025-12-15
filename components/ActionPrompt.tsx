
import React from 'react';
import { SuggestedAction } from '../types';

interface ActionPromptProps {
  actions: SuggestedAction[];
  onActionClick: (action: SuggestedAction) => void;
  className?: string;
}

export const ActionPrompt: React.FC<ActionPromptProps> = ({ actions, onActionClick, className }) => {
  if (!actions || actions.length === 0) return null;

  return (
    <div className={`w-full max-w-5xl mx-auto mb-6 ${className}`}>
      <div className="flex items-center gap-2 mb-3 px-1">
        <span className="w-1.5 h-1.5 bg-cyber-accent rounded-full animate-pulse"></span>
        <span className="text-[10px] font-mono text-cyber-accent uppercase tracking-widest">
            SUGGESTED NEXT STEPS
        </span>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {actions.map((action) => (
          <button
            key={action.id}
            onClick={() => onActionClick(action)}
            className="group relative flex items-start gap-3 p-3 text-left bg-cyber-800/40 border border-cyber-700/50 hover:bg-cyber-800 hover:border-cyber-accent rounded-lg transition-all duration-200 backdrop-blur-sm"
          >
            <div className="mt-1 shrink-0">
               {getActionIcon(action.type)}
            </div>
            <div>
              <div className="text-xs font-bold font-mono text-gray-200 group-hover:text-cyber-accent transition-colors">
                {action.label}
              </div>
              <div className="text-[10px] text-cyber-dim group-hover:text-gray-400 leading-tight mt-0.5">
                {action.description}
              </div>
            </div>
            
            {/* Decoration */}
            <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-cyber-700/0 group-hover:border-cyber-accent/50 rounded-tr transition-all"></div>
          </button>
        ))}
      </div>
    </div>
  );
};

const getActionIcon = (type: SuggestedAction['type']) => {
    switch (type) {
        case 'IMPORT_PROGRAM': return <span className="text-lg">⚡</span>;
        case 'RUN_RECON': return <span className="text-lg">📡</span>;
        case 'GENERATE_PLAYBOOK': return <span className="text-lg">♟️</span>;
        case 'HELP_FIND_BUGS': return <span className="text-lg">🧠</span>;
        case 'DRAFT_REPORT': return <span className="text-lg">📝</span>;
        default: return <span className="text-lg">👉</span>;
    }
};
