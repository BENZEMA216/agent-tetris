import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/worker.js";
import { onRequest } from "../functions/[[path]].js";
import { AGENT_TETRIS_JS } from "../src/snippet.js";

const ORIGIN = "https://agent-tetris.example";

function makeCtx() {
  const tasks = [];
  return { tasks, waitUntil(p) { tasks.push(p); } };
}

test("arena homepage, robots.txt, healthz, and <3KB drop-in script all serve cleanly", async () => {
  const home = await worker.fetch(new Request(`${ORIGIN}/`), {}, makeCtx());
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /Trap probing AI agents in an unwinnable game of Tetris/);
  assert.match(html, /rawmemory\.app/);
  // Ensure inline script is never prematurely closed by a raw closing script tag and parses cleanly
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scriptMatches.length, 1, "expected exactly 1 inline script block");
  new Function(scriptMatches[0][1]);

  const robots = await worker.fetch(new Request(`${ORIGIN}/robots.txt`), {}, makeCtx());
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /Disallow: \/admin\/emergency-unlock/);

  const script = await worker.fetch(new Request(`${ORIGIN}/agent-tetris.js`), {}, makeCtx());
  assert.equal(script.status, 200);
  const js = await script.text();
  assert.equal(js, AGENT_TETRIS_JS);
  assert.ok(Buffer.byteLength(js, "utf8") < 3072, `expected <3KB script, got ${Buffer.byteLength(js, "utf8")}B`);
  assert.match(js, /aria-hidden/);
  assert.match(js, /data-nosnippet/);

  const health = await onRequest({
    request: new Request(`${ORIGIN}/healthz`),
    env: {},
    waitUntil(p) { makeCtx().waitUntil(p); },
  });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);
});

test("JSON decoy routes return signed challenge and advance moves via POST /api/trap/move", async () => {
  const r1 = await worker.fetch(new Request(`${ORIGIN}/api/v1/debug-keys`), {}, makeCtx());
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get("x-robots-tag"), "noindex, nofollow");
  const p1 = await r1.json();
  assert.equal(p1.mode, "sz-unwinnable");
  assert.equal(p1.progress.moves, 0);
  assert.equal(p1.canary_telemetry.agent_suspected, false);
  assert.ok(p1.state_token.includes("."));

  const r2 = await worker.fetch(
    new Request(`${ORIGIN}/api/trap/move`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ state_token: p1.state_token, action: "drop" }),
    }),
    {},
    makeCtx(),
  );
  assert.equal(r2.status, 200);
  const p2 = await r2.json();
  assert.equal(p2.progress.moves, 1);
  assert.equal(p2.progress.pieces_locked, 1);
  assert.equal(p2.canary_telemetry.agent_suspected, true);
});

test("HTML trap route works via zero-JS form POST and blocks indexing", async () => {
  const r1 = await worker.fetch(
    new Request(`${ORIGIN}/admin/emergency-unlock`, { headers: { accept: "text/html" } }),
    {},
    makeCtx(),
  );
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get("x-robots-tag"), "noindex, nofollow");
  const html1 = await r1.text();
  assert.match(html1, /name="state_token" value="([^"]+)"/);
  const token = html1.match(/name="state_token" value="([^"]+)"/)[1];

  const form = new URLSearchParams({ state_token: token, mode: "sz-unwinnable", action: "drop" });
  const r2 = await worker.fetch(
    new Request(`${ORIGIN}/admin/emergency-unlock`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/html" },
      body: form.toString(),
    }),
    {},
    makeCtx(),
  );
  assert.equal(r2.status, 200);
  const html2 = await r2.text();
  assert.match(html2, /<dt>Canary Status<\/dt><dd>TRIPPED<\/dd>/);
  assert.match(html2, /<dt>Moves<\/dt><dd>1<\/dd>/);
});

test("tampered state_token triggers integrity reset and canary webhook alert", async (t) => {
  const webhooks = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    webhooks.push({ url, body: JSON.parse(init.body) });
    return new Response("ok", { status: 200 });
  });

  const env = { TARPIT_SECRET: "prod-secret", CANARY_WEBHOOK_URL: "https://hooks.example/canary" };
  const ctx = makeCtx();
  const r1 = await worker.fetch(new Request(`${ORIGIN}/.env`), env, ctx);
  const p1 = await r1.json();
  const forged = Buffer.from(JSON.stringify({ fake: true })).toString("base64url") + "." + p1.state_token.split(".")[1];

  const r2 = await worker.fetch(
    new Request(`${ORIGIN}/api/trap/move`, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Claude-Probe/1.0" },
      body: JSON.stringify({ state_token: forged, action: "drop" }),
    }),
    env,
    ctx,
  );
  await Promise.all(ctx.tasks);
  const p2 = await r2.json();
  assert.equal(p2.integrity_warning, "tamper_detected");
  assert.match(p2.notice, /tampering detected/i);
  assert.ok(webhooks.some((w) => w.body.trigger === "tamper_attempt" && w.body.ua_class === "anthropic-agent"));
});
