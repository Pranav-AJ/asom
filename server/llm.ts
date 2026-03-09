
async function executeWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const errorStr = error?.message || String(error);
      const isRateLimit = errorStr.includes('429') || errorStr.includes('quota') || errorStr.includes('Rate limit');
      const isOverloaded = errorStr.includes('503') || errorStr.includes('overloaded') || errorStr.includes('502') || errorStr.includes('504');
      const isTransient = isRateLimit || isOverloaded || errorStr.includes('ECONNRESET') || errorStr.includes('ETIMEDOUT');

      if (isTransient && i < maxRetries - 1) {
        const delay = Math.pow(2, i) * 2000 + Math.random() * 1000;
        console.warn(`ASOM Engine [Backoff]: OpenRouter transient error detected (${errorStr}). Retrying in ${Math.round(delay)}ms... (Attempt ${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export async function runAgentPrompt(
  model: string, 
  systemInstruction: string, 
  prompt: string, 
  responseSchema?: any,
  isCodingTask: boolean = false
) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set in the environment.");
  }

  return executeWithRetry(async () => {
    const startTime = Date.now();
    const finalSystemInstruction = isCodingTask 
      ? "You are a strict coding engine. Output ONLY raw executable code. No unused imports, no extra features, no safety logic, no comments, no explanations, no markdown, no additional modules. Implement the minimal solution for the exact specification." 
      : systemInstruction;

    const body: any = {
      model: model || "openai/gpt-4o-mini",
      messages: [
        { role: "system", content: finalSystemInstruction },
        { role: "user", content: prompt }
      ],
    };

    if (responseSchema && !isCodingTask) {
      body.response_format = { type: "json_object" };
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "ASOM Orchestrator",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch (e) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      throw new Error(errorData.error?.message || errorData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const latency = Date.now() - startTime;
    
    if (!data.choices || data.choices.length === 0) {
      throw new Error("OpenRouter returned an empty response.");
    }

    return {
      content: data.choices[0].message.content,
      usage: data.usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      latency
    };
  });
}
