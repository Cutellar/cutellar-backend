import { Response } from "express";
import { EventEmitter } from "events";

export interface SSEEvent {
  type: string;
  data: unknown;
  timestamp: number;
}

class SSEManager extends EventEmitter {
  private clients: Map<string, Response> = new Map();

  constructor() {
    super();
    this.setMaxListeners(100);
  }

  addClient(id: string, res: Response): void {
    this.clients.set(id, res);

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    res.write(`data: ${JSON.stringify({ type: "connected", timestamp: Date.now() })}\n\n`);

    const heartbeat = setInterval(() => {
      if (this.clients.has(id)) {
        res.write(`:heartbeat\n\n`);
      }
    }, 30000);

    res.on("close", () => {
      clearInterval(heartbeat);
      this.clients.delete(id);
    });

    this.on("event", (event: SSEEvent) => {
      if (this.clients.has(id)) {
        const res = this.clients.get(id)!;
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    });
  }

  broadcast(type: string, data: unknown): void {
    const event: SSEEvent = {
      type,
      data,
      timestamp: Date.now(),
    };
    this.emit("event", event);
  }

  getClientCount(): number {
    return this.clients.size;
  }

  removeClient(id: string): void {
    const res = this.clients.get(id);
    if (res) {
      res.end();
      this.clients.delete(id);
    }
  }
}

export const sseManager = new SSEManager();
