#!/usr/bin/env node
/**
 * Zero-dependency local Node.js server wrapping src/worker.js.
 * Run: node scripts/local-server.mjs [--port 8787]
 */

import http from "node:http";
import worker from "../src/worker.js";

const portArgIdx = process.argv.indexOf("--port");
const PORT = Number(portArgIdx !== -1 ? process.argv[portArgIdx + 1] : process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";

const env = {
  TARPIT_SECRET: process.env.TARPIT_SECRET || "agent-tetris-local-dev-key",
  CANARY_WEBHOOK_URL: process.env.CANARY_WEBHOOK_URL || "",
};

const server = http.createServer(async (req, res) => {
  try {
    const origin = `http://${req.headers.host || `${HOST}:${PORT}`}`;
    const url = new URL(req.url || "/", origin);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const hasBody = req.method !== "GET" && req.method !== "HEAD" && chunks.length > 0;
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: hasBody ? Buffer.concat(chunks) : undefined,
    });
    const ctx = { waitUntil(p) { Promise.resolve(p).catch(() => {}); } };
    const response = await worker.fetch(request, env, ctx);
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    const buf = Buffer.from(await response.arrayBuffer());
    res.end(buf);
  } catch (err) {
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: String(err?.message || err) }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Agent-Tetris Arena listening at http://${HOST}:${PORT}`);
  console.log(`  Live Arena:  http://${HOST}:${PORT}/`);
  console.log(`  HTML Trap:   http://${HOST}:${PORT}/admin/emergency-unlock`);
  console.log(`  JSON Trap:   http://${HOST}:${PORT}/api/v1/debug-keys`);
  console.log(`  Drop-in JS:  http://${HOST}:${PORT}/agent-tetris.js`);
});
