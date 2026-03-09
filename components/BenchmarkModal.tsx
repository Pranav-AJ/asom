
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Benchmark {
  id: string;
  category: string;
  language: string;
  goal: string;
  complexity: number;
}

interface BenchmarkMetrics {
  successRate: number;
  avgLatency: number;
  totalTokens: number;
  taskCount: number;
}

interface BenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BenchmarkModal: React.FC<BenchmarkModalProps> = ({ isOpen, onClose }) => {
  const [benchmarks, setBenchmarks] = useState<Benchmark[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (isOpen) {
      fetch('/benchmark/tasks')
        .then(res => res.json())
        .then(data => setBenchmarks(data))
        .catch(err => console.error("Failed to load benchmarks", err));
    }
  }, [isOpen]);

  const runBenchmarks = async () => {
    if (selectedIds.length === 0) return;
    setIsRunning(true);
    setResults(null);
    setProgress(0);

    try {
      const response = await fetch('/benchmark/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ benchmarkIds: selectedIds })
      });

      if (response.ok) {
        const data = await response.json();
        setResults(data);
      } else {
        const errorData = await response.json();
        alert(`Benchmark run failed: ${errorData.error || response.statusText}`);
      }
    } catch (err: any) {
      console.error("Benchmark run failed", err);
      if (err.name === 'AbortError' || err.message.includes('Failed to fetch')) {
        alert("Benchmark run failed: Connection timed out or server unreachable. Try selecting fewer tasks (e.g., 1-5) to avoid timeouts.");
      } else {
        alert(`Benchmark run failed: ${err.message}`);
      }
    } finally {
      setIsRunning(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const selectRandom = (count: number) => {
    const shuffled = [...benchmarks].sort(() => 0.5 - Math.random());
    setSelectedIds(shuffled.slice(0, count).map(b => b.id));
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[150] flex items-center justify-center p-10 bg-black/60 backdrop-blur-md"
        >
          <motion.div 
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="w-full max-w-5xl h-[80vh] glass rounded-[40px] border border-white/10 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="p-10 border-b border-white/5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Autonomous Benchmark Suite</h2>
                <p className="text-[10px] font-mono text-white/40 uppercase tracking-[0.3em] mt-1">500 Structured Engineering Tasks</p>
              </div>
              <button onClick={onClose} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-all">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="flex-1 flex overflow-hidden">
              <div className="w-1/3 border-r border-white/5 p-8 flex flex-col gap-6 overflow-y-auto minimal-scroll">
                <div className="space-y-4">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/60">Selection Controls</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => selectRandom(10)} className="px-4 py-2 bg-white/5 rounded-xl text-[10px] font-bold text-white hover:bg-white/10 transition-all">Random 10</button>
                    <button onClick={() => selectRandom(50)} className="px-4 py-2 bg-white/5 rounded-xl text-[10px] font-bold text-white hover:bg-white/10 transition-all">Random 50</button>
                    <button onClick={() => setSelectedIds(benchmarks.map(b => b.id))} className="px-4 py-2 bg-white/5 rounded-xl text-[10px] font-bold text-white hover:bg-white/10 transition-all">Select All</button>
                    <button onClick={() => setSelectedIds([])} className="px-4 py-2 bg-white/5 rounded-xl text-[10px] font-bold text-white hover:bg-white/10 transition-all">Clear</button>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/60">Execution</h3>
                  <button 
                    onClick={runBenchmarks}
                    disabled={isRunning || selectedIds.length === 0}
                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl text-xs font-bold uppercase tracking-widest text-white transition-all shadow-lg shadow-indigo-500/20"
                  >
                    {isRunning ? 'Orchestrating...' : `Run ${selectedIds.length} Tasks`}
                  </button>
                </div>

                {results && (
                  <div className="mt-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">Performance Metrics</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                        <p className="text-[8px] font-mono text-white/30 uppercase">Success Rate</p>
                        <p className="text-xl font-bold text-emerald-400">{(results.successRate * 100).toFixed(1)}%</p>
                      </div>
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                        <p className="text-[8px] font-mono text-white/30 uppercase">Avg Retries</p>
                        <p className="text-xl font-bold text-white">{results.avgRetries.toFixed(2)}</p>
                      </div>
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                        <p className="text-[8px] font-mono text-white/30 uppercase">Fault Rate</p>
                        <p className="text-xl font-bold text-rose-400">{(results.faultRate * 100).toFixed(1)}%</p>
                      </div>
                      <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                        <p className="text-[8px] font-mono text-white/30 uppercase">Token Efficiency</p>
                        <p className="text-xl font-bold text-indigo-300">{(results.tokenEfficiency / 1000).toFixed(1)}k</p>
                      </div>
                    </div>
                    <div className="p-5 bg-white/5 rounded-2xl border border-white/5 space-y-3">
                      <p className="text-[8px] font-mono text-white/30 uppercase tracking-widest">Phase Latency (Avg)</p>
                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-white/40">Planning</span>
                          <span className="text-white font-mono">{(results.avgLatencyPerPhase.planning / 1000).toFixed(2)}s</span>
                        </div>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-white/40">Execution</span>
                          <span className="text-white font-mono">{(results.avgLatencyPerPhase.execution / 1000).toFixed(2)}s</span>
                        </div>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-white/40">Validation</span>
                          <span className="text-white font-mono">{(results.avgLatencyPerPhase.validation / 1000).toFixed(2)}s</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 p-8 overflow-y-auto minimal-scroll bg-black/20">
                <div className="grid grid-cols-1 gap-4">
                  {benchmarks.map(b => (
                    <div 
                      key={b.id} 
                      onClick={() => toggleSelect(b.id)}
                      className={`p-6 rounded-3xl border transition-all cursor-pointer ${selectedIds.includes(b.id) ? 'bg-indigo-500/10 border-indigo-500/40' : 'bg-white/[0.02] border-white/5 hover:border-white/10'}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[9px] font-mono text-white/40 uppercase tracking-widest">{b.category} • {b.language}</span>
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedIds.includes(b.id) ? 'bg-indigo-500 border-indigo-500' : 'border-white/10'}`}>
                          {selectedIds.includes(b.id) && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4"><path d="M20 6L9 17l-5-5"/></svg>}
                        </div>
                      </div>
                      <p className="text-sm text-white/80 font-light leading-relaxed">{b.goal}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default BenchmarkModal;
