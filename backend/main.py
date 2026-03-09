
from fastapi import FastAPI, HTTPException, Depends
from typing import List, Optional
from pydantic import BaseModel
import uvicorn
import time
import uuid

# Internal modules (skeletons provided in other files)
from .models import WorkflowRequest, WorkflowResponse, ExecutionTrace
from .orchestrator import Orchestrator

app = FastAPI(title="ASOM Framework API", version="1.0.0")

# Singleton orchestrator instance
orchestrator = Orchestrator()

@app.post("/workflow/execute", response_model=WorkflowResponse)
async def execute_workflow(request: WorkflowRequest):
    """
    Triggers an autonomous multi-agent workflow execution.
    The orchestrator performs decomposition, selection, and arbitration.
    """
    try:
        start_time = time.time()
        result = await orchestrator.execute(request.goal)
        latency = (time.time() - start_time) * 1000
        
        return WorkflowResponse(
            workflow_id=str(uuid.uuid4()),
            goal=request.goal,
            output=result["final_output"],
            traces=result["traces"],
            strategy=result["strategy"],
            total_latency_ms=latency,
            success=result["success"]
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/system/agents")
async def get_agent_registry():
    """Returns the current reputation matrix and state for all registered agents."""
    return orchestrator.registry.get_all_metrics()

@app.get("/system/stats")
async def get_system_stats():
    """Returns meta-orchestration metrics and convergence trends."""
    return orchestrator.get_meta_stats()

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
