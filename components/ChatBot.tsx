
import React, { useState, useRef, useEffect } from 'react';
import { createChatSession, sendChatMessage, ChatSession } from '../services/llmService';

interface Message {
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

interface ChatBotProps {
  isOpen: boolean;
  onClose: () => void;
}

const ChatBot: React.FC<ChatBotProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: 'Stratum Assistant initialized. I can provide technical analysis on orchestration strategies or node performance.' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  
  const chatRef = useRef<ChatSession | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chatRef.current) {
      chatRef.current = createChatSession(
        "You are the ASOM (Adaptive System Orchestration Module) Research Assistant. You help researchers analyze multi-agent behaviors, security policies, and convergence metrics. Be concise, highly technical, and professional. IMPORTANT: Do NOT use markdown characters like '#' or '*' in your response. Provide clean, clear text only."
      );
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);
    setQuotaExceeded(false);

    try {
      if (chatRef.current) {
        // Use the new sendChatMessage helper which includes retry/backoff logic
        let text = await sendChatMessage(chatRef.current, userMessage);
        
        // Clean up any accidental markdown characters as requested
        if (text) {
          text = text.replace(/[#*]/g, '');
        }

        setMessages(prev => [...prev, { role: 'model', text: text || "No signal received from intelligence stratum." }]);
      }
    } catch (error: any) {
      console.error("Chat Engine Error:", error);
      
      const errorStr = typeof error === 'string' ? error : (error?.message || JSON.stringify(error));
      const isQuota = errorStr.includes('429') || errorStr.includes('RESOURCE_EXHAUSTED') || errorStr.includes('quota');
      const isOverloaded = errorStr.includes('503') || errorStr.includes('overloaded') || errorStr.includes('502') || errorStr.includes('504');
      const isNetwork = errorStr.includes('Failed to fetch') || errorStr.includes('NetworkError');
      
      let errorText = "Stratum link error. Convergence failed.";
      
      if (isQuota) {
        errorText = "QUOTA EXHAUSTED: The OpenRouter API has reached its request limit. Please check your billing status at openrouter.ai/settings/billing";
        setQuotaExceeded(true);
      } else if (isOverloaded) {
        errorText = "NODE OVERLOAD: The model cluster is currently handling high volume. Backoff engaged but failed after multiple attempts.";
      } else if (isNetwork) {
        errorText = "NETWORK FAULT: Unable to reach the orchestration backend. Please check your connectivity.";
      } else {
        errorText = `SYSTEM ERROR: ${errorStr}`;
      }

      setMessages(prev => [...prev, { role: 'model', text: errorText, isError: true }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-[420px] glass border-l border-white/5 shadow-[-32px_0_64px_rgba(0,0,0,0.4)] z-[70] flex flex-col animate-in slide-in-from-right duration-500 ease-out">
      <div className="p-8 border-b border-white/5 flex items-center justify-between bg-black/10">
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${quotaExceeded ? 'bg-rose-500' : 'bg-indigo-500 animate-pulse'} neo-glow-blue`}></div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.3em] text-white">Assistant Tier-1</h3>
            <p className="text-[9px] font-mono text-indigo-400 uppercase tracking-widest mt-0.5">
              {quotaExceeded ? 'Signal Throttled' : 'Secure Research Link'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-all text-[#a1a1a6] hover:text-white">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-8 minimal-scroll bg-gradient-to-b from-transparent to-black/20">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <span className="text-[9px] font-mono uppercase tracking-widest text-[#a1a1a6] mb-2 opacity-50">
              {m.role === 'user' ? 'Local_User' : 'Node_Assistant'}
            </span>
            <div className={`max-w-[90%] p-5 rounded-[24px] text-[13px] leading-relaxed transition-all ${
              m.role === 'user' 
                ? 'bg-indigo-600/20 text-indigo-100 border border-indigo-500/30 rounded-tr-none' 
                : m.isError 
                  ? 'bg-rose-500/10 text-rose-200 border border-rose-500/30 rounded-tl-none font-medium'
                  : 'bg-white/[0.03] text-[#f5f5f7] border border-white/5 rounded-tl-none shadow-xl font-bold'
            }`}>
              {m.text}
              {m.isError && quotaExceeded && (
                <div className="mt-3 pt-3 border-t border-rose-500/20 flex items-center gap-2">
                   <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></div>
                   <span className="text-[10px] uppercase tracking-widest opacity-60">Status: Waiting for cooldown...</span>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start gap-2">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5 flex gap-1.5">
              <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
              <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce"></div>
            </div>
          </div>
        )}
      </div>

      <div className="p-8 border-t border-white/5 bg-black/40">
        {quotaExceeded && (
          <div className="mb-4 p-3 bg-rose-500/5 border border-rose-500/10 rounded-xl text-[10px] text-rose-400 font-mono text-center uppercase tracking-widest">
            Quota Throttling Engaged
          </div>
        )}
        <div className="relative group">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            disabled={quotaExceeded}
            placeholder={quotaExceeded ? "Cooldown active..." : "Input research query..."}
            className="w-full bg-white/[0.03] border border-white/5 rounded-2xl py-4 pl-6 pr-14 text-sm text-white outline-none focus:border-indigo-500/50 focus:bg-white/[0.06] transition-all placeholder-white/20 disabled:opacity-20 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim() || quotaExceeded}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 text-indigo-400 hover:text-white disabled:opacity-20 transition-all transform hover:scale-110"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatBot;
