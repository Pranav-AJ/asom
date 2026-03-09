
import React from 'react';
import OrchestrationGraph from './OrchestrationGraph';
import { AgentMetadata, ExecutionTrace } from '../types';

interface GraphModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal: string;
  agents: AgentMetadata[];
  onNodeClick: (trace: ExecutionTrace) => void;
}

const GraphModal: React.FC<GraphModalProps> = ({ isOpen, onClose, goal, agents, onNodeClick }) => {
  React.useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[130] flex items-center justify-center p-6 sm:p-12 bg-black/80 backdrop-blur-2xl animate-in fade-in duration-500"
      onClick={onClose}
    >
      <div 
        className="w-[95vw] h-[90vh] max-w-7xl glass rounded-[48px] overflow-hidden shadow-[0_48px_96px_rgba(0,0,0,0.8),0_0_80px_rgba(99,102,241,0.1)] flex flex-col border-white/10 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-8 border-b border-white/5 flex items-center justify-between shrink-0 bg-white/[0.02]">
          <div className="flex items-center gap-5">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 neo-glow-blue">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2.5"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">Neural Stratum Visualization</h2>
              <p className="text-[9px] text-[#a1a1a6] font-mono uppercase tracking-[0.4em] font-bold mt-0.5 opacity-50">
                Full-Scale Orchestration Topology • Real-Time Telemetry
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white/10 rounded-full text-[#a1a1a6] hover:text-white transition-all transform hover:rotate-90">
             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div className="flex-1 relative bg-[#050506] overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <OrchestrationGraph currentGoal={goal} agents={agents} onNodeClick={onNodeClick} />
          </div>
        </div>

        <div className="px-10 py-5 bg-black/40 border-t border-white/5 flex justify-between items-center text-[9px] font-mono text-[#a1a1a6] uppercase tracking-[0.4em] font-bold">
          <div className="flex items-center gap-6">
            <span className="opacity-40">Stratum Topology Map</span>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-emerald-500/60">Live Feed Active</span>
            </div>
          </div>
          <span className="opacity-40">Press ESC or click outside to collapse</span>
        </div>
      </div>
    </div>
  );
};

export default GraphModal;
