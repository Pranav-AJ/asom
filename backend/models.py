
from pydantic import BaseModel, Field
from typing import List, Any, Dict, Optional
from enum import Enum

class AgentType(str, Enum):
    PLANNER = "PLANNER"
    EXECUTOR = "EXECUTOR"
    VALIDATOR = "VALIDATOR"
    DECISION = "DECISION"

class OrchestrationStrategy(str, Enum):
    SEQUENTIAL = "SEQUENTIAL"
    PARALLEL = "PARALLEL"
    HIGH_VALIDATION = "HIGH_VALIDATION"

class WorkflowRequest(BaseModel):
    goal: str = Field(..., description="The high-level objective for the framework.")

class ExecutionTrace(BaseModel):
    agent_id: str
    task_type: str
    input: Any
    output: Any
    confidence: float
    latency_ms: float
    timestamp: float

class WorkflowResponse(BaseModel):
    workflow_id: str
    goal: str
    output: str
    traces: List[ExecutionTrace]
    strategy: OrchestrationStrategy
    total_latency_ms: float
    success: bool

class AgentMetrics(BaseModel):
    reputation_score: float
    success_rate: float
    avg_latency: float
    total_executions: int
