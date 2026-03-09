
import React, { useState, useEffect, useMemo } from 'react';
import { 
  AgentMetadata, 
  WorkflowResult, 
  ExecutionTrace, 
  AgentType,
  TaskStatus,
  AdaptiveLayerMetrics,
  OrchestrationState
} from '../types';
import { WorkflowProvider, useWorkflow } from '../context/WorkflowContext';
import ChatBot from './ChatBot';
import OrchestrationGraph from './OrchestrationGraph';
import TimelinePanel from './TimelinePanel';
import IntrospectionModal from './IntrospectionModal';
import Sparkline from './Sparkline';
import AdaptiveStatus from './AdaptiveStatus';
import AddAgentModal from './AddAgentModal';
import ReplayController from './ReplayController';
import WorkflowArchiveModal from './WorkflowArchiveModal';
import BenchmarkModal from './BenchmarkModal';
import GraphModal from './GraphModal';
import StateStrip from './StateStrip';
import FailureAnalytics from './FailureAnalytics';
import ReviewModal from './ReviewModal';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const HISTORY_STORAGE_KEY = 'asom_workflow_history_v1';

const DashboardContent: React.FC = () => {
  const { state, dispatch } = useWorkflow();
  const [agents, setAgents] = useState<AgentMetadata[]>([]);
  const [history, setHistory] = useState<WorkflowResult[]>([]);
  const [goal, setGoal] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isShuttingDown, setIsShuttingDown] = useState(false);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<WorkflowResult | null>(null);
  const [inspectedTrace, setInspectedTrace] = useState<ExecutionTrace | null>(null);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isManagementOpen, setIsManagementOpen] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [isAddAgentOpen, setIsAddAgentOpen] = useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [isBenchmarkOpen, setIsBenchmarkOpen] = useState(false);
  const [isGraphModalOpen, setIsGraphModalOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  
  const [replayTimer, setReplayTimer] = useState<NodeJS.Timeout | null>(null);
  
  const isHalted = state.currentPhase === OrchestrationState.FAILED;

  useEffect(() => {
    if (isHalted) {
      setIsShuttingDown(true);
    }
  }, [isHalted]);

  useEffect(() => {
    // Initialize WebSocket connection
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}`);
    
    ws.onopen = () => {
      console.log("ASOM Engine [Network]: Telemetry link established.");
      setBackendError(null);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'CONNECTED') {
        setSocketId(data.socketId);
      } else if (data.type === 'STEP') {
        dispatch({ type: 'ADD_TRACE', trace: data.trace });
      } else if (data.type === 'EVENT') {
        dispatch({ type: 'ADD_EVENT', event: data.event });
        if (data.event.type === 'STATE_CHANGE' && data.event.newState) {
          dispatch({ type: 'SET_PHASE', phase: data.event.newState });
        }
      }
    };

    ws.onerror = () => {
      setBackendError("Backend connection failed. Orchestration engine offline.");
    };

    ws.onclose = () => {
      setBackendError("Backend connection lost. Please refresh.");
    };

    setSocket(ws);
    return () => ws.close();
  }, [dispatch]);

  const [adaptiveMetrics, setAdaptiveMetrics] = useState<AdaptiveLayerMetrics>({
    plannerLoad: 0,
    executorScaling: 0,
    validatorRecheckFreq: 0,
    activeTaskCount: 0,
    parallelExecutionCount: 0,
    isScalingUp: false,
    estimatedScalingCost: 0,
    budgetUtilization: 0,
    recentDecisions: []
  });

  useEffect(() => {
    const savedHistory = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (savedHistory) {
      try {
        const parsed: WorkflowResult[] = JSON.parse(savedHistory);
        const migrated = parsed.map((h, i) => {
          if (h.workflowId === 'error') {
            return { ...h, workflowId: `legacy-error-${Date.now()}-${i}` };
          }
          return h;
        });
        setHistory(migrated);
      } catch (e) {
        console.error("Failed to parse stratum history", e);
      }
    }
  }, []);

  const activeAgentIds = useMemo(() => 
    new Set(state.traces.filter(t => t.status === TaskStatus.RUNNING).map(t => t.agentId)),
    [state.traces]
  );

  useEffect(() => {
    const syncTelemetry = async () => {
      try {
        const [agentsRes, metricsRes] = await Promise.all([
          fetch('/api/system/agents'),
          fetch('/api/system/metrics')
        ]);

        if (agentsRes.ok) {
          const remoteAgents = await agentsRes.json();
          setAgents(remoteAgents);
        }
        if (metricsRes.ok) {
          const remoteMetrics = await metricsRes.json();
          setAdaptiveMetrics(remoteMetrics);
        }
      } catch (e) {
        console.warn("ASOM Engine [Network]: Telemetry sync failed.");
      }
    };

    syncTelemetry(); // Initial fetch
    const interval = setInterval(syncTelemetry, 1000); // Higher frequency sync
    
    return () => clearInterval(interval);
  }, []);

  const hardReset = () => {
    dispatch({ type: 'RESET', phase: OrchestrationState.IDLE });
    setGoal('');
    setCurrentResult(null);
    setSelectedWorkflowId(null);
    setIsRunning(false);
    setIsShuttingDown(false);
    setIsManagementOpen(false);
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    setSelectedWorkflowId(null);
    setCurrentResult(null);
  };

  const runWorkflow = async () => {
    if (!goal.trim() || isShuttingDown || backendError) return;
    dispatch({ type: 'RESET', phase: OrchestrationState.PLANNING });
    setIsRunning(true);
    setCurrentResult(null);
    setSelectedWorkflowId(null);
    setIsManagementOpen(false);
    setIsTimelineOpen(true);
    
    try {
      const response = await fetch("/workflow/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, socketId })
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (e) {
          throw new Error(`Orchestration fault: HTTP ${response.status}`);
        }
        throw new Error(errorData.error || "Backend execution failed");
      }

      const result = await response.json();
      
      setCurrentResult(result);
      setSelectedWorkflowId(result.workflowId);
      dispatch({ type: 'SET_PHASE', phase: result.success ? OrchestrationState.COMPLETED : OrchestrationState.FAILED });

      setHistory(prev => {
        const newHistory = [result, ...prev].slice(0, 50);
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(newHistory));
        return newHistory;
      });
    } catch (err: any) {
      console.error("Workflow Execution Fault:", err);
      const errorMsg = err?.message || "Internal Stratum Fault";
      
      // Determine if it's a transient error or a permanent one
      const isTransient = errorMsg.includes('429') || errorMsg.includes('503') || errorMsg.includes('overloaded');
      const displayMsg = isTransient 
        ? `Transient Node Fault: ${errorMsg}. The system attempted recovery but failed.`
        : `Critical Orchestration Fault: ${errorMsg}`;

      dispatch({ type: 'SET_ERROR', error: displayMsg });
      setBackendError(displayMsg);
    } finally {
      setIsRunning(false);
    }
  };

  const selectHistoryItem = (h: WorkflowResult) => {
    if (isRunning || isShuttingDown) return; 
    dispatch({ 
      type: 'RESTORE_WORKFLOW', 
      traces: h.steps || [], 
      timeline: h.timeline || [], 
      phase: h.success ? OrchestrationState.COMPLETED : OrchestrationState.FAILED 
    });
    setCurrentResult(h);
    setGoal(h.goal);
    setSelectedWorkflowId(h.workflowId);
    setIsManagementOpen(false);
    setIsTimelineOpen(true);
  };

  const startReplay = (e: React.MouseEvent, h: WorkflowResult) => {
    e.stopPropagation();
    selectHistoryItem(h);
    dispatch({ type: 'SET_REPLAY', isReplay: true, index: 0 });
  };

  const handleReplayStep = (index: number) => {
    dispatch({ type: 'SET_REPLAY', isReplay: true, index });
  };

  const toggleReplayPlay = () => {
    if (state.isReplayPlaying) {
      if (replayTimer) clearInterval(replayTimer);
      setReplayTimer(null);
      dispatch({ type: 'SET_REPLAY_PLAYING', isPlaying: false });
    } else {
      dispatch({ type: 'SET_REPLAY_PLAYING', isPlaying: true });
      const timer = setInterval(() => {
        dispatch({ type: 'SET_REPLAY_PLAYING', isPlaying: true }); // Keep playing
      }, 1000);
      setReplayTimer(timer);
    }
  };

  useEffect(() => {
    if (state.isReplayPlaying && state.isReplayMode) {
      const timer = setTimeout(() => {
        if (state.replayIndex < state.traces.length - 1) {
          dispatch({ type: 'SET_REPLAY', isReplay: true, index: state.replayIndex + 1 });
        } else {
          dispatch({ type: 'SET_REPLAY_PLAYING', isPlaying: false });
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [state.isReplayPlaying, state.replayIndex, state.traces.length, state.isReplayMode]);

  const closeReplay = () => {
    if (replayTimer) clearInterval(replayTimer);
    setReplayTimer(null);
    dispatch({ type: 'SET_REPLAY', isReplay: false, index: 0 });
    dispatch({ type: 'SET_REPLAY_PLAYING', isPlaying: false });
  };

  const downloadAsZip = async () => {
    if (!currentResult) return;
    
    const zip = new JSZip();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const folderName = `asom-result-${timestamp}`;
    const folder = zip.folder(folderName);
    
    if (folder) {
      folder.file('output.md', currentResult.finalOutput);
      folder.file('metadata.json', JSON.stringify({
        goal: currentResult.goal,
        workflowId: currentResult.workflowId,
        timestamp: new Date().toISOString(),
        economics: currentResult.economics
      }, null, 2));
      
      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `${folderName}.zip`);
    }
  };

  return (
    <>
      <div className={`h-screen w-screen flex flex-col bg-transparent text-[#f5f5f7] relative overflow-hidden pb-12 transition-all duration-1000 ${(isShuttingDown && !state.isReplayMode) ? 'grayscale-[0.1] opacity-95' : ''}`}>
        <ChatBot isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
        <IntrospectionModal trace={inspectedTrace} onClose={() => setInspectedTrace(null)} />
        <BenchmarkModal 
        isOpen={isBenchmarkOpen} 
        onClose={() => setIsBenchmarkOpen(false)} 
      />

      <WorkflowArchiveModal 
          isOpen={isArchiveOpen} 
          onClose={() => setIsArchiveOpen(false)} 
          history={history}
          selectedWorkflowId={selectedWorkflowId}
          onSelect={selectHistoryItem}
          onReplay={startReplay}
          onClear={clearHistory}
        />
        <GraphModal
          isOpen={isGraphModalOpen}
          onClose={() => setIsGraphModalOpen(false)}
          goal={goal}
          agents={agents}
          onNodeClick={(trace) => setInspectedTrace(trace)}
        />
        <AddAgentModal isOpen={isAddAgentOpen} onClose={() => setIsAddAgentOpen(false)} onAgentAdded={async () => {
          try {
            const response = await fetch('/api/system/agents');
            if (response.ok) {
              const remoteAgents = await response.json();
              setAgents(remoteAgents);
            }
          } catch (e) {
            console.error("Failed to sync agents after addition", e);
          }
        }} />
        <ReviewModal 
          isOpen={isReviewOpen} 
          onClose={() => setIsReviewOpen(false)} 
          result={currentResult} 
        />
        
        {state.isReplayMode && (
          <ReplayController 
            steps={state.traces}
            currentStepIndex={state.replayIndex}
            onStepChange={handleReplayStep}
            isPlaying={state.isReplayPlaying}
            onTogglePlay={toggleReplayPlay}
            onClose={closeReplay}
          />
        )}

        {backendError && (
          <div className="fixed top-0 inset-x-0 z-[100] bg-rose-600 text-white py-2 px-10 text-[10px] font-bold uppercase tracking-[0.3em] flex items-center justify-between animate-in slide-in-from-top duration-500">
            <div className="flex items-center gap-3">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
              {backendError}
            </div>
            <button onClick={() => window.location.reload()} className="underline hover:text-white/80 transition-colors">Reconnect</button>
          </div>
        )}

        <header className="px-10 py-7 flex items-center justify-between border-b border-white/5 glass z-50">
          <div className="flex items-center gap-4 group cursor-default">
            <div className="relative">
              <div className={`absolute inset-0 bg-indigo-500 blur-xl transition-opacity duration-1000 ${isRunning ? 'opacity-40 animate-pulse' : 'opacity-10'}`}></div>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" className="relative">
                <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill="url(#grad_header)" />
                <defs><linearGradient id="grad_header" x1="2" y1="2" x2="22" y2="22"><stop stopColor="#6366f1" /><stop offset="1" stopColor="#ec4899" /></linearGradient></defs>
              </svg>
            </div>
            <div className="flex flex-col">
              <h1 className="text-xl font-bold tracking-[-0.02em] text-white">Autonomous <span className="text-[#a1a1a6] font-medium">Engineering Orchestrator</span></h1>
              <span className={`text-[9px] font-mono uppercase tracking-[0.4em] font-bold transition-colors duration-700 ${isRunning ? 'text-indigo-400' : 'text-white/20'}`}>
                {isRunning ? 'Production Orchestration Active' : 'Engineering Core Idle'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setIsBenchmarkOpen(true)}
              className="group flex items-center gap-3 bg-white/5 hover:bg-white/10 text-[#f5f5f7] px-6 py-2.5 rounded-full border border-white/10 transition-all text-[11px] font-bold uppercase tracking-widest shadow-lg shadow-black/20"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
              Benchmarks
            </button>
            <StateStrip currentState={state.currentPhase} />
            <button onClick={() => setIsChatOpen(true)} className="group flex items-center gap-3 bg-white/5 hover:bg-indigo-600/20 text-[#f5f5f7] px-6 py-2.5 rounded-full border border-white/10 transition-all text-[11px] font-bold uppercase tracking-widest shadow-lg shadow-black/20">
              Assistant
            </button>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden p-8 gap-8 relative">
          <aside className="w-80 flex flex-col gap-8 shrink-0">
            <section 
              onClick={() => setIsArchiveOpen(true)}
              className="glass rounded-[32px] p-7 flex flex-col gap-5 h-[40%] overflow-hidden border-white/5 relative cursor-pointer group hover:bg-white/[0.03] transition-all"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a1a1a6]">Workflow Archive</h3>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-[#a1a1a6] group-hover:text-white transition-colors"><path d="M15 3h6v6M10 14L21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
              </div>
              <div className="flex-1 overflow-y-auto space-y-3 minimal-scroll pr-1 pb-4 pointer-events-none opacity-60">
                {history.slice(0, 3).map((h, idx) => (
                  <div key={`sidebar-hist-${h.workflowId}-${idx}`} className={`p-4 rounded-2xl border ${selectedWorkflowId === h.workflowId ? 'bg-indigo-500/10 border-indigo-500/40' : 'bg-white/[0.03] border-white/5'}`}>
                    <p className="text-[10px] font-medium truncate text-white/70">{h.goal}</p>
                  </div>
                ))}
                {history.length > 3 && (
                  <p className="text-[9px] text-center text-[#a1a1a6] font-mono uppercase tracking-widest pt-2">+{history.length - 3} more records</p>
                )}
                {history.length === 0 && (
                  <p className="text-[9px] text-center text-[#a1a1a6] font-mono uppercase tracking-widest pt-10 opacity-40 italic">Archive Empty</p>
                )}
              </div>
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/40 to-transparent pointer-events-none"></div>
            </section>
            <section className="glass rounded-[32px] p-7 flex flex-col gap-8 flex-1 border-white/5">
               <AdaptiveStatus metrics={adaptiveMetrics} />
            </section>
          </aside>

          <main className="flex-1 flex flex-col gap-8 overflow-hidden">
            <section className="glass rounded-[40px] p-5 flex flex-col gap-3 border-white/5 shrink-0 shadow-2xl">
              <textarea value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Define engineering objective..." className="w-full bg-transparent border-none outline-none text-xl font-light text-white h-20 py-2 px-6 resize-none" />
              <div className="flex items-center justify-between px-4 pb-3">
                <button onClick={() => setIsManagementOpen(!isManagementOpen)} className="text-xs font-bold uppercase tracking-widest text-[#a1a1a6] hover:text-white">System Nodes</button>
                <button onClick={runWorkflow} disabled={isRunning || isShuttingDown} className="px-10 py-3.5 rounded-full font-bold text-[13px] tracking-widest uppercase bg-white text-black hover:scale-[1.03]">
                  {isRunning ? 'Orchestrating...' : 'Orchestrate System'}
                </button>
              </div>
            </section>

            <div className="flex-1 overflow-y-auto space-y-8 minimal-scroll pr-1 pb-12">
              <div 
                onClick={() => setIsGraphModalOpen(true)}
                className="h-[520px] shrink-0 glass rounded-[40px] border-white/5 relative overflow-hidden cursor-zoom-in group"
              >
                 <div className="absolute top-6 right-6 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                   <div className="bg-white/10 backdrop-blur-md border border-white/10 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest text-white flex items-center gap-2">
                     <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                     Expand View
                   </div>
                 </div>
                 <OrchestrationGraph currentGoal={goal} agents={agents} onNodeClick={(trace) => setInspectedTrace(trace)} />
              </div>
              {isManagementOpen ? (
                <div className="glass rounded-[40px] p-10 border-white/10 animate-slide-up">
                    <div className="flex items-center justify-between mb-10">
                      <h2 className="text-2xl font-bold tracking-tight text-white">Node Inventory</h2>
                      <button onClick={() => setIsAddAgentOpen(true)} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full text-[10px] font-bold uppercase tracking-[0.2em] transition-all">Register New Node</button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {agents.map(agent => (
                        <div key={`mgmt-agent-${agent.id}`} className="p-6 glass-card rounded-3xl flex items-center justify-between border-white/5">
                          <div className="flex items-center gap-5">
                             <div className={`w-3 h-3 rounded-full ${activeAgentIds.has(agent.id) ? 'bg-indigo-500 neo-glow-blue animate-pulse' : 'bg-white/10'}`}></div>
                             <span className="font-bold text-[16px] text-white">@{agent.id}</span>
                          </div>
                          <span className="text-[10px] text-[#a1a1a6] uppercase font-mono">{agent.type}</span>
                        </div>
                      ))}
                    </div>
                </div>
              ) : currentResult && (
                <div className="animate-slide-up space-y-8">
                  <div className="rounded-[40px] glass border border-white/5 p-10 relative group/synthesis">
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#a1a1a6]">Synthesis</h3>
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => dispatch({ type: 'SET_REPLAY', isReplay: true, index: 0 })}
                          className="flex items-center gap-2 px-4 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-full text-[10px] font-bold uppercase tracking-widest text-indigo-400 transition-all"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
                          Replay
                        </button>
                        <button 
                          onClick={downloadAsZip}
                          className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest text-white transition-all"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
                          Download ZIP
                        </button>
                        {!currentResult.success && (
                          <button 
                            onClick={() => setIsReviewOpen(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-full text-[10px] font-bold uppercase tracking-widest text-rose-400 transition-all"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"/></svg>
                            Review Fault
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-2xl font-light leading-relaxed whitespace-pre-wrap text-white">
                      {typeof currentResult.finalOutput === 'object' 
                        ? JSON.stringify(currentResult.finalOutput, null, 2) 
                        : currentResult.finalOutput}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>

          <aside className="w-80 flex flex-col gap-8 shrink-0">
            <section className="glass rounded-[32px] p-7 border-white/5 flex-1 flex flex-col overflow-hidden">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a1a1a6] mb-8">Engineering Telemetry</h3>
              <div className="flex-1 overflow-y-auto space-y-12 minimal-scroll pr-1 pb-10">
                <FailureAnalytics agents={agents} />
                <div className="pt-6 border-t border-white/5">
                  {[AgentType.PLANNER, AgentType.EXECUTOR, AgentType.VALIDATOR].map(type => {
                    const clusterActive = agents.filter(a => a.type === type).some(a => activeAgentIds.has(a.id));
                    return (
                      <div key={type} className="flex flex-col gap-5 mb-10">
                        <div className="flex items-center justify-between border-b border-white/5 pb-2">
                          <span className={`text-[9px] font-bold uppercase tracking-[0.3em] ${clusterActive ? 'text-indigo-400' : 'text-white/20'}`}>
                            {type} CLUSTER
                          </span>
                        </div>
                        <div className="space-y-8">
                          {agents.filter(a => a.type === type).map(agent => (
                            <div key={`sidebar-agent-${agent.id}`} className={`flex flex-col gap-3 transition-opacity ${activeAgentIds.has(agent.id) ? 'opacity-100' : isRunning ? 'opacity-40' : 'opacity-80'}`}>
                              <div className="flex justify-between items-center">
                                <span className={`text-sm font-bold ${activeAgentIds.has(agent.id) ? 'text-white' : 'text-white/40'}`}>@{agent.id}</span>
                                <Sparkline 
                                  data={agent.metrics.latencyHistory} 
                                  color={agent.isDegraded ? '#f43f5e' : activeAgentIds.has(agent.id) ? '#6366f1' : 'rgba(255,255,255,0.2)'} 
                                  isLive={activeAgentIds.has(agent.id)}
                                />
                              </div>
                              <div className="flex items-center justify-between px-1">
                                 <div className="flex items-center gap-3">
                                    <div className="flex flex-col">
                                       <span className="text-[8px] font-mono uppercase text-white/30 tracking-widest">Success</span>
                                       <span className={`text-[10px] font-bold font-mono ${agent.metrics.successRate > 0.9 ? 'text-emerald-400' : 'text-amber-400'}`}>
                                          {(agent.metrics.successRate * 100).toFixed(1)}%
                                       </span>
                                    </div>
                                    <div className="w-[1px] h-4 bg-white/5"></div>
                                    <div className="flex flex-col">
                                       <span className="text-[8px] font-mono uppercase text-white/30 tracking-widest">Payload</span>
                                       <span className="text-[10px] font-bold font-mono text-indigo-300">
                                          {(agent.metrics.totalTokens / 1000).toFixed(1)}k <span className="text-[7px] text-white/20">TK</span>
                                       </span>
                                    </div>
                                 </div>
                                 <span className="text-[8px] font-mono uppercase text-white/20 tracking-tighter">
                                    {agent.metrics.throughput.toFixed(1)} ops/m
                                 </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </aside>
          <TimelinePanel events={state.timeline} isOpen={isTimelineOpen} onToggle={() => setIsTimelineOpen(!isTimelineOpen)} />
        </div>
      </div>

      {isShuttingDown && !state.isReplayMode && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center text-center p-20 bg-black/80 backdrop-blur-3xl animate-in fade-in duration-500">
           <div className="w-24 h-24 rounded-full border-2 border-rose-500 flex items-center justify-center mb-10">
              <div className="w-16 h-16 rounded-full bg-rose-500/20 animate-ping"></div>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" strokeWidth="3" className="absolute"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
           </div>
           <h2 className="text-4xl font-black text-white tracking-tighter mb-4 uppercase italic">Critical System Fault</h2>
           <p className="text-rose-500 font-mono text-sm uppercase tracking-[0.4em] animate-pulse">Neural Stratum Context Corrupted • Manual Intervention Required</p>
           <div className="mt-12 flex flex-col items-center gap-6">
              <div className="flex gap-4">
                <button 
                  onClick={() => setIsReviewOpen(true)}
                  className="px-12 py-4 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-full font-bold text-sm uppercase tracking-[0.3em] transition-all hover:scale-105 active:scale-95"
                >
                  Review Fault
                </button>
                <button 
                  onClick={hardReset}
                  className="px-12 py-4 bg-rose-600 hover:bg-rose-500 text-white rounded-full font-bold text-sm uppercase tracking-[0.3em] transition-all hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(244,63,94,0.4)]"
                >
                  Reset Stratum
                </button>
              </div>
              <p className="text-[10px] text-white/20 font-mono uppercase tracking-widest">System state will be purged upon reset</p>
           </div>
        </div>
      )}
    </>
  );
};

const Dashboard: React.FC = () => (
  <WorkflowProvider>
    <DashboardContent />
  </WorkflowProvider>
);

export default Dashboard;
