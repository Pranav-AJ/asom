
import { AgentMetadata, AgentType, AgentMetrics, AdaptiveLayerMetrics, ScalingDecision } from '../types.js';

export class AgentRegistry {
  private static instance: AgentRegistry;
  private agents: Map<string, AgentMetadata> = new Map();
  private startTime: number = Date.now();
  private decisionHistory: ScalingDecision[] = [];
  private totalTokensUsed: number = 0;
  private pulseCount: number = 0;

  private recoveryOpportunities: number = 0;
  private recoverySuccesses: number = 0;

  private constructor() {
    this.initializeDefaultAgents();
    this.recordDecision('RESTORE', 'Neural Stratum initialized. Monitoring agent reputation and workload.');
  }

  public static getInstance(): AgentRegistry {
    if (!AgentRegistry.instance) {
      AgentRegistry.instance = new AgentRegistry();
    }
    return AgentRegistry.instance;
  }

  private initializeDefaultAgents() {
    const defaults: AgentMetadata[] = [
      {
        id: 'planner-v1',
        name: 'Logical Planner',
        type: AgentType.PLANNER,
        specialty: ['Decomposition', 'Strategy'],
        metrics: this.createEmptyMetrics(0.98, 1200, 4500, 0.90)
      },
      {
        id: 'coder-senior',
        name: 'Senior Coder',
        type: AgentType.EXECUTOR,
        specialty: ['Implementation', 'Algorithms'],
        metrics: this.createEmptyMetrics(0.92, 2400, 12000, 0.85)
      },
      {
        id: 'coder-junior',
        name: 'Junior Coder',
        type: AgentType.EXECUTOR,
        specialty: ['Implementation', 'Documentation'],
        metrics: this.createEmptyMetrics(0.88, 1800, 8500, 0.70)
      },
      {
        id: 'security-audit',
        name: 'Security Guard',
        type: AgentType.VALIDATOR,
        specialty: ['Vulnerabilities', 'Risk'],
        metrics: this.createEmptyMetrics(0.95, 1500, 3200, 0.88)
      },
      {
        id: 'qa-test',
        name: 'QA Engineer',
        type: AgentType.VALIDATOR,
        specialty: ['Verification', 'Testing'],
        metrics: this.createEmptyMetrics(0.94, 2100, 5600, 0.75)
      }
    ];

    defaults.forEach(a => this.agents.set(a.id, a));
  }

  public createEmptyMetrics(baseSuccess = 0.85, baseLatency = 2000, initialTokens = 0, initialReputation = 0.75): AgentMetrics {
    return {
      successRate: baseSuccess,
      failureCount: 0,
      avgConfidence: 0.85,
      avgLatency: baseLatency,
      reputationScore: initialReputation,
      totalExecutions: initialTokens > 0 ? 5 : 0,
      avgRetryCount: 0,
      totalTokens: initialTokens,
      throughput: 0,
      memoryUsage: 12,
      latencyHistory: Array(10).fill(baseLatency),
      successHistory: Array(10).fill(1),
      retryEfficiency: 100,
      recoveryCount: 0,
      totalRetries: 0
    };
  }

  public pulse(activeTasks: number, isPlanning: boolean) {
    this.reconcileScaling(activeTasks);
    
    this.agents.forEach(agent => {
      const m = agent.metrics;
      const isWorking = activeTasks > 0 && (
        (agent.type === AgentType.PLANNER && isPlanning) ||
        (agent.type === AgentType.EXECUTOR && !isPlanning)
      );
      
      const targetMemory = isWorking ? 45 + Math.min(20, activeTasks * 2) : 12;
      m.memoryUsage = m.memoryUsage + (targetMemory - m.memoryUsage) * 0.1;
      // Latency history should only be updated with real data, but for UI smoothness we keep the history array
      // We'll just push the current avgLatency without random jitter
      m.latencyHistory = [...m.latencyHistory.slice(1), m.avgLatency];
    });
  }

  public addAgent(agent: Partial<AgentMetadata>) {
    const fullAgent: AgentMetadata = {
      id: agent.id || `agent-${Math.random().toString(36).substring(2, 7)}`,
      name: agent.name || 'Unnamed Agent',
      type: agent.type || AgentType.EXECUTOR,
      specialty: agent.specialty || [],
      metrics: this.createEmptyMetrics(),
      ...agent
    };
    this.agents.set(fullAgent.id, fullAgent);
  }

  public getAgentsByType(type: AgentType): AgentMetadata[] {
    return Array.from(this.agents.values()).filter(a => a.type === type);
  }

  public selectAgent(type: AgentType): AgentMetadata {
    const candidates = this.getAgentsByType(type);
    if (candidates.length === 0) throw new Error(`No agents of type ${type} available.`);
    const nonDegraded = candidates.filter(c => !c.isDegraded);
    const pool = nonDegraded.length > 0 ? nonDegraded : candidates;
    
    const sorted = pool.sort((a, b) => a.metrics.reputationScore - b.metrics.reputationScore);
    const bottomReputation = sorted[0].metrics.reputationScore;
    
    const bottomTier = pool.filter(a => (a.metrics.reputationScore - bottomReputation) < 0.1);
    
    if (bottomTier.length > 1) {
      return bottomTier.sort((a, b) => a.metrics.totalExecutions - b.metrics.totalExecutions)[0];
    }
    
    return sorted[0];
  }

  public recordDecision(action: ScalingDecision['action'], reason: string) {
    const decision: ScalingDecision = {
      timestamp: Date.now(),
      action,
      reason
    };
    this.decisionHistory = [decision, ...this.decisionHistory.slice(0, 9)];
    console.log(`ASOM Engine [Scaling]: ${action} - ${reason}`);
  }

  public reconcileScaling(activeTaskCount: number) {
    this.pulseCount++;
    const executors = this.getAgentsByType(AgentType.EXECUTOR);
    const virtualExecutors = executors.filter(a => a.isVirtual);
    
    if (this.pulseCount % 20 === 0 && this.decisionHistory.length < 10) {
      this.recordDecision('RESTORE', 'Stratum status: Nominal.');
    }
    
    if (activeTaskCount > executors.length && executors.length < 12) {
      const burstId = `burst-${Math.random().toString(36).substring(2, 7)}`;
      this.addAgent({
        id: burstId,
        name: `Burst Node ${executors.length + 1}`,
        type: AgentType.EXECUTOR,
        specialty: ['Burst Processing'],
        metrics: this.createEmptyMetrics(0.82, 2800, 0),
        isVirtual: true
      });
      this.recordDecision('SCALE_UP', `Workload spike. Provisioning burst capacity.`);
    }
    
    if (activeTaskCount < executors.length - virtualExecutors.length && virtualExecutors.length > 0) {
      const toPrune = virtualExecutors[0];
      this.agents.delete(toPrune.id);
      this.recordDecision('SCALE_DOWN', `Workload stabilized. Decommissioning ${toPrune.name}.`);
    }
    
    this.agents.forEach(agent => {
      const reputation = agent.metrics.reputationScore;
      if (reputation < 0.3 && !agent.isDegraded) {
        agent.isDegraded = true;
        this.recordDecision('THROTTLE', `${agent.name} reputation critical.`);
      } else if (reputation > 0.6 && agent.isDegraded) {
        agent.isDegraded = false;
        this.recordDecision('RESTORE', `${agent.name} reputation recovered.`);
      }
    });
  }

  public updateMetrics(
    id: string, 
    success: boolean, 
    confidence: number, 
    latency: number, 
    tokens: number = 0,
    retryCount: number = 0
  ) {
    const agent = this.agents.get(id);
    if (!agent) return;

    this.totalTokensUsed += tokens;
    const m = agent.metrics;
    m.totalExecutions += 1;
    if (!success) {
      m.failureCount += 1;
    }
    m.totalTokens += tokens;
    
    if (!success && retryCount === 0) {
      this.recoveryOpportunities += 1;
    }
    if (success && retryCount > 0) {
      this.recoverySuccesses += 1;
      m.recoveryCount += 1;
    }
    
    if (retryCount > 0) {
      m.totalRetries += 1;
    }

    const globalEfficiency = this.recoveryOpportunities === 0 ? 100 : (this.recoverySuccesses / this.recoveryOpportunities) * 100;
    
    this.agents.forEach(a => {
      a.metrics.retryEfficiency = globalEfficiency;
    });

    const alpha = 0.15; 
    m.successRate = (m.successRate * (1 - alpha)) + (success ? 1 : 0) * alpha;
    m.avgConfidence = (m.avgConfidence * (1 - alpha)) + confidence * alpha;
    m.avgLatency = (m.avgLatency * (1 - alpha)) + latency * alpha;
    
    m.successHistory = [...m.successHistory.slice(1), success ? 1 : 0];
    const uptimeMinutes = (Date.now() - this.startTime) / 60000;
    m.throughput = m.totalExecutions / Math.max(0.1, uptimeMinutes);
    
    const score = (m.successRate * 0.7) + (m.avgConfidence * 0.3) - (m.failureCount / Math.max(1, m.totalExecutions) * 0.5);
    agent.metrics.reputationScore = Math.max(0.01, Math.min(1.0, score));
    agent.isDegraded = agent.metrics.reputationScore < 0.4;
  }

  public getAdaptiveMetrics(isRunning: boolean, activeTaskCount: number, isPlanning: boolean): AdaptiveLayerMetrics {
    const executors = this.getAgentsByType(AgentType.EXECUTOR);
    const plannerLoad = isPlanning ? 92 : (isRunning ? 15 : 2);
    const executorScaling = activeTaskCount > executors.length ? activeTaskCount - executors.length : 0;
    const budgetUtilization = Math.min(100, (this.totalTokensUsed / 100000) * 100);

    return {
      plannerLoad,
      executorScaling,
      validatorRecheckFreq: isRunning ? 25 : 5,
      activeTaskCount,
      parallelExecutionCount: isRunning ? activeTaskCount : 0,
      isScalingUp: executorScaling > 0,
      estimatedScalingCost: executorScaling * 0.12,
      budgetUtilization,
      recentDecisions: [...this.decisionHistory]
    };
  }

  public getAllAgents(): AgentMetadata[] {
    return Array.from(this.agents.values());
  }
}
