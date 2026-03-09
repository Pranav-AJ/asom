/**
 * Utility for exponential backoff retry logic.
 */
export async function executeWithRetry<T>(fn: () => Promise<T>, maxRetries = 5): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const errorStr = error?.message || String(error);
      
      // Check for transient errors
      const isRateLimit = errorStr.includes('429') || errorStr.includes('quota') || errorStr.includes('Rate limit');
      const isOverloaded = errorStr.includes('503') || errorStr.includes('overloaded') || errorStr.includes('502') || errorStr.includes('504');
      const isNetworkError = errorStr.includes('Failed to fetch') || errorStr.includes('NetworkError');
      
      const isTransient = isRateLimit || isOverloaded || isNetworkError;

      if (isTransient && i < maxRetries - 1) {
        const delay = Math.pow(2, i) * 2000 + Math.random() * 1000;
        console.warn(`ASOM Engine [Backoff]: Frontend transient error detected (${errorStr}). Retrying in ${Math.round(delay)}ms... (Attempt ${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      // For non-transient errors, throw immediately
      throw error;
    }
  }
  throw lastError;
}

/**
 * Executes a prompt using the backend API.
 */
export async function runAgentPrompt(
  model: string, 
  systemInstruction: string, 
  prompt: string, 
  responseSchema?: any
) {
  return executeWithRetry(async () => {
    const response = await fetch("/api/llm/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model || "openai/gpt-4o-mini",
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt }
        ],
        response_format: responseSchema ? { type: "json_object" } : undefined
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  });
}

// Mock Chat object for compatibility
export interface ChatSession {
  history: { role: string; content: string }[];
  systemInstruction: string;
}

export async function sendChatMessage(chat: ChatSession, message: string) {
  return executeWithRetry(async () => {
    const messages = [
      { role: "system", content: chat.systemInstruction },
      ...chat.history,
      { role: "user", content: message }
    ];

    const response = await fetch("/api/llm/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-4o-mini",
        messages
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const reply = data.choices[0].message.content;
    
    // Update history
    chat.history.push({ role: "user", content: message });
    chat.history.push({ role: "assistant", content: reply });

    return reply;
  });
}

export function createChatSession(systemInstruction: string): ChatSession {
  return {
    history: [],
    systemInstruction
  };
}
