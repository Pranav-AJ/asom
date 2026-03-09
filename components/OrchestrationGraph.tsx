
import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useWorkflow } from '../context/WorkflowContext';
import { OrchestrationState, TaskStatus, ExecutionTrace, AgentMetadata, AgentType } from '../types';

interface OrchestrationGraphProps {
  currentGoal: string;
  agents: AgentMetadata[];
  onNodeClick?: (trace: ExecutionTrace) => void;
}

const OrchestrationGraph: React.FC<OrchestrationGraphProps> = ({ currentGoal, agents, onNodeClick }) => {
  const { state } = useWorkflow();
  const { currentPhase, traces, isReplayMode, replayIndex } = state;

  const instanceId = useMemo(() => Math.random().toString(36).substring(2, 9), []);
  const isHalted = currentPhase === OrchestrationState.FAILED;

  const activeTraces = useMemo(() => {
    if (isReplayMode) return traces.slice(0, replayIndex + 1);
    return traces;
  }, [traces, isReplayMode, replayIndex]);

  const graphState = useMemo(() => {
    const currentTraces = activeTraces;
    
    const planners = agents.filter(a => a.type === AgentType.PLANNER);
    const executors = agents.filter(a => a.type === AgentType.EXECUTOR);
    const validators = agents.filter(a => a.type === AgentType.VALIDATOR);
    const securityAgents = agents.filter(a => a.id === 'security-audit');

    const getAgentStatus = (agentId: string, taskType: string) => {
      const agentTraces = currentTraces.filter(t => t.agentId === agentId && t.taskType === taskType);
      const latestTrace = [...agentTraces].reverse()[0];
      
      if (!latestTrace) return 'IDLE';
      if (latestTrace.status === TaskStatus.RUNNING) {
        return (latestTrace.retryCount && latestTrace.retryCount > 0) ? 'RETRYING' : 'ACTIVE';
      }
      if (latestTrace.status === TaskStatus.SECURITY_BLOCKED) return 'SECURITY_BLOCKED';
      if (latestTrace.status === TaskStatus.COMPLETED) {
        if (taskType === 'VALIDATION' || taskType === 'SECURITY') {
          const isRejected = String(latestTrace.output).includes('FAILED') || String(latestTrace.output).includes('REJECTED') || String(latestTrace.output).includes('BLOCKED');
          return isRejected ? 'SECURITY_BLOCKED' : 'COMPLETED';
        }
        return 'COMPLETED';
      }
      if (latestTrace.status === TaskStatus.FAILED) return 'FAILED';
      return 'IDLE';
    };

    const plannerNodes = planners.map((p, i) => ({
      id: p.id,
      name: p.name,
      status: getAgentStatus(p.id, 'PLANNING'),
      trace: currentTraces.find(t => t.agentId === p.id && t.taskType === 'PLANNING')
    }));

    const securityNodes = securityAgents.map((s, i) => ({
      id: s.id,
      name: s.name,
      status: getAgentStatus(s.id, 'SECURITY'),
      trace: currentTraces.find(t => t.agentId === s.id && t.taskType === 'SECURITY')
    }));

    const executorNodes = executors.map((e, i) => ({
      id: e.id,
      name: e.name,
      status: getAgentStatus(e.id, 'EXECUTION'),
      trace: currentTraces.find(t => t.agentId === e.id && t.taskType === 'EXECUTION')
    }));

    const validatorNodes = validators.map((v, i) => ({
      id: v.id,
      name: v.name,
      status: getAgentStatus(v.id, 'VALIDATION'),
      trace: currentTraces.find(t => t.agentId === v.id && t.taskType === 'VALIDATION')
    }));

    return {
      planners: plannerNodes,
      security: securityNodes,
      executors: executorNodes,
      validators: validatorNodes
    };
  }, [activeTraces, currentPhase, agents]);

  const getStatusColor = (status: string) => {
    if (isHalted) return '#f43f5e';
    switch (status) {
      case 'ACTIVE': return '#6366f1';
      case 'RETRYING': return '#f59e0b';
      case 'COMPLETED': return '#10b981';
      case 'FAILED': return '#f43f5e';
      case 'SECURITY_BLOCKED': return '#ef4444';
      default: return 'rgba(99, 102, 241, 0.3)';
    }
  };

  const nodeFill = isHalted ? "rgba(30, 0, 0, 0.95)" : "rgba(0, 0, 0, 0.7)";

  return (
    <div className={`w-full h-full bg-[#050506] rounded-[38px] overflow-hidden relative border border-white/5 shadow-[inset_0_0_120px_rgba(0,0,0,1)] transition-all duration-1000 ${isHalted ? 'bg-rose-950/10' : ''}`}>
      <style>{`
        @keyframes conduitDash {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: -32; }
        }
        @keyframes shimmer-sweep {
          0% { transform: translateX(-150%) skewX(-20deg); opacity: 0; }
          20% { opacity: 0.1; }
          50% { opacity: 0.25; }
          80% { opacity: 0.1; }
          100% { transform: translateX(150%) skewX(-20deg); opacity: 0; }
        }
        @keyframes innerPulse {
          0%, 100% { opacity: 0; transform: scale(0.5); }
          50% { opacity: 0.25; transform: scale(1.5); }
        }
        @keyframes borderPulse {
          0%, 100% { stroke-opacity: 0.3; }
          50% { stroke-opacity: 1; }
        }
      `}</style>
      
      <div className="absolute inset-0 pointer-events-none opacity-[0.03]">
        <div className="w-full h-full" style={{ backgroundImage: 'radial-gradient(#6366f1 1.2px, transparent 1.2px)', backgroundSize: '40px 40px' }}></div>
      </div>

      {agents.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
            <p className="text-[10px] font-mono text-white/20 uppercase tracking-[0.4em]">Initializing Stratum...</p>
          </div>
        </div>
      )}

      <svg viewBox="0 0 800 550" preserveAspectRatio="xMidYMid meet" className="w-full h-full p-6 select-none transition-all duration-1000">
        <defs>
          <linearGradient id={`shimmerGrad-${instanceId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="50%" stopColor="white" stopOpacity="0.35" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`glassShine-${instanceId}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="white" stopOpacity="0.08" />
            <stop offset="50%" stopColor="white" stopOpacity="0" />
            <stop offset="100%" stopColor="white" stopOpacity="0.03" />
          </linearGradient>

          <clipPath id={`nexusClip-${instanceId}`}><circle r="50" /></clipPath>
          <clipPath id={`execClip-${instanceId}`}><rect x="-75" y="-48" width="150" height="96" rx="30" /></clipPath>
          <clipPath id={`arbClip-${instanceId}`}><path d="M-65,0 L0,-52 L65,0 L0,52 Z" /></clipPath>
        </defs>

        {/* Neural Conduits */}
        <AnimatePresence>
          {graphState.security.map((node, i) => {
            const px = 400;
            const py = 75;
            const sx = 400 + (i - (graphState.security.length - 1) / 2) * 150;
            const sy = 170;
            const status = node.status;
            const color = getStatusColor(status);
            const active = status === 'ACTIVE' || status === 'COMPLETED' || status === 'SECURITY_BLOCKED';
            
            return (
              <motion.path 
                key={`conduit-p-s-${node.id}-${i}`}
                initial={{ pathLength: 0, opacity: 0, strokeWidth: 1, stroke: 'rgba(255,255,255,0.05)' }}
                animate={{ 
                  pathLength: 1, 
                  opacity: active ? 0.6 : 0.05,
                  stroke: color,
                  strokeWidth: active ? 2 : 1
                }}
                transition={{ duration: 1, ease: "easeInOut" }}
                d={`M ${px} ${py + 50} L ${sx} ${sy - 50}`} 
                fill="none" 
              />
            );
          })}

          {graphState.executors.map((node, i) => {
            const sx = 400;
            const sy = 170;
            const ex = 400 + (i - (graphState.executors.length - 1) / 2) * (800 / (graphState.executors.length + 1));
            const ey = 265;
            const status = node.status;
            const color = getStatusColor(status);
            const active = status === 'ACTIVE' || status === 'RETRYING' || status === 'COMPLETED';
            
            return (
              <motion.path 
                key={`conduit-s-e-${node.id}-${i}`}
                initial={{ pathLength: 0, opacity: 0, strokeWidth: 1, stroke: 'rgba(255,255,255,0.05)' }}
                animate={{ 
                  pathLength: 1, 
                  opacity: active ? 0.6 : 0.05,
                  stroke: color,
                  strokeWidth: active ? 2 : 1
                }}
                transition={{ duration: 1, ease: "easeInOut" }}
                d={`M ${sx} ${sy + 50} C ${sx} ${sy + 80}, ${ex} ${ey - 80}, ${ex} ${ey - 50}`} 
                fill="none" 
              />
            );
          })}

          {graphState.validators.map((node, i) => {
            const ex = 400 + (i - (graphState.executors.length - 1) / 2) * (800 / (graphState.executors.length + 1));
            const ey = 265;
            const ax = 400 + (i - (graphState.validators.length - 1) / 2) * (800 / (graphState.validators.length + 1));
            const ay = 455;
            const status = node.status;
            const color = getStatusColor(status);
            const active = status === 'ACTIVE' || status === 'COMPLETED' || status === 'FAILED';

            return (
              <motion.path 
                key={`conduit-e-v-${node.id}-${i}`}
                initial={{ pathLength: 0, opacity: 0, strokeWidth: 1, stroke: 'rgba(255,255,255,0.05)' }}
                animate={{ 
                  pathLength: 1, 
                  opacity: active ? 0.6 : 0.05,
                  stroke: color,
                  strokeWidth: active ? 2 : 1
                }}
                transition={{ duration: 1, ease: "easeInOut", delay: 0.2 }}
                d={`M ${ex} ${ey + 50} L ${ax} ${ay - 50}`} 
                fill="none" 
              />
            );
          })}
        </AnimatePresence>

        {/* Architect Nexus (Planners) */}
        <AnimatePresence>
          {graphState.planners.map((node, i) => {
            const x = 400 + (i - (graphState.planners.length - 1) / 2) * 150;
            const y = 75;
            const color = getStatusColor(node.status);
            return (
              <motion.g 
                key={`planner-${node.id}-${i}`} 
                layout
                initial={{ scale: 0, opacity: 0, x, y }}
                animate={{ scale: 1, opacity: 1, x, y }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="group cursor-default"
              >
                <motion.circle 
                  r="50" 
                  fill={nodeFill} 
                  initial={{ stroke: 'rgba(255,255,255,0.12)' }}
                  animate={{ 
                    stroke: color,
                    strokeWidth: node.status === 'ACTIVE' ? 3 : 1.5
                  }}
                  className="transition-all duration-500" 
                />
                <circle r="50" fill={`url(#glassShine-${instanceId})`} pointerEvents="none" />
                <g clipPath={`url(#nexusClip-${instanceId})`}>
                  <rect x="-100" y="-50" width="200" height="100" fill={`url(#shimmerGrad-${instanceId})`} style={{ animation: (!isHalted && (node.status === 'ACTIVE' || node.status === 'IDLE')) ? "shimmer-sweep 3s infinite linear" : "none" }} />
                  <circle r="60" fill={color} opacity="0" className="group-hover:opacity-[0.25] transition-opacity duration-300" style={{ animation: "innerPulse 2.5s infinite ease-in-out" }} />
                </g>
                <text textAnchor="middle" dy=".35em" className="text-[9px] font-black fill-white uppercase tracking-[0.2em] pointer-events-none">
                  {node.name}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* Security Nodes */}
        <AnimatePresence>
          {graphState.security.map((node, i) => {
            const x = 400 + (i - (graphState.security.length - 1) / 2) * 150;
            const y = 170;
            const color = getStatusColor(node.status);
            return (
              <motion.g 
                key={`security-${node.id}-${i}`} 
                layout
                initial={{ scale: 0, opacity: 0, x, y }}
                animate={{ scale: 1, opacity: 1, x, y }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="group cursor-pointer"
                onClick={() => node.trace && onNodeClick?.(node.trace)}
              >
                <motion.circle 
                  r="40" 
                  fill={nodeFill} 
                  initial={{ stroke: 'rgba(255,255,255,0.12)' }}
                  animate={{ 
                    stroke: color,
                    strokeWidth: node.status === 'ACTIVE' ? 3 : 1.5
                  }}
                  className="transition-all duration-500" 
                />
                <circle r="40" fill={`url(#glassShine-${instanceId})`} pointerEvents="none" />
                <text textAnchor="middle" dy=".35em" className="text-[8px] font-black fill-white uppercase tracking-[0.1em] pointer-events-none">
                  {node.name}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* Neural Operators (Executors) */}
        <AnimatePresence>
          {graphState.executors.map((node, i) => {
            const x = 400 + (i - (graphState.executors.length - 1) / 2) * (800 / (graphState.executors.length + 1));
            const y = 265;
            const status = node.status;
            const color = getStatusColor(status);
            const isActive = !isHalted && (status === 'ACTIVE' || status === 'RETRYING');
            return (
              <motion.g 
                key={`exec-node-${node.id}-${i}`} 
                layout
                initial={{ scale: 0, opacity: 0, x, y }}
                animate={{ scale: 1, opacity: 1, x, y }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: i * 0.05 }}
                className={`cursor-pointer group`} 
                onClick={() => node.trace && onNodeClick?.(node.trace)}
              >
                <motion.rect 
                  x="-75" y="-48" width="150" height="96" rx="30" 
                  fill={nodeFill} 
                  initial={{ stroke: 'rgba(255,255,255,0.12)' }}
                  animate={{ 
                    stroke: color,
                    strokeWidth: (status === 'ACTIVE' || status === 'RETRYING') ? 4 : 2
                  }}
                  className="transition-all duration-500 group-hover:stroke-white/40" 
                />
                <rect x="-75" y="-48" width="150" height="96" rx="30" fill={`url(#glassShine-${instanceId})`} pointerEvents="none" />
                <g clipPath={`url(#execClip-${instanceId})`}>
                  <rect x="-150" y="-48" width="300" height="96" fill={`url(#shimmerGrad-${instanceId})`} style={{ animation: (!isHalted && (status === 'ACTIVE' || status === 'RETRYING' || status === 'IDLE')) ? "shimmer-sweep 4s infinite linear" : "none" }} />
                  <rect x="-150" y="-96" width="300" height="192" fill={color} opacity="0" className="group-hover:opacity-[0.25] transition-opacity duration-300" style={{ animation: "innerPulse 1.8s infinite ease-in-out" }} />
                  {(isActive || status === 'IDLE') && (
                     <rect x="-70" y="-43" width="140" height="86" rx="26" fill="none" stroke={color} strokeWidth="1" strokeDasharray="4 4" style={{ animation: "borderPulse 2s infinite" }} />
                  )}
                </g>
                <text textAnchor="middle" dy="-10" className="text-[8px] font-black fill-white/40 uppercase tracking-[0.2em] pointer-events-none">
                  {isHalted ? 'HALTED' : status === 'RETRYING' ? 'RECOVERY' : 'EXECUTOR'}
                </text>
                <text textAnchor="middle" dy="12" className="text-[11px] font-bold fill-white tracking-tight pointer-events-none">{node.name}</text>
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* Logic Arbiters (Validators) */}
        <AnimatePresence>
          {graphState.validators.map((node, i) => {
            const x = 400 + (i - (graphState.validators.length - 1) / 2) * (800 / (graphState.validators.length + 1));
            const y = 455;
            const status = node.status;
            const color = getStatusColor(status);
            const isActive = !isHalted && status === 'ACTIVE';
            return (
              <motion.g 
                key={`arb-node-${node.id}-${i}`} 
                layout
                initial={{ scale: 0, opacity: 0, x, y }}
                animate={{ scale: 1, opacity: 1, x, y }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: i * 0.1 }}
                className={`cursor-pointer group`} 
                onClick={() => node.trace && onNodeClick?.(node.trace)}
              >
                <motion.path 
                  d="M-65,0 L0,-52 L65,0 L0,52 Z" 
                  fill={nodeFill} 
                  initial={{ stroke: 'rgba(255,255,255,0.12)' }}
                  animate={{ 
                    stroke: color,
                    strokeWidth: status === 'ACTIVE' ? 4 : 2
                  }}
                  className="transition-all duration-500 group-hover:stroke-white/40" 
                />
                <path d="M-65,0 L0,-52 L65,0 L0,52 Z" fill={`url(#glassShine-${instanceId})`} pointerEvents="none" />
                <g clipPath={`url(#arbClip-${instanceId})`}>
                  <rect x="-100" y="-52" width="200" height="104" fill={`url(#shimmerGrad-${instanceId})`} style={{ animation: (!isHalted && (status === 'ACTIVE' || status === 'IDLE')) ? "shimmer-sweep 5s infinite linear" : "none" }} />
                  <path d="M-85,0 L0,-72 L85,0 L0,72 Z" fill={color} opacity="0" className="group-hover:opacity-[0.25] transition-opacity duration-300" style={{ animation: "innerPulse 3s infinite ease-in-out" }} />
                  {(isActive || status === 'IDLE') && (
                     <path d="M-55,0 L0,-42 L55,0 L0,42 Z" fill="none" stroke={color} strokeWidth="1" strokeDasharray="3 3" style={{ animation: "borderPulse 2.5s infinite" }} />
                  )}
                </g>
                <text textAnchor="middle" dy=".35em" className="text-[8px] font-black fill-white/30 uppercase tracking-[0.1em] pointer-events-none">
                  {node.name}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>
    </div>
  );
};

export default OrchestrationGraph;
