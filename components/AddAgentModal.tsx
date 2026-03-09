
import React, { useState } from 'react';
import { AgentType, AgentMetadata } from '../types';

interface AddAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAgentAdded: () => void;
}

const AddAgentModal: React.FC<AddAgentModalProps> = ({ isOpen, onClose, onAgentAdded }) => {
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    type: AgentType.EXECUTOR,
    specialties: ''
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id || !formData.name) return;

    const newAgent: Partial<AgentMetadata> = {
      id: formData.id.toLowerCase().replace(/\s+/g, '-'),
      name: formData.name,
      type: formData.type,
      specialty: formData.specialties.split(',').map(s => s.trim()).filter(s => s.length > 0),
    };

    try {
      const response = await fetch('/api/system/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent: newAgent })
      });

      if (response.ok) {
        onAgentAdded();
        onClose();
        setFormData({ id: '', name: '', type: AgentType.EXECUTOR, specialties: '' });
      }
    } catch (err) {
      console.error("Failed to register node", err);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="w-full max-w-xl glass rounded-[40px] overflow-hidden shadow-[0_32px_64px_rgba(0,0,0,0.5)] border border-white/10">
        <div className="p-10">
          <div className="flex justify-between items-start mb-10">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-white">Initialize Node</h2>
              <p className="text-sm text-[#a1a1a6] mt-1 font-medium font-mono uppercase tracking-widest">Registering new intelligence stratum...</p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-[#a1a1a6] transition-colors">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a1a1a6] pl-1">Node Identifier</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. neuro-planner-9"
                  value={formData.id}
                  onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                  className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-3 px-5 text-sm text-white outline-none focus:border-indigo-500/50 transition-all font-mono"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a1a1a6] pl-1">Display Name</label>
                <input
                  required
                  type="text"
                  placeholder="Neural Architect"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-3 px-5 text-sm text-white outline-none focus:border-indigo-500/50 transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a1a1a6] pl-1">Stratum Assignment (Type)</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as AgentType })}
                className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-3 px-5 text-sm text-white outline-none focus:border-indigo-500/50 transition-all appearance-none cursor-pointer"
              >
                {Object.values(AgentType).map(type => (
                  <option key={type} value={type} className="bg-[#161617]">{type}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a1a1a6] pl-1">Specialization Matrix (Comma separated)</label>
              <textarea
                placeholder="Heuristics, Security, Logic, Data Synthesis..."
                value={formData.specialties}
                onChange={(e) => setFormData({ ...formData, specialties: e.target.value })}
                className="w-full bg-white/[0.03] border border-white/10 rounded-2xl py-3 px-5 text-sm text-white outline-none focus:border-indigo-500/50 transition-all h-24 resize-none"
              />
            </div>

            <div className="pt-4 flex gap-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-8 py-3.5 rounded-full font-bold text-[12px] tracking-widest uppercase border border-white/10 text-[#a1a1a6] hover:bg-white/5 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-white text-black px-8 py-3.5 rounded-full font-bold text-[12px] tracking-widest uppercase hover:scale-[1.02] active:scale-[0.98] transition-all neo-glow-blue shadow-xl shadow-indigo-500/10"
              >
                Initialize Stratum
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddAgentModal;
