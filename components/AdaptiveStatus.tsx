
import React from 'react';
import { AdaptiveLayerMetrics } from '../types';

interface AdaptiveStatusProps {
  metrics: AdaptiveLayerMetrics;
}

const AdaptiveStatus: React.FC<AdaptiveStatusProps> = ({ metrics }) => {
  const isWorking = metrics.plannerLoad > 5 || metrics.activeTaskCount > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-1.5 h-1.5 rounded-full transition-all duration-700 ${isWorking ? 'bg-indigo-500 neo-glow-blue' : 'bg-white/10'}`}></div>
          <h3 className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a1a1a6]">Stratum Live Surface</h3>
        </div>
        {metrics.isScalingUp && (
          <div className="flex items-center gap-2 px-2 py-0.5 bg-emerald-500/10 rounded-full border border-emerald-500/20 animate-pulse">
            <span className="text-[8px] font-bold text-emerald-400 uppercase tracking-widest">Scaling Node</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="space-y-3">
          <div className={`flex justify-between text-[9px] font-mono uppercase tracking-[0.2em] transition-colors duration-700 ${isWorking ? 'text-[#a1a1a6]' : 'text-white/10'}`}>
            <span>Architect Node Load</span>
            <span className={isWorking ? 'text-indigo-400 font-bold' : ''}>{metrics.plannerLoad.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 bg-white/[0.03] rounded-full overflow-hidden border border-white/5 relative">
            <div 
              className={`h-full bg-indigo-500 transition-all duration-700 ease-out relative ${isWorking ? 'opacity-100' : 'opacity-20'}`}
              style={{ width: `${metrics.plannerLoad}%` }}
            >
              {isWorking && <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.4)_50%,transparent_100%)] animate-[shimmer_1.5s_infinite]"></div>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className={`glass-card rounded-[24px] p-5 flex flex-col items-center justify-center border border-white/5 transition-opacity ${isWorking ? 'opacity-100' : 'opacity-40'}`}>
            <span className="text-[9px] font-mono uppercase tracking-[0.15em] text-[#a1a1a6] opacity-40 mb-2">Active Tasks</span>
            <span className="text-2xl font-bold text-white">{metrics.activeTaskCount}</span>
          </div>

          <div className={`glass-card rounded-[24px] p-5 flex flex-col items-center justify-center border border-white/5 transition-opacity ${isWorking ? 'opacity-100' : 'opacity-40'}`}>
            <span className="text-[9px] font-mono uppercase tracking-[0.15em] text-[#a1a1a6] opacity-40 mb-2">Budget Util</span>
            <span className={`text-2xl font-bold ${isWorking ? 'text-emerald-400' : 'text-white/20'}`}>{metrics.budgetUtilization.toFixed(1)}%</span>
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#a1a1a6] opacity-60">Adaptive Logic Log</h4>
          <div className="space-y-2 max-h-48 overflow-y-auto minimal-scroll pr-1">
            {metrics.recentDecisions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 border border-dashed border-white/5 rounded-xl">
                <div className="w-1 h-1 rounded-full bg-indigo-500 animate-ping mb-2"></div>
                <p className="text-[9px] text-white/20 font-mono uppercase tracking-widest">Awaiting Stratum Signal...</p>
              </div>
            ) : (
              metrics.recentDecisions.map((decision, i) => (
                <div key={`${decision.timestamp}-${i}`} className="p-3 border border-white/5 rounded-xl bg-white/[0.02] hover:bg-white/[0.04] transition-all group">
                  <div className="flex justify-between mb-1">
                    <span className={`text-[8px] font-bold uppercase tracking-wider ${
                      decision.action === 'SCALE_UP' ? 'text-emerald-400' : 
                      decision.action === 'THROTTLE' ? 'text-rose-400' : 
                      decision.action === 'SCALE_DOWN' ? 'text-amber-400' : 
                      'text-indigo-400'
                    }`}>{decision.action}</span>
                    <span className="text-[8px] font-mono text-white/20 group-hover:text-white/40 transition-colors">
                      {new Date(decision.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#a1a1a6] leading-snug group-hover:text-white/80 transition-colors">{decision.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdaptiveStatus;
