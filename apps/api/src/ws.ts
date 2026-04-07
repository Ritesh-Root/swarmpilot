import type { ServerWebSocket } from "bun";
import type { WsEvent } from "@swarmpilot/shared";
import { WS_HEARTBEAT_INTERVAL_MS } from "@swarmpilot/shared";

// ─── WebSocket Client Set ────────────────────────────────────

const clients = new Set<ServerWebSocket<unknown>>();

export function addClient(ws: ServerWebSocket<unknown>): void {
  clients.add(ws);
  console.log(`[WS] Client connected. Total: ${clients.size}`);
}

export function removeClient(ws: ServerWebSocket<unknown>): void {
  clients.delete(ws);
  console.log(`[WS] Client disconnected. Total: ${clients.size}`);
}

export function broadcast(event: WsEvent): void {
  const payload = JSON.stringify(event);
  let dropped = 0;
  for (const client of clients) {
    try {
      client.send(payload);
    } catch {
      clients.delete(client);
      dropped++;
    }
  }
  if (dropped > 0) {
    console.warn(`[WS] Dropped ${dropped} stale client(s).`);
  }
}

export function getClientCount(): number {
  return clients.size;
}

// ─── Heartbeat ───────────────────────────────────────────────

setInterval(() => {
  const ping = JSON.stringify({ type: "ping", timestamp: new Date().toISOString() });
  for (const client of clients) {
    try {
      client.send(ping);
    } catch {
      clients.delete(client);
    }
  }
}, WS_HEARTBEAT_INTERVAL_MS);
