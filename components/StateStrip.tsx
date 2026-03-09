
import React from 'react';
import { OrchestrationState } from '../types';

interface StateStripProps {
  currentState: OrchestrationState;
}

const StateStrip: React.FC<StateStripProps> = ({ currentState }) => {
  const states = [
    { id: OrchestrationState.IDLE, label: 'IDLE' },
    { id: OrchestrationState.PLANNING, label: 'PLAN' },
    { id: OrchestrationState.DECOMPOSING, label: 'DECOMP' },
    { id: OrchestrationState.EXECUTING, label: 'EXEC' },
    { id: OrchestrationState.VALIDATING, label: 'VALID' },
    { id: OrchestrationState.RETRYING, label: 'RETRY' },
    { id: OrchestrationState.SYNTHESIZING, label: 'SYNTH' },
    { id: OrchestrationState.SECURITY_BLOCKED, label: 'SEC_BLOCK' },
    { id: OrchestrationState.COMPLETED, label: 'DONE' },
  ];

  const getStatusColor = (stateId: OrchestrationState) => {
    if (stateId === currentState) {
      switch (stateId) {
        case OrchestrationState.RETRYING: return 'bg-amber-500 neo-glow-amber border-amber-400/50';
        case OrchestrationState.FAILED: return 'bg-rose-500 neo-glow-rose border-rose-400/50';
        case OrchestrationState.SECURITY_BLOCKED: return 'bg-rose-600 neo-glow-rose border-rose-500/50';
        case OrchestrationState.COMPLETED: return 'bg-emerald-500 neo-glow-emerald border-emerald-400/50';
        default: return 'bg-indigo-500 neo-glow-blue border-indigo-400/50';
      }
    }
    return 'bg-white/5 border-white/5 opacity-40';
  };

  const getTextColor = (stateId: OrchestrationState) => {
    if (stateId === currentState) return 'text-white font-bold';
    return 'text-[#a1a1a6]';
  };

  return (
    <div className="flex items-center gap-2 p-2 px-4 glass rounded-2xl border-white/5">
      {states.map((state, idx) => (
        <React.Fragment key={state.id}>
          <div className="flex flex-col items-center gap-1 min-w-[50px] transition-all duration-500">
            <div 
              className={`w-2.5 h-2.5 rounded-full border transition-all duration-500 ${getStatusColor(state.id)}`}
            ></div>
            <span className={`text-[8px] font-mono tracking-widest transition-all duration-500 ${getTextColor(state.id)}`}>
              {state.label}
            </span>
          </div>
          {idx < states.length - 1 && (
            <div className="h-[1px] w-4 bg-white/5 opacity-20"></div>
          )}
        </React.Fragment>
      ))}
      {currentState === OrchestrationState.FAILED && (
         <div className="flex flex-col items-center gap-1 min-w-[50px] ml-2">
            <div className="w-2.5 h-2.5 rounded-full border bg-rose-500 neo-glow-rose border-rose-400/50"></div>
            <span className="text-[8px] font-mono tracking-widest text-rose-400 font-bold">FAULT</span>
         </div>
      )}
    </div>
  );
};

export default StateStrip;
