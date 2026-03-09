
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WorkflowResult } from '../types';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: WorkflowResult | null;
}

const ReviewModal: React.FC<ReviewModalProps> = ({ isOpen, onClose, result }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-xl"
          />
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-2xl glass rounded-[40px] border border-white/10 overflow-hidden shadow-2xl"
          >
            <div className="p-10">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-1">Fault Review</h2>
                  <p className="text-xs font-mono text-rose-400 uppercase tracking-widest">Diagnostic Analysis & Feedback</p>
                </div>
                <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>

              <div className="space-y-8">
                <div className="p-6 bg-rose-500/5 border border-rose-500/10 rounded-3xl">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-rose-400 mb-3">System Diagnostic Report</h3>
                  <div className="text-sm font-mono text-white/70 whitespace-pre-wrap max-h-60 overflow-y-auto minimal-scroll leading-relaxed">
                    {result?.diagnosticReport || "Analyzing stratum context... No report available yet."}
                  </div>
                </div>

                {result?.failureReasons && (
                  <div className="space-y-4">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#a1a1a6]">Agent-Specific Faults</h3>
                    <div className="grid grid-cols-1 gap-3 max-h-48 overflow-y-auto minimal-scroll pr-2">
                      {Object.entries(result.failureReasons).map(([agentId, reasons]) => (
                        <div key={agentId} className="p-4 bg-white/5 border border-white/5 rounded-2xl">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]" />
                            <span className="text-[10px] font-bold text-white uppercase tracking-wider">@{agentId}</span>
                          </div>
                          <div className="space-y-2">
                            {(reasons as string[]).map((reason, idx) => (
                              <p key={idx} className="text-[11px] text-white/60 font-mono leading-tight pl-3 border-l border-white/10 italic">
                                {reason}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-6 bg-white/5 border border-white/10 rounded-3xl">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#a1a1a6] mb-3">Raw Output at Failure</h3>
                  <div className="text-xs font-mono text-white/40 whitespace-pre-wrap max-h-32 overflow-y-auto minimal-scroll">
                    {typeof result?.finalOutput === 'object' 
                      ? JSON.stringify(result.finalOutput, null, 2) 
                      : (result?.finalOutput || "No output captured.")}
                  </div>
                </div>

                <button 
                  onClick={onClose}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-full font-bold text-sm uppercase tracking-widest transition-all"
                >
                  Acknowledge & Close
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ReviewModal;
