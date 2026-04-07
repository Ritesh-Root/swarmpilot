import { Hono } from "hono";
import { cors } from "hono/cors";
import { analysisRouter } from "./routes/analysis.js";
import { researchRouter } from "./routes/research.js";
import { swarmRouter } from "./routes/swarm.js";
import { addClient, removeClient, getClientCount } from "./ws.js";

const app = new Hono();

// ─── Middleware ───────────────────────────────────────────────

app.use(
  "/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

// ─── Health Check ─────────────────────────────────────────────

app.get("/api/health", (c) =>
  c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    wsClients: getClientCount(),
  })
);

// ─── Route Groups ─────────────────────────────────────────────

app.route("/api/analysis", analysisRouter);
app.route("/api/research", researchRouter);
app.route("/api/swarm", swarmRouter);

// ─── 404 Fallback ─────────────────────────────────────────────

app.notFound((c) => c.json({ error: "Not found" }, 404));

// ─── Error Handler ────────────────────────────────────────────

app.onError((err, c) => {
  console.error("[api] Unhandled error:", err);
  return c.json({ error: "Internal server error" }, 500);
});

// ─── Bun Server with WebSocket ────────────────────────────────

const PORT = parseInt(process.env.PORT ?? "3001", 10);

export default {
  port: PORT,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fetch(req: Request, server: any) {
    // Upgrade WebSocket connections at /ws
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req);
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    return app.fetch(req, { server });
  },
  websocket: {
    open(ws: import("bun").ServerWebSocket<unknown>) {
      addClient(ws);
      ws.send(
        JSON.stringify({
          type: "connected",
          data: { message: "SwarmPilot WebSocket connected" },
          timestamp: new Date().toISOString(),
        })
      );
    },
    message(ws: import("bun").ServerWebSocket<unknown>, message: string | Buffer) {
      // Handle ping from client
      try {
        const msg = JSON.parse(message.toString());
        if (msg.type === "ping") {
          ws.send(JSON.stringify({ type: "pong", timestamp: new Date().toISOString() }));
        }
      } catch {
        // Ignore malformed messages
      }
    },
    close(ws: import("bun").ServerWebSocket<unknown>) {
      removeClient(ws);
    },
    error(ws: import("bun").ServerWebSocket<unknown>, error: Error) {
      console.error("[WS] Socket error:", error.message);
      removeClient(ws);
    },
  },
};

console.log(`SwarmPilot API running on http://localhost:${PORT}`);
console.log(`WebSocket available at ws://localhost:${PORT}/ws`);
