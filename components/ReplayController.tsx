
import React from 'react';
import { ExecutionTrace } from '../types';

interface ReplayControllerProps {
  steps: ExecutionTrace[];
  currentStepIndex: number;
  onStepChange: (index: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onClose: () => void;
}

const ReplayController: React.FC<ReplayControllerProps> = ({
  steps,
  currentStepIndex,
  onStepChange,
  isPlaying,
  onTogglePlay,
  onClose
}) => {
  return (
    <div className="absolute bottom-24 left-1/2 -translate-x-1/2 w-[600px] glass rounded-[32px] p-6 border-indigo-500/30 shadow-[0_32px_64px_rgba(0,0,0,0.6)] z-[80] animate-in slide-in-from-bottom-10 duration-500">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shadow-[0_0_8px_#f59e0b]"></div>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-amber-400">Deterministic Replay Mode</span>
        </div>
        <button onClick={onClose} className="text-[#a1a1a6] hover:text-white transition-colors">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <div className="flex items-center gap-6">
        <button 
          onClick={onTogglePlay}
          className="w-12 h-12 rounded-full bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white transition-all shadow-lg shadow-indigo-500/20"
        >
          {isPlaying ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6V4zm8 0h4v16h4V4z"/></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="ml-1"><path d="M8 5v14l11-7z"/></svg>
          )}
        </button>

        <div className="flex-1 space-y-2">
          <div className="flex justify-between text-[9px] font-mono uppercase text-[#a1a1a6] tracking-widest px-1">
            <span>Step {currentStepIndex + 1} of {steps.length}</span>
            <span>{steps[currentStepIndex]?.taskType}</span>
          </div>
          <div className="relative h-6 flex items-center group">
            <input 
              type="range" 
              min="0" 
              max={steps.length - 1} 
              value={currentStepIndex}
              onChange={(e) => onStepChange(parseInt(e.target.value))}
              className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500 outline-none"
            />
            <div className="absolute left-0 right-0 pointer-events-none flex justify-between px-1">
              {steps.map((_, i) => (
                <div 
                  key={i} 
                  className={`w-1 h-1 rounded-full transition-all ${i <= currentStepIndex ? 'bg-indigo-400 scale-125' : 'bg-white/20'}`}
                ></div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button 
            disabled={currentStepIndex === 0}
            onClick={() => onStepChange(currentStepIndex - 1)}
            className="p-3 glass border border-white/5 rounded-2xl hover:bg-white/5 disabled:opacity-20 transition-all"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <button 
            disabled={currentStepIndex === steps.length - 1}
            onClick={() => onStepChange(currentStepIndex + 1)}
            className="p-3 glass border border-white/5 rounded-2xl hover:bg-white/5 disabled:opacity-20 transition-all"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReplayController;
