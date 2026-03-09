import { config } from "dotenv";
config({ path: ".env.local" });
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { Orchestrator } from "./server/orchestrator.js";
import { AgentRegistry } from "./server/registry.js";
import { WebSocketServer } from "ws";
import http from "http";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = 3000;

  app.use(express.json());

  const orchestrator = new Orchestrator();
  const registry = AgentRegistry.getInstance();
  const activeSockets = new Map<string, any>();

  let systemIsRunning = false;
  let systemIsPlanning = false;
  let systemActiveTasks = 0;

  // Periodic system pulse for metrics and scaling
  setInterval(() => {
    registry.pulse(systemActiveTasks, systemIsPlanning); 
  }, 1000);

  // WebSocket connection for real-time updates
  wss.on("connection", (ws) => {
    const socketId = Math.random().toString(36).substring(2, 11);
    activeSockets.set(socketId, ws);
    console.log(`ASOM Engine [Network]: Client connected (${socketId}).`);
    
    ws.send(JSON.stringify({ type: "CONNECTED", socketId }));

    ws.on("close", () => {
      activeSockets.delete(socketId);
    });
  });

  /**
   * GET /api/system/metrics
   * Returns real-time adaptive metrics from the agent registry.
   */
  app.get("/api/system/metrics", (req, res) => {
    res.json(registry.getAdaptiveMetrics(systemIsRunning, systemActiveTasks, systemIsPlanning));
  });

  /**
   * POST /workflow/execute
   * Initiates a multi-agent workflow for a given goal.
   * Streams telemetry via WebSocket if socketId is provided.
   */
  app.post("/workflow/execute", async (req, res) => {
    const { goal, socketId } = req.body;
    if (!goal) return res.status(400).json({ error: "Goal is required" });

    const ws = socketId ? activeSockets.get(socketId) : null;

    systemIsRunning = true;
    systemIsPlanning = true;
    systemActiveTasks = 1;

    try {
      const result = await orchestrator.executeWorkflow(
        goal,
        (trace) => {
          if (trace.status === "RUNNING") {
            systemActiveTasks = (trace.taskIndex !== undefined) ? trace.taskIndex + 1 : 1;
            systemIsPlanning = trace.taskType === "PLANNING";
          }
          ws?.send(JSON.stringify({ type: "STEP", trace }));
        },
        (event) => {
          if (event.type === "STATE_CHANGE" && event.newState) {
             systemIsPlanning = event.newState === "PLANNING" || event.newState === "DECOMPOSING";
          }
          ws?.send(JSON.stringify({ type: "EVENT", event }));
        }
      );
      res.json(result);
    } catch (error: any) {
      console.error("Workflow Execution Error:", error);
      res.status(500).json({ error: error.message });
    } finally {
      systemIsRunning = false;
      systemIsPlanning = false;
      systemActiveTasks = 0;
    }
  });

  /**
   * GET /api/system/agents
   * Returns the list of all active agents and their real performance metrics.
   */
  app.get("/api/system/agents", (req, res) => {
    res.json(registry.getAllAgents());
  });

  /**
   * POST /api/system/agents
   * Registers a new agent node in the framework.
   */
  app.post("/api/system/agents", (req, res) => {
    const { agent } = req.body;
    if (!agent) return res.status(400).json({ error: "Agent data is required" });
    registry.addAgent(agent);
    res.json({ status: "ok" });
  });

  /**
   * GET /benchmark/tasks
   * Returns the suite of 500 structured engineering tasks.
   */
  app.get("/benchmark/tasks", async (req, res) => {
    try {
      const filePath = path.resolve(process.cwd(), "benchmarks.json");
      console.log(`ASOM Engine [Storage]: Loading tasks from ${filePath}`);
      const data = await fs.promises.readFile(filePath, "utf-8");
      res.json(JSON.parse(data));
    } catch (error: any) {
      console.error("Failed to load benchmarks:", error);
      res.status(500).json({ error: `Failed to load benchmarks: ${error.message}` });
    }
  });

  /**
   * POST /benchmark/run
   * Executes a set of benchmark tasks through the full orchestration pipeline.
   * Returns aggregated performance and reliability metrics.
   */
  app.post("/benchmark/run", async (req, res) => {
    const { benchmarkIds } = req.body;
    if (!benchmarkIds || !Array.isArray(benchmarkIds)) {
      return res.status(400).json({ error: "benchmarkIds array is required" });
    }

    console.log(`ASOM Engine [Benchmark]: Received run request for ${benchmarkIds.length} tasks.`);

    try {
      const filePath = path.resolve(process.cwd(), "benchmarks.json");
      const data = await fs.promises.readFile(filePath, "utf-8");
      const allBenchmarks = JSON.parse(data);
      const selected = allBenchmarks.filter((b: any) => benchmarkIds.includes(b.id));

      if (selected.length === 0) {
        return res.status(400).json({ error: "No valid benchmarks found for provided IDs" });
      }

      const benchmarkResult = await orchestrator.runBenchmark(selected);
      res.json(benchmarkResult);
    } catch (error: any) {
      console.error("Benchmark execution failed:", error);
      res.status(500).json({ error: `Benchmark execution failed: ${error.message}` });
    }
  });

  app.post("/api/llm/generate", async (req, res) => {
    const { model, messages, response_format, max_tokens } = req.body;
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return res.status(500).json({ error: "OPENROUTER_API_KEY is not set in the environment." });
    }

    try {
      // Use the internal runAgentPrompt logic but adapted for arbitrary messages
      // We'll define a local version of executeWithRetry for this endpoint if needed, 
      // or just use the one from llm.ts if we export it.
      // For now, let's just make it robust here.
      
      const body: any = {
        model: model || "openai/gpt-4o-mini",
        messages,
        max_tokens: max_tokens || 1024
      };

      if (response_format) {
        body.response_format = response_format;
      }

      const executeRequest = async () => {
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

        return await response.json();
      };

      // Simple retry logic for this specific endpoint
      let lastErr;
      for (let i = 0; i < 3; i++) {
        try {
          const data = await executeRequest();
          return res.json(data);
        } catch (err: any) {
          lastErr = err;
          const isTransient = err.message.includes('429') || err.message.includes('503') || err.message.includes('502') || err.message.includes('504');
          if (isTransient && i < 2) {
            await new Promise(r => setTimeout(r, 1000 * (i + 1)));
            continue;
          }
          break;
        }
      }
      
      res.status(500).json({ error: lastErr.message });
    } catch (error: any) {
      console.error("OpenRouter API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
