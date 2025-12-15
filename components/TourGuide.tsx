
import React, { useState, useEffect, useLayoutEffect } from 'react';

interface Step {
  targetId: string;
  title: string;
  content: string;
  position: 'top' | 'bottom' | 'left' | 'right' | 'center';
}

const STEPS: Step[] = [
  {
    targetId: 'root', // Special case for center screen
    title: 'WELCOME TO GREYHAT OS',
    content: 'Your Autonomous Security Architect. This toolkit automates Recon, Vulnerability Discovery, and Reporting based on strict Rules of Engagement.',
    position: 'center'
  },
  {
    targetId: 'tour-import-btn',
    title: '1. IMPORT PROGRAM',
    content: 'Start here. Paste a Bug Bounty policy or Scope definition. Greyhat will parse targets and auto-configure the environment.',
    position: 'right'
  },
  {
    targetId: 'tour-mode-badge',
    title: '2. VIEW MODES',
    content: 'Toggle between "Architect Mode" (LLM Chat/Terminal) and "Operations Center" (Live Dashboard & Asset Graph).',
    position: 'bottom'
  },
  {
    targetId: 'tour-console',
    title: '3. COMMAND CONSOLE',
    content: 'The brain of the system. Type natural language requests like "Find IDORs in /api" or use commands like /recon, /scan, and /report.',
    position: 'top'
  },
  {
    targetId: 'tour-sys-backup',
    title: '4. DATA PERSISTENCE',
    content: 'All data is stored locally in your browser. Use these tools to Export/Backup your workspace before closing the tab.',
    position: 'right'
  }
];

interface TourGuideProps {
  onComplete: () => void;
}

export const TourGuide: React.FC<TourGuideProps> = ({ onComplete }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  const currentStep = STEPS[stepIndex];

  useLayoutEffect(() => {
    const updatePosition = () => {
      if (currentStep.position === 'center') {
        setCoords(null);
        return;
      }

      const el = document.getElementById(currentStep.targetId);
      if (el) {
        const rect = el.getBoundingClientRect();
        setCoords({
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height
        });
      } else {
        // Fallback if element not found (e.g. mobile view hidden sidebar)
        setCoords(null);
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [stepIndex, currentStep]);

  const handleNext = () => {
    if (stepIndex < STEPS.length - 1) {
      setStepIndex(prev => prev + 1);
    } else {
      onComplete();
    }
  };

  const getTooltipStyle = () => {
    if (!coords || currentStep.position === 'center') {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }

    const gap = 16;
    let top = 0;
    let left = 0;

    switch (currentStep.position) {
      case 'right':
        top = coords.top + (coords.height / 2) - 100; // rough vertical center
        left = coords.left + coords.width + gap;
        break;
      case 'bottom':
        top = coords.top + coords.height + gap;
        left = coords.left;
        break;
      case 'top':
        top = coords.top - gap - 200; // approximate height of tooltip
        left = coords.left;
        break;
      default:
        top = coords.top;
        left = coords.left;
    }

    return { top, left };
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col">
      {/* Dimmed Background */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-all duration-500" />

      {/* Spotlight Effect (Optional - purely visual highlight box) */}
      {coords && (
        <div 
          className="absolute border-2 border-cyber-accent shadow-[0_0_30px_rgba(0,240,255,0.4)] transition-all duration-300 rounded"
          style={{
            top: coords.top - 4,
            left: coords.left - 4,
            width: coords.width + 8,
            height: coords.height + 8
          }}
        />
      )}

      {/* Tooltip Card */}
      <div 
        className="absolute w-96 bg-cyber-900 border border-cyber-accent text-cyber-text rounded-lg shadow-2xl overflow-hidden flex flex-col transition-all duration-300 animate-in fade-in zoom-in-95"
        style={getTooltipStyle() as any}
      >
        <div className="h-1 bg-gradient-to-r from-cyber-danger via-cyber-accent to-cyber-success" />
        <div className="p-6">
          <div className="flex justify-between items-start mb-4">
             <h3 className="font-mono font-bold text-cyber-accent text-lg tracking-wider">
               {currentStep.title}
             </h3>
             <div className="text-[10px] text-cyber-dim font-mono">
               STEP {stepIndex + 1}/{STEPS.length}
             </div>
          </div>
          
          <p className="text-sm text-gray-300 leading-relaxed mb-6 font-sans">
            {currentStep.content}
          </p>

          <div className="flex justify-between items-center pt-4 border-t border-cyber-700">
            <button 
              onClick={onComplete}
              className="text-xs text-cyber-dim hover:text-white font-mono underline"
            >
              SKIP TOUR
            </button>
            <div className="flex gap-3">
              <button
                onClick={handleNext}
                className="px-6 py-2 bg-cyber-accent hover:bg-cyan-300 text-cyber-900 font-bold font-mono text-xs rounded transition-colors shadow-[0_0_15px_rgba(0,240,255,0.2)]"
              >
                {stepIndex === STEPS.length - 1 ? 'FINISH' : 'NEXT →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
