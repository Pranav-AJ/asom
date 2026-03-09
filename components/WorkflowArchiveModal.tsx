
import React from 'react';
import { WorkflowResult } from '../types';

interface WorkflowArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: WorkflowResult[];
  selectedWorkflowId: string | null;
  onSelect: (h: WorkflowResult) => void;
  onReplay: (e: React.MouseEvent, h: WorkflowResult) => void;
  onClear: () => void;
}

const WorkflowArchiveModal: React.FC<WorkflowArchiveModalProps> = ({
  isOpen,
  onClose,
  history,
  selectedWorkflowId,
  onSelect,
  onReplay,
  onClear
}) => {
  const [isConfirmingClear, setIsConfirmingClear] = React.useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-8 bg-black/80 backdrop-blur-2xl animate-in fade-in duration-500">
      <div className="w-full max-w-4xl glass rounded-[48px] overflow-hidden shadow-[0_48px_96px_rgba(0,0,0,0.8)] flex flex-col max-h-[85vh] border-white/10">
        <div className="p-10 border-b border-white/5 flex items-center justify-between shrink-0 bg-white/[0.02]">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-3xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2"><path d="M21 8H3V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2zM21 10H3v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V10zM12 13v4M9 15h6"/></svg>
            </div>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-white">Workflow Stratum Archive</h2>
              <p className="text-[10px] text-[#a1a1a6] font-mono uppercase tracking-[0.4em] font-bold mt-1 opacity-60">
                Historical Execution Records • {history.length} Entries
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {history.length > 0 && (
              <div className="flex items-center gap-2">
                {isConfirmingClear ? (
                  <div className="flex items-center gap-2 animate-in slide-in-from-right-4 duration-300">
                    <span className="text-[9px] font-mono text-rose-400 uppercase tracking-widest mr-2">Confirm Purge?</span>
                    <button 
                      onClick={() => {
                        console.log("WorkflowArchiveModal: Clear All confirmed via UI");
                        onClear();
                        setIsConfirmingClear(false);
                      }}
                      className="px-4 py-2 bg-rose-600 text-white rounded-xl text-[9px] font-bold uppercase tracking-widest transition-all hover:bg-rose-500"
                    >
                      Yes, Clear
                    </button>
                    <button 
                      onClick={() => setIsConfirmingClear(false)}
                      className="px-4 py-2 bg-white/10 text-white rounded-xl text-[9px] font-bold uppercase tracking-widest transition-all hover:bg-white/20"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => setIsConfirmingClear(true)}
                    className="px-6 py-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all"
                  >
                    Clear All
                  </button>
                )}
              </div>
            )}
            <button onClick={onClose} className="p-4 hover:bg-white/5 rounded-full text-[#a1a1a6] transition-all transform hover:rotate-90">
               <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-10 space-y-6 minimal-scroll">
          {history.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center opacity-20">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><path d="M21 8H3V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2zM21 10H3v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V10z"/></svg>
              <p className="mt-4 font-mono uppercase tracking-widest text-sm">No records found in stratum</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {history.map((h, idx) => (
                <div 
                  key={`archive-item-${h.workflowId}-${idx}`} 
                  className={`p-8 rounded-[32px] transition-all cursor-pointer border group relative overflow-hidden flex items-center justify-between ${selectedWorkflowId === h.workflowId ? 'bg-indigo-500/10 border-indigo-500/40 shadow-[0_0_40px_rgba(99,102,241,0.1)]' : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/5'}`} 
                  onClick={() => {
                    onSelect(h);
                    onClose();
                  }}
                >
                  <div className="flex-1 mr-8">
                    <div className="flex items-center gap-3 mb-3">
                      <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${h.success ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
                        {h.success ? 'SUCCESS' : 'FAULT'}
                      </span>
                      <span className="text-[9px] font-mono text-white/20 uppercase tracking-widest">
                        ID: {h.workflowId}
                      </span>
                    </div>
                    <p className={`text-lg font-medium leading-tight transition-colors ${selectedWorkflowId === h.workflowId ? 'text-white' : 'text-white/80'}`}>
                      {h.goal}
                    </p>
                  </div>

                  <div className="flex items-center gap-12 shrink-0">
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] font-mono uppercase text-[#a1a1a6] tracking-widest opacity-40 mb-1">Economics</span>
                      <span className="text-sm font-bold text-indigo-300">${h.economics.totalCost.toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] font-mono uppercase text-[#a1a1a6] tracking-widest opacity-40 mb-1">Latency</span>
                      <span className="text-sm font-bold text-white">{(h.totalLatency / 1000).toFixed(2)}s</span>
                    </div>
                    <button 
                      onClick={(e) => {
                        onReplay(e, h);
                        onClose();
                      }}
                      className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-indigo-500 text-white flex items-center justify-center transition-all border border-white/5 hover:border-indigo-400 group-hover:scale-110"
                      title="Replay Workflow"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-10 py-6 bg-black/40 border-t border-white/5 flex justify-center items-center text-[10px] font-mono text-[#a1a1a6] uppercase tracking-[0.4em] font-bold">
          <span className="opacity-60">Stratum Archive • End of Records</span>
        </div>
      </div>
    </div>
  );
};

export default WorkflowArchiveModal;
