
export enum AgentType {
  PLANNER = 'PLANNER',
  EXECUTOR = 'EXECUTOR',
  VALIDATOR = 'VALIDATOR',
  DECISION = 'DECISION',
  META = 'META'
}

export enum TaskStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}

export enum OrchestrationState {
  IDLE = 'IDLE',
  PLANNING = 'PLANNING',
  DECOMPOSING = 'DECOMPOSING',
  EXECUTING = 'EXECUTING',
  VALIDATING = 'VALIDATING',
  RETRYING = 'RETRYING',
  SYNTHESIZING = 'SYNTHESIZING',
  COMPLETED = 'COMPLETED',
  COMPLETED_WITH_WARNINGS = 'COMPLETED_WITH_WARNINGS',
  DEGRADED = 'DEGRADED',
  FAILED = 'FAILED'
}

export enum OrchestrationStrategy {
  SEQUENTIAL = 'SEQUENTIAL',
  PARALLEL = 'PARALLEL',
  HIGH_VALIDATION = 'HIGH_VALIDATION',
  FALLBACK = 'FALLBACK'
}

export interface AgentMetrics {
  successRate: number;
  failureCount: number;
  avgConfidence: number;
  avgLatency: number;
  reputationScore: number;
  totalExecutions: number;
  avgRetryCount: number;
  totalTokens: number;
  throughput: number;
  memoryUsage: number;
  latencyHistory: number[];
  successHistory: number[];
  retryEfficiency: number;
  recoveryCount: number;
  totalRetries: number;
}

export interface AgentMetadata {
  id: string;
  name: string;
  type: AgentType;
  specialty: string[];
  metrics: AgentMetrics;
  isDegraded?: boolean;
  isVirtual?: boolean;
}

export interface AgentMessage {
  senderId: string;
  receiverId: string;
  content: string;
  intent: 'INSTRUCTION' | 'FEEDBACK' | 'QUERY' | 'RESPONSE' | 'CRITIQUE';
  metadata?: Record<string, any>;
}

export interface ExecutionTrace {
  timestamp: number;
  agentId: string;
  taskType: string;
  taskIndex?: number;
  systemInstruction?: string;
  input: any;
  output: any;
  reasoning?: string;
  confidence: number;
  latency: number;
  status: TaskStatus;
  retryCount?: number;
  cost?: number;
  tokenUsage?: {
    prompt: number;
    completion: number;
  };
  messages?: AgentMessage[];
}

export interface TimelineEvent {
  id: string;
  timestamp: number;
  agentId: string;
  type: 'PLANNING' | 'EXECUTION' | 'VALIDATION' | 'REPLAN' | 'SYSTEM' | 'STATE_CHANGE' | 'SCALING' | 'WORKFLOW_ERROR';
  description: string;
  status: 'info' | 'success' | 'warning' | 'error' | 'running';
  newState?: OrchestrationState;
}

export interface ScalingDecision {
  timestamp: number;
  action: 'SCALE_UP' | 'SCALE_DOWN' | 'OPTIMIZE_ROUTING' | 'REDUCE_QUOTA' | 'THROTTLE' | 'RESTORE';
  reason: string;
}

export interface AdaptiveLayerMetrics {
  plannerLoad: number;
  executorScaling: number;
  validatorRecheckFreq: number;
  activeTaskCount: number;
  parallelExecutionCount: number;
  isScalingUp: boolean;
  estimatedScalingCost: number;
  budgetUtilization: number;
  recentDecisions: ScalingDecision[];
}

export interface WorkflowState {
  currentPhase: OrchestrationState;
  traces: ExecutionTrace[];
  timeline: TimelineEvent[];
  error?: string;
  isReplayMode: boolean;
  replayIndex: number;
}

export interface WorkflowResult {
  workflowId: string;
  goal: string;
  finalOutput: string;
  diagnosticReport?: string;
  failureReasons?: Record<string, string[]>;
  steps: ExecutionTrace[];
  timeline: TimelineEvent[];
  strategy: OrchestrationStrategy;
  totalLatency: number;
  success: boolean;
  economics: {
    totalTokens: number;
    totalCost: number;
    retryCost: number;
    distribution: {
      planning: number;
      execution: number;
      validation: number;
    };
  };
}

export interface BenchmarkTask {
  id: string;
  category: string;
  language: string;
  goal: string;
  complexity: number;
  expected_outcome: string;
}

export interface BenchmarkResult {
  runId: string;
  timestamp: number;
  totalTasks: number;
  completedTasks: number;
  successRate: number;
  avgRetries: number;
  faultRate: number;
  avgLatencyPerPhase: {
    planning: number;
    execution: number;
    validation: number;
  };
  tokenEfficiency: number;
  results: {
    taskId: string;
    success: boolean;
    latency: number;
    retries: number;
    tokens: number;
  }[];
}
