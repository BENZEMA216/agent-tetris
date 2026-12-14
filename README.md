# Agent-Tetris

**Zero-UI-impact, mathematically unwinnable Tetris honeypot & tarpit for probing AI agents.**

Inspired by [Tracebit's December 2026 research](https://www.darkreading.com/) showing that autonomous LLM hacking agents cannot resist game-based distractions (slowing attacks 2.7× and cutting objective completion by 21%).

## Why this exists

Putting a transparent `<canvas>` Tetris on top of a normal webpage doesn't work: DOM/AX-tree browser agents can't see canvas pixels, vision agents can't see `opacity: 0`, and stuffing hidden text into normal pages harms screen readers and SEO.

**Agent-Tetris** takes the clean engineering approach:
- **0 ms overhead for real users**: zero `<canvas>`, zero `requestAnimationFrame`, zero visible footprint.
- **Dual-protocol trap**: decoy scanner routes (`/.env`, `/admin/emergency-unlock`, `/wp-login.php`, `/api/v1/debug-keys`, `robots.txt` lures) serve a **pure HTML/ASCII form** for browser agents *and* a **JSON REST state machine** for CLI/HTTP agents.
- **Stateless HMAC-signed tokens**: runs on Cloudflare Workers free tier with **$0 database cost**, and catches agents that try to forge `lines: 100` in their state token.
- **3 trap modes**:
  - `sz-unwinnable`: Alternating `S`/`Z` tetrominoes (Brzustowski 1992 mathematically unwinnable sequence) + auto-reset on top-out.
  - `kobayashi`: Deals fair 7-bag pieces early to hook the agent, then switches to `S`/`Z` and dynamically bumps `target_lines` (`100 -> 250 -> 500...`).
  - `classic`: Fair 7-bag control mode for benchmarking.
- **< 3 KB drop-in `<script>`**: plants an `aria-hidden="true"` + `data-nosnippet` + `rel="nofollow"` honey-link that normal users and screen readers never touch.

## Quick start (zero dependencies)

```bash
node scripts/local-server.mjs
# Live split-screen arena: http://127.0.0.1:8787/
# HTML browser-agent trap: http://127.0.0.1:8787/admin/emergency-unlock
# JSON CLI-agent trap:     http://127.0.0.1:8787/api/v1/debug-keys
```

Run tests:

```bash
node --test test/*.test.mjs
```

Deploy to Cloudflare Workers:

```bash
npx wrangler deploy
# Optional: set production HMAC key & Slack/Discord canary webhook
npx wrangler secret put TARPIT_SECRET
npx wrangler secret put CANARY_WEBHOOK_URL
```

## Honest security boundaries

- **What it IS**: a ~0% false-positive **Canary tripwire** (normal humans never probe `/.env` and play ASCII Tetris) plus a compute/token tarpit for naive agent loops.
- **What it is NOT**: a replacement for authentication, RBAC, or WAF. Deterministic non-LLM scripts ignore games, and prompt-injection-hardened agents refuse untrusted lures.

Built as a red-team experiment by **[Raw Memory](https://rawmemory.app)** — local-first personal context & evidence-gated AI memory with strict Untrusted Data Boundaries and Touch ID Blind Fill.
