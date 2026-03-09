
import React, { useRef, useEffect } from 'react';
import { TimelineEvent } from '../types';

interface TimelinePanelProps {
  events: TimelineEvent[];
  isOpen: boolean;
  onToggle: () => void;
}

const TimelinePanel: React.FC<TimelinePanelProps> = ({ events, isOpen, onToggle }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current && isOpen) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events, isOpen]);

  const getStatusColor = (status: TimelineEvent['status']) => {
    switch (status) {
      case 'success': return 'text-emerald-400';
      case 'error': return 'text-rose-400';
      case 'warning': return 'text-amber-400';
      case 'running': return 'text-indigo-400 animate-pulse';
      default: return 'text-sky-400';
    }
  };

  const getStatusBg = (status: TimelineEvent['status']) => {
    switch (status) {
      case 'success': return 'bg-emerald-500/10 border-emerald-500/20';
      case 'error': return 'bg-rose-500/10 border-rose-500/20';
      case 'warning': return 'bg-amber-500/10 border-amber-500/20';
      case 'running': return 'bg-indigo-500/10 border-indigo-500/20';
      default: return 'bg-sky-500/10 border-sky-500/20';
    }
  };

  return (
    <div 
      className={`fixed bottom-0 left-8 right-8 transition-all duration-700 cubic-bezier(0.16, 1, 0.3, 1) z-[60] glass rounded-t-[32px] shadow-[0_-20px_60px_rgba(0,0,0,0.4)] ${
        isOpen ? 'h-72' : 'h-14'
      }`}
    >
      <div 
        onClick={onToggle}
        className="h-14 flex items-center justify-between px-10 cursor-pointer hover:bg-white/[0.03] transition-colors rounded-t-[32px]"
      >
        <div className="flex items-center gap-5">
          <div className={`w-2 h-2 rounded-full ${events.some(e => e.status === 'running') ? 'bg-indigo-500 neo-glow-blue animate-ping' : 'bg-white/10'}`}></div>
          <span className="text-[11px] font-bold uppercase tracking-[0.5em] text-[#a1a1a6]">Stratum Live Trace</span>
          {events.length > 0 && (
            <span className="text-[10px] font-mono bg-white/5 text-white/60 px-2.5 py-0.5 rounded-full border border-white/5">
              {events.length} SIGNALS
            </span>
          )}
        </div>
        <button className="text-[#a1a1a6] hover:text-white transition-all transform hover:scale-110">
          <svg 
            width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
            className={`transition-transform duration-500 ${isOpen ? 'rotate-180' : ''}`}
          >
            <path d="m18 15-6-6-6 6"/>
          </svg>
        </button>
      </div>

      <div 
        ref={scrollRef}
        className={`overflow-y-auto px-10 pb-6 space-y-4 minimal-scroll transition-opacity duration-500 ${isOpen ? 'opacity-100 h-56 mt-2' : 'opacity-0 h-0 overflow-hidden'}`}
      >
        {events.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-[11px] font-mono text-[#a1a1a6] uppercase tracking-[0.3em] opacity-20 italic">Awaiting propagation...</p>
          </div>
        ) : (
          events.map((event) => (
            <div key={event.id} className="flex gap-8 group">
              <span className="text-[10px] font-mono text-white/20 shrink-0 w-24 pt-1">
                {new Date(event.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
              <div className="flex flex-col flex-1 border-l border-white/5 pl-8 pb-3 relative">
                <div className={`absolute -left-[5px] top-2.5 w-2 h-2 rounded-full border border-[#0e0e0e] ${getStatusColor(event.status).replace('text-', 'bg-')}`}></div>
                <div className="flex items-center gap-4 mb-1.5">
                  <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${getStatusBg(event.status)} ${getStatusColor(event.status)}`}>
                    {event.type}
                  </span>
                  <span className="text-[11px] font-bold text-white/80 tracking-tight">@{event.agentId}</span>
                </div>
                <p className={`text-[13px] leading-relaxed ${event.status === 'error' ? 'text-rose-200' : 'text-[#a1a1a6]'}`}>
                  {event.description}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default TimelinePanel;
