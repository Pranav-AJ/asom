
import { 
  AgentType, 
  AgentMetadata, 
  TaskStatus, 
  ExecutionTrace, 
  OrchestrationStrategy, 
  WorkflowResult,
  TimelineEvent,
  OrchestrationState,
  AgentMessage,
  BenchmarkTask,
  BenchmarkResult
} from '../types.js';
import { AgentRegistry } from './registry.js';
import { runAgentPrompt } from './llm.js';
import { SecurityPolicyEngine } from './security.js';

export type StepCallback = (trace: ExecutionTrace) => void;
export type EventCallback = (event: TimelineEvent) => void;

const PRICING = {
  INTELLIGENT: 15.00,
  FAST: 0.15,
};

export class Orchestrator {
  private registry = AgentRegistry.getInstance();
  private traces: ExecutionTrace[] = [];
  private timeline: TimelineEvent[] = [];

  private readonly FAST_MODEL = 'openai/gpt-4o-mini';
  private readonly INTELLIGENT_MODEL = 'openai/gpt-4o-mini';
  private readonly MAX_CONTEXT_STEPS = 4;

  constructor() {}

  private selectAgent(type: AgentType): AgentMetadata {
    return this.registry.selectAgent(type);
  }

  private calculateCost(tokens: number, model: string): number {
    const rate = model.includes('pro') ? PRICING.INTELLIGENT : PRICING.FAST;
    return (tokens / 1_000_000) * rate;
  }

  private emitEvent(onEvent: EventCallback | undefined, event: Omit<TimelineEvent, 'id' | 'timestamp'>) {
    const fullEvent: TimelineEvent = {
      ...event,
      id: `event-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      timestamp: Date.now()
    };
    this.timeline.push(fullEvent);
    if (onEvent) onEvent(fullEvent);
  }

  private emitState(onEvent: EventCallback | undefined, state: OrchestrationState) {
    this.emitEvent(onEvent, {
      agentId: 'SYSTEM',
      type: 'STATE_CHANGE',
      description: `Autonomous state transitioned to ${state}`,
      status: 'info',
      newState: state
    });
  }

  private emitProgress(onStep: StepCallback | undefined, agentId: string, taskType: string, taskIndex?: number) {
    if (onStep) {
      onStep({
        timestamp: Date.now(),
        agentId,
        taskType,
        taskIndex,
        input: 'Processing signal...',
        output: '...',
        confidence: 0,
        latency: 0,
        status: TaskStatus.RUNNING
      });
    }
  }

  private stripComments(code: string): string {
    // Strip single line comments
    let stripped = code.replace(/\/\/.*$/gm, '');
    // Strip multi-line comments
    stripped = stripped.replace(/\/\*[\s\S]*?\*\//g, '');
    // Strip python-style comments if applicable (though we primarily use TS/JS)
    stripped = stripped.replace(/#.*$/gm, '');
    // Remove extra empty lines caused by stripping
    return stripped.split('\n').filter(line => line.trim() !== '').join('\n').trim();
  }

  private safeParseJSON(content: string, fallback: any): any {
    try {
      // Remove potential markdown fences and whitespace
      const cleaned = content.replace(/```json\n?|\n?```/g, '').trim();
      return JSON.parse(cleaned);
    } catch (e) {
      console.warn("ASOM Engine [Parser]: Failed to parse LLM JSON response. Content:", content);
      
      // Attempt to extract JSON if it's embedded in text
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[0]);
        } catch (innerE) {
          console.error("ASOM Engine [Parser]: Deep extraction failed.");
        }
      }
      
      return fallback;
    }
  }

  private async classifyTask(goal: string): Promise<{ isDeterministic: boolean; complexity: number }> {
    const systemInstruction = `You are a Task Classifier. Analyze the user goal and determine if it is a deterministic coding task (e.g., "write a function to sort an array") or a complex reasoning task.
    Deterministic tasks have clear, well-defined solutions.
    Complex tasks require architectural decisions, trade-offs, or multi-step reasoning.`;
    
    const prompt = `Goal: ${goal}\nReturn JSON: { "isDeterministic": boolean, "complexity": number (1-5) }`;
    
    try {
      const res = await runAgentPrompt(this.FAST_MODEL, systemInstruction, prompt, {
        type: "object",
        properties: {
          isDeterministic: { type: "boolean" },
          complexity: { type: "number" }
        },
        required: ["isDeterministic", "complexity"]
      });
      
      const parsed = typeof res.content === 'string' ? this.safeParseJSON(res.content, { isDeterministic: false, complexity: 3 }) : res.content;
      return parsed;
    } catch (e) {
      console.warn("Task classification failed, defaulting to complex.", e);
      return { isDeterministic: false, complexity: 3 };
    }
  }

  public async executeWorkflow(goal: string, onStep?: StepCallback, onEvent?: EventCallback): Promise<WorkflowResult> {
    const startTime = Date.now();
    this.traces = [];
    this.timeline = [];
    let overallSuccess = true;
    let finalOutputAccumulator = "";
    const contextBuffer: string[] = [];
    
    this.emitState(onEvent, OrchestrationState.PLANNING);
    
    // 0. CLASSIFICATION
    const classification = await this.classifyTask(goal);
    const maxRetries = classification.isDeterministic ? 1 : 2;
    const strategy = classification.complexity > 3 ? OrchestrationStrategy.HIGH_VALIDATION : OrchestrationStrategy.SEQUENTIAL;

    this.registry.recordDecision('RESTORE', `Task classified: ${classification.isDeterministic ? 'Deterministic' : 'Reasoning'}. Complexity: ${classification.complexity}. Max Retries: ${maxRetries}`);

    try {
      // 1. PLANNING
      const planner = this.selectAgent(AgentType.PLANNER);
      this.emitProgress(onStep, planner.id, 'PLANNING');
      this.emitEvent(onEvent, {
        agentId: planner.id,
        type: 'PLANNING',
        description: 'Generating logical decomposition and strategy rationale...',
        status: 'running'
      });
      
      const planData = await this.runPlanner(planner, goal, classification.complexity > 3, onStep, classification.isDeterministic);
      const subtasks = planData.subtasks || [];
      
      if (subtasks.length === 0) {
        throw new Error("Planner failed to generate any subtasks.");
      }

      this.registry.recordDecision('RESTORE', `Engineering plan finalized: ${subtasks.length} subtasks identified.`);
      
      this.emitState(onEvent, OrchestrationState.DECOMPOSING);

      for (let i = 0; i < subtasks.length; i++) {
        const task = subtasks[i];
        let currentRetry = 0;
        let taskCompleted = false;
        const taskMessages: AgentMessage[] = [];
        
        while (!taskCompleted && currentRetry <= maxRetries) {
          this.emitState(onEvent, currentRetry > 0 ? OrchestrationState.RETRYING : OrchestrationState.EXECUTING);
          const activeContext = contextBuffer.slice(-this.MAX_CONTEXT_STEPS).join('\n---\n');

          // 2. EXECUTION
          const executor = this.selectAgent(AgentType.EXECUTOR);
          this.emitProgress(onStep, executor.id, 'EXECUTION', i);
          
          const modelToUse = (executor.id.includes('senior') || currentRetry > 0) ? this.INTELLIGENT_MODEL : this.FAST_MODEL;
          let execOutput = await this.runExecutor(executor, task, activeContext, modelToUse, taskMessages, onStep, currentRetry, i, classification.isDeterministic);
          
          // 3. VALIDATION PHASE
          this.emitState(onEvent, OrchestrationState.VALIDATING);
          
          // 3a. Mandatory Security Audit (Security Guard)
          const securityGuard = this.registry.getAllAgents().find(a => a.id === 'security-audit') || this.selectAgent(AgentType.VALIDATOR);
          this.emitProgress(onStep, securityGuard.id, 'VALIDATION', i);
          const securityResult = await this.runValidator(securityGuard, task, execOutput.data, this.FAST_MODEL, onStep, i, classification.isDeterministic);
          
          if (!securityResult.passed) {
             if (securityResult.correctedCode) {
               console.log(`ASOM Engine [Security]: Task ${i} failed security audit but validator provided corrected code. Applying fix.`);
               const resultStr = `Subtask: ${task}\nResult: ${this.stripComments(securityResult.correctedCode)}`;
               finalOutputAccumulator += `\n${resultStr}`;
               contextBuffer.push(resultStr);
               this.registry.updateMetrics(executor.id, true, execOutput.confidence, execOutput.latency, execOutput.tokens, currentRetry);
               taskCompleted = true;
               continue;
             }

             console.log(`ASOM Engine [Security]: Task ${i} failed security audit. Reason: ${securityResult.reason}`);
             this.registry.updateMetrics(executor.id, false, execOutput.confidence, execOutput.latency, execOutput.tokens, currentRetry);
             
             taskMessages.push({
               senderId: securityGuard.id,
               receiverId: executor.id,
               content: `SECURITY ALERT: ${securityResult.reason}. Please refactor to use secure patterns (e.g. bcrypt instead of md5, no plaintext passwords).`,
               intent: 'CRITIQUE',
               metadata: { taskIndex: i, retryCount: currentRetry, isSecurity: true }
             });
             currentRetry++;
             continue; // Retry with security feedback
          }

          // 3b. Functional QA Validation
          const validator = this.selectAgent(AgentType.VALIDATOR);
          // Ensure we don't pick the security guard again if we want a different perspective
          const finalValidator = (validator.id === securityGuard.id) ? 
            (this.registry.getAllAgents().find(a => a.type === AgentType.VALIDATOR && a.id !== securityGuard.id) || validator) : 
            validator;

          this.emitProgress(onStep, finalValidator.id, 'VALIDATION', i);
          const valModel = finalValidator.id.includes('qa') ? this.INTELLIGENT_MODEL : this.FAST_MODEL;
          let validResult = await this.runValidator(finalValidator, task, execOutput.data, valModel, onStep, i, classification.isDeterministic);
          
          if (!validResult.passed) {
            if (validResult.correctedCode) {
              console.log(`ASOM Engine [Validation]: Task ${i} failed but validator provided corrected code. Applying fix.`);
              const resultStr = `Subtask: ${task}\nResult: ${this.stripComments(validResult.correctedCode)}`;
              finalOutputAccumulator += `\n${resultStr}`;
              contextBuffer.push(resultStr);
              this.registry.updateMetrics(executor.id, true, execOutput.confidence, execOutput.latency, execOutput.tokens, currentRetry);
              taskCompleted = true;
              continue;
            }

            console.log(`ASOM Engine [Validation]: Task ${i} failed QA. Reason: ${validResult.reason}`);
            this.registry.updateMetrics(executor.id, false, execOutput.confidence, execOutput.latency, execOutput.tokens, currentRetry);
            
            taskMessages.push({
              senderId: finalValidator.id,
              receiverId: executor.id,
              content: validResult.reason,
              intent: 'CRITIQUE',
              metadata: { taskIndex: i, retryCount: currentRetry }
            });
            currentRetry++;
          } else {
            const resultStr = `Subtask: ${task}\nResult: ${execOutput.data}`;
            finalOutputAccumulator += `\n${resultStr}`;
            contextBuffer.push(resultStr);
            this.registry.updateMetrics(executor.id, true, execOutput.confidence, execOutput.latency, execOutput.tokens, currentRetry);
            taskCompleted = true;
          }
        }
        
        if (!taskCompleted) {
          overallSuccess = false;
          finalOutputAccumulator += `\n[TASK EXHAUSTED]: Maximum retries reached.`;
        }
      }

      this.emitState(onEvent, OrchestrationState.SYNTHESIZING);
      
      const synthesizer = this.selectAgent(AgentType.EXECUTOR); 
      this.emitProgress(onStep, synthesizer.id, 'EXECUTION');
      let synthesisResult = await this.runSynthesizer(synthesizer, goal, contextBuffer, onStep, classification.isDeterministic);
      
      // Final Validation of synthesized output
      this.emitState(onEvent, OrchestrationState.VALIDATING);
      const finalValidator = this.selectAgent(AgentType.VALIDATOR);
      this.emitProgress(onStep, finalValidator.id, 'VALIDATION');
      const finalValResult = await this.runValidator(finalValidator, `Final Synthesis for Goal: ${goal}`, synthesisResult, this.INTELLIGENT_MODEL, onStep, undefined, classification.isDeterministic);
      
      if (!finalValResult.passed) {
        if (finalValResult.correctedCode) {
          console.log(`ASOM Engine [Synthesis]: Final validation failed but validator provided corrected code. Applying fix.`);
          synthesisResult = this.stripComments(finalValResult.correctedCode);
        } else {
          console.warn(`ASOM Engine [Synthesis]: Final validation failed. Reason: ${finalValResult.reason}`);
        }
      }

      finalOutputAccumulator = synthesisResult;

      this.emitState(onEvent, overallSuccess ? OrchestrationState.COMPLETED : OrchestrationState.FAILED);

      let diagnosticReport: string | undefined;
      const failureReasons: Record<string, string[]> = {};
      
      if (!overallSuccess) {
        diagnosticReport = await this.runDiagnostician(goal);
        this.traces.filter(t => t.status === TaskStatus.FAILED).forEach(t => {
          if (!failureReasons[t.agentId]) failureReasons[t.agentId] = [];
          const reason = t.reasoning || (typeof t.output === 'string' ? t.output : JSON.stringify(t.output));
          if (!failureReasons[t.agentId].includes(reason)) {
            failureReasons[t.agentId].push(reason);
          }
        });
      }

      const totalTokens = this.traces.reduce((acc, t) => acc + (t.tokenUsage?.prompt || 0) + (t.tokenUsage?.completion || 0), 0);
      const totalCost = this.traces.reduce((acc, t) => acc + (t.cost || 0), 0);
      const retryCost = this.traces.filter(t => (t.retryCount || 0) > 0).reduce((acc, t) => acc + (t.cost || 0), 0);
        
      const dist = {
        planning: this.traces.filter(t => t.taskType === 'PLANNING').reduce((acc, t) => acc + (t.cost || 0), 0),
        execution: this.traces.filter(t => t.taskType === 'EXECUTION').reduce((acc, t) => acc + (t.cost || 0), 0),
        validation: this.traces.filter(t => t.taskType === 'VALIDATION').reduce((acc, t) => acc + (t.cost || 0), 0),
      };

      return {
        workflowId: `wf-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
        goal,
        finalOutput: finalOutputAccumulator,
        diagnosticReport,
        failureReasons: Object.keys(failureReasons).length > 0 ? failureReasons : undefined,
        steps: [...this.traces],
        timeline: [...this.timeline],
        strategy,
        totalLatency: Date.now() - startTime,
        success: overallSuccess,
        economics: { totalTokens, totalCost, retryCost, distribution: dist }
      };
    } catch (err) {
      this.emitState(onEvent, OrchestrationState.FAILED);
      return {
        workflowId: `error-${Date.now()}`,
        goal,
        finalOutput: `System fault: ${err}`,
        steps: [...this.traces],
        timeline: [...this.timeline],
        strategy: OrchestrationStrategy.FALLBACK,
        totalLatency: Date.now() - startTime,
        success: false,
        economics: { totalTokens: 0, totalCost: 0, retryCost: 0, distribution: { planning: 0, execution: 0, validation: 0 } }
      };
    }
  }

  private async runDiagnostician(goal: string): Promise<string> {
    const failedTraces = this.traces.filter(t => t.status === TaskStatus.FAILED);
    const context = failedTraces.map(t => `Agent: ${t.agentId}\nTask Type: ${t.taskType}\nOutput: ${JSON.stringify(t.output)}\nReasoning: ${t.reasoning}`).join('\n---\n');

    const systemInstruction = `You are a Fault Diagnostic Agent. Analyze failure context and identify root cause.`;
    const prompt = `Goal: ${goal}\nContext:\n${context}`;
    
    try {
      const res = await runAgentPrompt(this.INTELLIGENT_MODEL, systemInstruction, prompt);
      return res.content;
    } catch (e: any) {
      return `Automated diagnostics failed: ${e.message}`;
    }
  }

  private async runPlanner(agent: AgentMetadata, goal: string, useThinking: boolean, onStep?: StepCallback, isCodingTask: boolean = false): Promise<any> {
    const systemInstruction = isCodingTask
      ? `You are an Autonomous Engineering Architect. Breakdown the goal into the MINIMAL number of technical subtasks (ideally 2-3).
      Focus ONLY on what is strictly required. No extra features, no boilerplate.`
      : `You are an Autonomous Engineering Architect. Breakdown the goal into 3-4 technical subtasks.`;
    
    const prompt = `Goal: ${goal}\nReturn JSON: { "subtasks": string[], "strategy": string, "rationale": string, "confidence": number }`;
    
    try {
      const res = await runAgentPrompt(this.INTELLIGENT_MODEL, systemInstruction, prompt, {
        type: "object",
        properties: {
          subtasks: { type: "array", items: { type: "string" } },
          strategy: { type: "string" },
          rationale: { type: "string" },
          confidence: { type: "number" }
        },
        required: ["subtasks", "strategy", "rationale", "confidence"]
      });
      
      const parsed = typeof res.content === 'string' ? this.safeParseJSON(res.content, { subtasks: [goal], strategy: "FALLBACK", rationale: "Parsing failed", confidence: 0.5 }) : res.content;
      const cost = this.calculateCost(res.usage.total_tokens, this.INTELLIGENT_MODEL);
      
      const trace = this.addTrace(agent.id, 'PLANNING', { goal }, parsed, parsed.confidence, res.latency, systemInstruction, 0, res.usage.prompt_tokens, res.usage.completion_tokens, undefined, cost);
      trace.reasoning = `Strategy: ${parsed.strategy}\nRationale: ${parsed.rationale}`;
      trace.tokenUsage = { prompt: res.usage.prompt_tokens, completion: res.usage.completion_tokens };
      
      if (onStep) onStep(trace);
      this.registry.updateMetrics(agent.id, true, parsed.confidence, res.latency, res.usage.total_tokens, 0);
      return parsed;
    } catch (e: any) {
      console.error("Planner execution failed:", e);
      throw new Error(`Architectural Planning Failed: ${e.message}`);
    }
  }

  private async runExecutor(agent: AgentMetadata, task: string, context: string, model: string, messages: AgentMessage[], onStep?: StepCallback, retryCount: number = 0, taskIndex: number = 0, isCodingTask: boolean = false): Promise<any> {
    const systemInstruction = `You are a Senior Software Engineer. Task: ${task}. Context: ${context}`;
    const prompt = isCodingTask 
      ? `Task: ${task}\nContext: ${context}\nOutput ONLY raw executable code. No unused imports, no extra features, no safety logic, no comments, no explanations, no markdown, no additional modules. Minimal solution only.`
      : `Execute task. Return JSON: { "type": "code", "content": "string", "metadata": { "confidence": number, "thought_process": "string" } }`;
    
    try {
      const res = await runAgentPrompt(model, systemInstruction, prompt, isCodingTask ? undefined : {
        type: "object",
        properties: {
          type: { type: "string", enum: ["code", "analysis", "text"] },
          content: { type: "string" },
          metadata: {
            type: "object",
            properties: {
              confidence: { type: "number" },
              thought_process: { type: "string" }
            },
            required: ["confidence", "thought_process"]
          }
        },
        required: ["type", "content", "metadata"]
      }, isCodingTask);
      
      let parsed: any;
      if (isCodingTask) {
        let cleanContent = res.content.replace(/```[a-z]*\n?|\n?```/g, '').trim();
        cleanContent = this.stripComments(cleanContent);
        parsed = {
          content: cleanContent,
          metadata: {
            confidence: 0.95,
            thought_process: "Deterministic coding task execution."
          }
        };
      } else {
        parsed = typeof res.content === 'string' ? this.safeParseJSON(res.content, { 
          type: "text", 
          content: res.content, 
          metadata: { confidence: 0.5, thought_process: "Parsing fallback" } 
        }) : res.content;
      }
      const cost = this.calculateCost(res.usage.total_tokens, model);
      
      const trace = this.addTrace(agent.id, 'EXECUTION', { task }, parsed.content, parsed.metadata.confidence, res.latency, systemInstruction, retryCount, res.usage.prompt_tokens, res.usage.completion_tokens, taskIndex, cost);
      trace.reasoning = parsed.metadata.thought_process;
      trace.tokenUsage = { prompt: res.usage.prompt_tokens, completion: res.usage.completion_tokens };
      trace.messages = [...messages];
      
      if (onStep) onStep(trace);
      return { data: parsed.content, confidence: parsed.metadata.confidence, latency: res.latency, tokens: res.usage.total_tokens, retryCount, cost };
    } catch (e: any) {
      console.error("Executor failed:", e);
      throw new Error(`Task Execution Failed: ${e.message}`);
    }
  }

  private async runValidator(agent: AgentMetadata, task: string, output: any, model: string, onStep?: StepCallback, taskIndex: number = 0, isCodingTask: boolean = false): Promise<any> {
    const audit = SecurityPolicyEngine.audit(typeof output === 'string' ? output : JSON.stringify(output));
    if (audit.rejected) {
      const trace = this.addTrace(agent.id, 'VALIDATION', { task, output }, `REJECTED: ${audit.reason}`, 1.0, 0, "Security Auditor", 0, 0, 0, taskIndex, 0);
      trace.status = TaskStatus.FAILED;
      if (onStep) onStep(trace);
      return { passed: false, reason: audit.reason, isPolicyViolation: true };
    }

    const systemInstruction = isCodingTask
      ? `You are a Strict Code Validator and Refiner. Your goal is to ensure the output is the PERFECT minimal solution.
      CRITICAL RULES:
      1. Output MUST be raw executable code ONLY.
      2. NO comments, NO explanations, NO markdown fences.
      3. NO unused imports, NO extra features, NO safety logic.
      4. It MUST contain ONLY what was asked in the task.
      
      If the provided output violates any rules but is functionally correct, you MUST provide the 'correctedCode' which is the perfect minimal version.
      If it is functionally incorrect, set 'passed' to false and explain why.`
      : `You are a QA Validation Agent. Validate correctness and production standards. Ensure the output contains ONLY what was requested and nothing more. If it needs minor fixes, provide 'correctedCode'.`;

    const prompt = `Task: ${task}\nOutput: ${JSON.stringify(output)}\nReturn JSON: { "passed": boolean, "status": "PASS" | "FAIL", "reason": string, "correctedCode": string (optional) }`;
    
    if (isCodingTask) {
      let cleanOutput = typeof output === 'string' ? output : JSON.stringify(output);
      cleanOutput = this.stripComments(cleanOutput);
      
      const res = await runAgentPrompt(model, systemInstruction, prompt, {
        type: "object",
        properties: { 
          passed: { type: "boolean" }, 
          status: { type: "string", enum: ["PASS", "FAIL"] },
          reason: { type: "string" },
          correctedCode: { type: "string" }
        },
        required: ["passed", "reason", "status"]
      });
      
      const parsed = typeof res.content === 'string' ? this.safeParseJSON(res.content, { passed: false, status: "FAIL", reason: "Validation parsing failed" }) : res.content;
      const cost = this.calculateCost(res.usage.total_tokens, model);
      
      // If the LLM validator still says it has comments, but we stripped them, we might need to override or just let it pass.
      // However, the validator should be looking at the output we provide in the prompt.
      
      const trace = this.addTrace(agent.id, 'VALIDATION', { task, output: cleanOutput }, parsed.passed ? "PASSED" : `FAILED: ${parsed.reason}`, 0.95, res.latency, systemInstruction, 0, res.usage.prompt_tokens, res.usage.completion_tokens, taskIndex, cost);
      trace.tokenUsage = { prompt: res.usage.prompt_tokens, completion: res.usage.completion_tokens };
      if (!parsed.passed) trace.status = TaskStatus.FAILED;
      if (onStep) onStep(trace);
      return parsed;
    }

    const res = await runAgentPrompt(model, systemInstruction, prompt, {
      type: "object",
      properties: { 
        passed: { type: "boolean" }, 
        status: { type: "string", enum: ["PASS", "FAIL"] },
        reason: { type: "string" },
        correctedCode: { type: "string" }
      },
      required: ["passed", "reason", "status"]
    });
    
    const parsed = typeof res.content === 'string' ? this.safeParseJSON(res.content, { passed: false, status: "FAIL", reason: "Validation parsing failed" }) : res.content;
    const cost = this.calculateCost(res.usage.total_tokens, model);
    
    const trace = this.addTrace(agent.id, 'VALIDATION', { task, output }, parsed.passed ? "PASSED" : `FAILED: ${parsed.reason}`, 0.95, res.latency, systemInstruction, 0, res.usage.prompt_tokens, res.usage.completion_tokens, taskIndex, cost);
    trace.tokenUsage = { prompt: res.usage.prompt_tokens, completion: res.usage.completion_tokens };
    if (!parsed.passed) trace.status = TaskStatus.FAILED;
    if (onStep) onStep(trace);
    return parsed;
  }

  private async runSynthesizer(agent: AgentMetadata, goal: string, context: string[], onStep?: StepCallback, isCodingTask: boolean = false): Promise<string> {
    const systemInstruction = isCodingTask
      ? `You are a Strict Code Synthesis Node. Your goal is to merge subtasks into the PERFECT minimal solution.
      CRITICAL RULES:
      1. Output MUST be raw executable code ONLY.
      2. NO comments, NO explanations, NO markdown fences.
      3. NO unused imports, NO extra features, NO safety logic.
      4. It MUST contain ONLY what was asked in the original goal.
      5. Ensure the final code is cohesive and functional.`
      : `You are an Engineering Synthesis Node. Merge into cohesive production-grade document. Ensure the output contains ONLY what was requested and nothing more.`;

    const prompt = isCodingTask
      ? `Goal: ${goal}\nContext: ${context.join('\n---\n')}\nMerge into a single block of raw executable code. Output ONLY code. No unused imports, no extra features, no safety logic, no comments, no explanations, no markdown, no additional modules. Minimal solution only.`
      : `Goal: ${goal}\nContext: ${context.join('\n---\n')}\nReturn JSON: { "final_output": "string", "confidence": number }`;
    
    const res = await runAgentPrompt(this.INTELLIGENT_MODEL, systemInstruction, prompt, isCodingTask ? undefined : {
      type: "object",
      properties: {
        final_output: { type: "string" },
        confidence: { type: "number" }
      },
      required: ["final_output", "confidence"]
    }, isCodingTask);

    let parsed: any;
    if (isCodingTask) {
      let cleanSynthesis = res.content.replace(/```[a-z]*\n?|\n?```/g, '').trim();
      cleanSynthesis = this.stripComments(cleanSynthesis);
      parsed = {
        final_output: cleanSynthesis,
        confidence: 0.95
      };
    } else {
      parsed = typeof res.content === 'string' ? this.safeParseJSON(res.content, { final_output: "Synthesis failed", confidence: 0 }) : res.content;
    }
    const cost = this.calculateCost(res.usage.total_tokens, this.INTELLIGENT_MODEL);

    const trace = this.addTrace(agent.id, 'EXECUTION', { goal, context }, parsed.final_output, parsed.confidence, res.latency, systemInstruction, 0, res.usage.prompt_tokens, res.usage.completion_tokens, undefined, cost);
    trace.tokenUsage = { prompt: res.usage.prompt_tokens, completion: res.usage.completion_tokens };
    if (onStep) onStep(trace);
    return parsed.final_output;
  }

  private addTrace(agentId: string, taskType: string, input: any, output: any, confidence: number, latency: number, systemInstruction?: string, retryCount: number = 0, prompt_tokens: number = 0, completion_tokens: number = 0, taskIndex?: number, cost?: number): ExecutionTrace {
    const trace: ExecutionTrace = {
      timestamp: Date.now(),
      agentId,
      taskType,
      taskIndex,
      systemInstruction,
      input,
      output,
      confidence,
      latency,
      status: TaskStatus.COMPLETED,
      retryCount,
      cost,
      tokenUsage: {
        prompt: prompt_tokens,
        completion: completion_tokens
      }
    };
    this.traces.push(trace);
    return trace;
  }

  public async runBenchmark(tasks: BenchmarkTask[]): Promise<BenchmarkResult> {
    const results: any[] = [];
    let completedTasks = 0;
    const latencies = { planning: 0, execution: 0, validation: 0 };
    let totalRetries = 0;
    let totalTokens = 0;

    console.log(`ASOM Engine [Benchmark]: Starting run with ${tasks.length} tasks.`);

    for (const task of tasks) {
      try {
        console.log(`ASOM Engine [Benchmark]: Executing task ${task.id}...`);
        const result = await this.executeWorkflow(task.goal);
        
        const taskRetries = result.steps.reduce((acc, s) => acc + (s.retryCount || 0), 0);
        const taskTokens = result.economics.totalTokens;
        
        results.push({
          taskId: task.id,
          success: result.success,
          latency: result.totalLatency,
          retries: taskRetries,
          tokens: taskTokens
        });

        if (result.success) completedTasks++;
        totalRetries += taskRetries;
        totalTokens += taskTokens;

        // Aggregate phase latencies
        result.steps.forEach(s => {
          if (s.taskType === 'PLANNING') latencies.planning += s.latency;
          else if (s.taskType === 'EXECUTION') latencies.execution += s.latency;
          else if (s.taskType === 'VALIDATION') latencies.validation += s.latency;
        });
      } catch (e) {
        console.error(`ASOM Engine [Benchmark]: Task ${task.id} failed with error:`, e);
        results.push({
          taskId: task.id,
          success: false,
          latency: 0,
          retries: 0,
          tokens: 0,
          error: String(e)
        });
      }
    }

    const taskCount = tasks.length || 1;
    const totalSteps = results.filter(r => r.latency > 0).length || 1;
    
    console.log(`ASOM Engine [Benchmark]: Run completed. Success Rate: ${(completedTasks / taskCount * 100).toFixed(2)}%`);

    return {
      runId: `bench-${Date.now()}`,
      timestamp: Date.now(),
      totalTasks: tasks.length,
      completedTasks,
      successRate: completedTasks / taskCount,
      avgRetries: totalRetries / taskCount,
      faultRate: (tasks.length - completedTasks) / taskCount,
      avgLatencyPerPhase: {
        planning: latencies.planning / totalSteps,
        execution: latencies.execution / totalSteps,
        validation: latencies.validation / totalSteps
      },
      tokenEfficiency: totalTokens / (completedTasks || 1),
      results
    };
  }
}
