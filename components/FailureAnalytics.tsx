
import React, { useMemo } from 'react';
import { AgentMetadata, TaskStatus } from '../types';
import { useWorkflow } from '../context/WorkflowContext';

interface FailureAnalyticsProps {
  agents: AgentMetadata[];
}

const FailureAnalytics: React.FC<FailureAnalyticsProps> = ({ agents }) => {
  const { state } = useWorkflow();
  const systemReliability = useMemo(() => {
    const totalExecutions = agents.reduce((acc, a) => acc + a.metrics.totalExecutions, 0);
    if (totalExecutions === 0) return 0.982;
    return agents.reduce((acc, a) => acc + (a.metrics.successRate * (a.metrics.totalExecutions / totalExecutions)), 0);
  }, [agents]);

  const retryEfficiency = useMemo(() => {
    if (agents.length === 0) return 100;
    // Since we synchronize global efficiency to all agents in the registry,
    // we can just take it from the first one.
    return agents[0].metrics.retryEfficiency;
  }, [agents]);

  const activeAgentIds = useMemo(() => 
    new Set(state.traces.filter(t => t.status === TaskStatus.RUNNING).map(t => t.agentId)),
    [state.traces]
  );

  const isAnyAgentWorking = activeAgentIds.size > 0;
  const degradedNodes = agents.filter(a => a.isDegraded);
  const strokeDashArray = 364.4;

  return (
    <div className="space-y-10 animate-slide-up" style={{ animationDelay: '0.3s' }}>
      <div className="flex items-center gap-2">
        <div className={`w-1.5 h-1.5 rounded-full bg-rose-500 ${isAnyAgentWorking ? 'neo-glow-rose' : 'opacity-20'}`}></div>
        <h3 className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a1a1a6]">Failure Intelligence</h3>
      </div>

      <div className="flex flex-col items-center justify-center p-8 glass-card rounded-[40px] border-rose-500/10 bg-rose-500/[0.02] shadow-[inset_0_0_20px_rgba(244,63,94,0.03)] relative overflow-hidden group">
        <div className={`absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent transition-opacity duration-700 ${isAnyAgentWorking ? 'opacity-100' : 'opacity-0'}`}></div>
        <div className="relative w-32 h-32 flex items-center justify-center">
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 128 128">
            <circle cx="64" cy="64" r="58" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
            <circle 
              cx="64" cy="64" r="58" fill="none" stroke="url(#reli_grad_final)" strokeWidth="8" 
              strokeDasharray={strokeDashArray} 
              strokeDashoffset={strokeDashArray - (strokeDashArray * systemReliability)}
              strokeLinecap="round" 
              className="transition-all duration-1000 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
            />
            <defs>
              <linearGradient id="reli_grad_final" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f43f5e" />
                <stop offset="50%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <div className="flex items-baseline leading-none">
              <span className="text-3xl font-black text-white tracking-tighter">{(systemReliability * 100).toFixed(1)}</span>
              <span className="text-[10px] font-bold text-[#a1a1a6] ml-0.5">%</span>
            </div>
            <span className="text-[7px] font-mono uppercase text-indigo-400 font-bold tracking-[0.2em] mt-1">Reliability</span>
          </div>
        </div>
      </div>

      <section className="space-y-5">
        <div className="flex justify-between items-center px-1">
          <h4 className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#a1a1a6] opacity-60">Neural Spectrograph</h4>
          <div className="flex items-center gap-2">
            <div className={`w-1.5 h-1.5 rounded-full bg-indigo-500 ${isAnyAgentWorking ? 'animate-pulse' : 'opacity-10'}`}></div>
            <span className={`text-[8px] font-mono font-bold uppercase ${isAnyAgentWorking ? 'text-indigo-400' : 'text-white/10'}`}>
              {isAnyAgentWorking ? 'Live Signal' : 'Signal Dormant'}
            </span>
          </div>
        </div>
        
        <div className="space-y-3 relative">
          {isAnyAgentWorking && (
            <div className="absolute top-0 bottom-0 w-[2px] bg-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.5)] z-10 left-0 animate-[scan_4s_linear_infinite] pointer-events-none"></div>
          )}

          {agents.map(agent => (
            <div 
              key={`failure-agent-${agent.id}`} 
              className={`flex items-center justify-between p-3.5 glass border border-white/5 rounded-2xl group transition-all duration-500 relative overflow-hidden ${activeAgentIds.has(agent.id) ? 'bg-white/[0.08] border-indigo-500/30' : 'hover:bg-white/[0.04]'}`}
            >
              <div className="flex flex-col gap-0.5 z-20">
                <span className={`text-[10px] font-black transition-colors ${activeAgentIds.has(agent.id) ? 'text-indigo-400' : agent.isDegraded ? 'text-rose-400' : 'text-white/40 group-hover:text-white'}`}>
                  @{agent.id}
                </span>
              </div>
              
              <div className="flex gap-1.5 h-6 items-center px-2 bg-black/20 rounded-lg border border-white/5 relative z-20">
                {agent.metrics.successHistory.map((res, i) => {
                  const executionId = Math.max(0, agent.metrics.totalExecutions - 10) + i;
                  return (
                    <div 
                      key={`${agent.id}-hist-${executionId}`} 
                      className={`w-2 h-4 rounded-sm transition-all duration-700 cubic-bezier(0.16, 1, 0.3, 1) ${
                        res === 1 
                          ? 'bg-indigo-500/10 border border-indigo-500/10' 
                          : 'bg-rose-500 shadow-[0_0_10px_#f43f5e] border border-rose-400 animate-pulse'
                      } ${activeAgentIds.has(agent.id) && res === 1 ? 'bg-indigo-500/40' : ''}`}
                    ></div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 p-6 glass-card rounded-[32px] border-amber-500/10 bg-amber-500/[0.01]">
        <div className="flex justify-between items-center mb-1">
          <h4 className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#a1a1a6] opacity-60">Recovery Efficiency</h4>
          <span className="text-xs font-black text-amber-400 font-mono tracking-tighter">{retryEfficiency.toFixed(1)}%</span>
        </div>
        <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5 relative">
          <div 
            className={`h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-1000 cubic-bezier(0.16, 1, 0.3, 1) ${isAnyAgentWorking ? 'shadow-[0_0_15px_rgba(245,158,11,0.5)]' : 'opacity-30'}`} 
            style={{ width: `${retryEfficiency}%` }}
          >
            {isAnyAgentWorking && <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.2)_50%,transparent_100%)] animate-[shimmer_2s_infinite]"></div>}
          </div>
        </div>
      </section>

      {degradedNodes.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-[9px] font-black uppercase tracking-[0.2em] text-rose-400 flex items-center gap-2">
             <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></div>
             CRITICAL DEGRADATION
          </h4>
          <div className="space-y-2">
            {degradedNodes.map(node => (
              <div key={`degraded-${node.id}`} className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-[24px] flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-8 bg-rose-500 rounded-full shadow-[0_0_10px_#f43f5e]"></div>
                  <span className="text-[12px] font-bold text-rose-200">@{node.id}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <style>{`
        @keyframes scan {
          0% { left: 5%; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { left: 95%; opacity: 0; }
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

export default FailureAnalytics;
