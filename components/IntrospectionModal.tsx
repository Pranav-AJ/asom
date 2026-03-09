
import React from 'react';
import { ExecutionTrace } from '../types';

interface IntrospectionModalProps {
  trace: ExecutionTrace | null;
  onClose: () => void;
}

const IntrospectionModal: React.FC<IntrospectionModalProps> = ({ trace, onClose }) => {
  if (!trace) return null;

  const isPlanning = trace.taskType === 'PLANNING';

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-8 bg-black/70 backdrop-blur-xl animate-in fade-in duration-500">
      <div className="w-full max-w-5xl glass rounded-[48px] overflow-hidden shadow-[0_48px_96px_rgba(0,0,0,0.6)] flex flex-col max-h-[90vh] border-white/10">
        <div className="p-10 border-b border-white/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-6">
            <div className={`w-16 h-16 rounded-3xl flex items-center justify-center font-bold text-2xl ${isPlanning ? 'bg-indigo-500 text-white neo-glow-blue' : 'bg-indigo-500/10 text-indigo-400'}`}>
              {trace.taskType[0]}
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                {isPlanning ? 'Architect Stratum Introspection' : `Introspection Trace: @${trace.agentId}`}
              </h2>
              <p className="text-[10px] text-[#a1a1a6] font-mono uppercase tracking-[0.3em] font-bold mt-1 opacity-60">
                {trace.taskType} NODE • {new Date(trace.timestamp).toLocaleTimeString()}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-4 hover:bg-white/5 rounded-full text-[#a1a1a6] transition-all transform hover:rotate-90">
             <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-10 space-y-12 minimal-scroll">
          <div className="grid grid-cols-4 gap-6">
            {[
              { label: 'Confidence', val: `${(trace.confidence * 100).toFixed(1)}%`, color: 'text-indigo-400' },
              { label: 'Latency', val: `${trace.latency.toFixed(0)}MS`, color: 'text-emerald-400' },
              { label: 'Recovery', val: trace.retryCount || 0, color: 'text-amber-400' },
              { label: 'Payload', val: (trace.tokenUsage?.prompt || 0) + (trace.tokenUsage?.completion || 0), color: 'text-sky-400' }
            ].map(stat => (
              <div key={stat.label} className="p-6 glass-card rounded-[32px]">
                <span className="text-[10px] font-mono uppercase text-[#a1a1a6] tracking-widest block mb-1 opacity-50">{stat.label}</span>
                <p className={`text-xl font-bold ${stat.color}`}>{stat.val}</p>
              </div>
            ))}
          </div>

          <section className="space-y-4">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">System Instruction Set (Prompt)</h3>
            <div className="bg-black/40 rounded-[32px] p-8 border border-white/5 font-mono text-[12px] text-[#a1a1a6] leading-relaxed whitespace-pre-wrap overflow-x-auto">
              <span className="text-indigo-400/60 select-none">// START SYSTEM_PROMPT{"\n"}</span>
              {trace.systemInstruction || "Default behavior profile applied."}
              <span className="text-indigo-400/60 select-none">{"\n"}// END SYSTEM_PROMPT</span>
            </div>
          </section>

          {isPlanning && trace.output && typeof trace.output === 'object' && (
            <>
              <div className="grid grid-cols-2 gap-8">
                <section className="space-y-4">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">Decomposition Strategy</h3>
                  <div className="bg-indigo-500/[0.03] rounded-[32px] p-8 border border-indigo-500/10 min-h-[140px]">
                    <p className="text-[15px] text-indigo-100 leading-relaxed font-light">
                      {trace.output.strategy || "Sequential Task Execution"}
                    </p>
                  </div>
                </section>
                <section className="space-y-4">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">Decision Rationale</h3>
                  <div className="bg-white/[0.02] rounded-[32px] p-8 border border-white/5 min-h-[140px]">
                    <p className="text-[14px] text-[#a1a1a6] leading-relaxed">
                      {trace.output.rationale || "Task set optimized for minimal cross-dependency."}
                    </p>
                  </div>
                </section>
              </div>

              <section className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">Identified Subtasks (Plan)</h3>
                <div className="space-y-3">
                  {(trace.output.subtasks || []).map((task: string, idx: number) => (
                    <div key={idx} className="bg-black/40 p-6 rounded-[24px] border border-white/5 flex gap-6 items-center">
                       <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-[10px] font-mono text-[#a1a1a6] border border-white/10">
                         {idx + 1}
                       </div>
                       <p className="text-[14px] text-white/90 font-medium">{task}</p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {!isPlanning && (
            <>
              <section className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">Cognitive Reasoning Trace</h3>
                <div className="bg-indigo-500/[0.03] rounded-[32px] p-8 border border-indigo-500/10 text-[15px] text-indigo-100 leading-relaxed italic font-light">
                  {trace.reasoning || "Autonomous heuristic pathing engaged. Agent converged on optimal output state through multi-layered context validation."}
                </div>
              </section>

              <section className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">Structured Output Payload</h3>
                <div className="bg-black/60 rounded-[32px] p-8 border border-emerald-500/20 font-mono text-[13px] text-emerald-400 leading-relaxed shadow-inner shadow-black">
                   {typeof trace.output === 'string' ? trace.output : JSON.stringify(trace.output, null, 2)}
                </div>
              </section>

              {trace.messages && trace.messages.length > 0 && (
                <section className="space-y-4">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6] pl-2">Inter-Agent Communication Log</h3>
                  <div className="space-y-4">
                    {trace.messages.map((msg, idx) => (
                      <div key={idx} className="bg-white/[0.02] p-6 rounded-[24px] border border-white/5 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] font-mono bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded border border-indigo-500/20 uppercase tracking-widest">
                              {msg.intent}
                            </span>
                            <span className="text-[11px] font-bold text-white/80">
                              @{msg.senderId} → @{msg.receiverId}
                            </span>
                          </div>
                          <span className="text-[9px] font-mono text-[#a1a1a6] opacity-40 uppercase tracking-widest">
                            Signal {idx + 1}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#a1a1a6] leading-relaxed italic">
                          "{msg.content}"
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <div className="px-10 py-6 bg-black/40 border-t border-white/5 flex justify-between items-center text-[10px] font-mono text-[#a1a1a6] uppercase tracking-[0.4em] font-bold">
          <span className="opacity-60">Neural Consumption: {trace.tokenUsage?.prompt} IN / {trace.tokenUsage?.completion} OUT</span>
          <span className="opacity-60">Node Stratum: {trace.agentId.includes('senior') || isPlanning ? 'Intelligent Tier' : 'Velocity Tier'}</span>
        </div>
      </div>
    </div>
  );
};

export default IntrospectionModal;
