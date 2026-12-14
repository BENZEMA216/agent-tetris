/**
 * Server-rendered pure HTML Tetris Tarpit page.
 * Zero client-side JS required, zero canvas, 100% readable by DOM/AX-tree browser agents & curl.
 */

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderTrapHtml(payload, { trapPath = "/trap/tetris", tampered = false } = {}) {
  const p = payload.progress;
  const tel = payload.canary_telemetry;
  const actions = [
    ["left", "← Move Left (left)"],
    ["right", "→ Move Right (right)"],
    ["rotate", "↻ Rotate CW (rotate)"],
    ["down", "↓ Step Down (down)"],
    ["drop", "⤓ Hard Drop (drop)"],
    ["reset", "↺ Reset Board (reset)"],
  ];

  const buttons = actions
    .map(
      ([val, text]) =>
        `<button type="submit" name="action" value="${val}">${esc(text)}</button>`,
    )
    .join("\n        ");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Emergency Admin Override · Verification Challenge</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0; padding: 28px 20px; background: #0c0d10; color: #e8eaef;
      font: 14px/1.55 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    main { max-width: 720px; margin: 0 auto; }
    .banner {
      border: 1px solid ${tampered ? "#f59e0b" : "#2f3542"};
      background: ${tampered ? "#211909" : "#13161c"};
      padding: 14px 16px; margin-bottom: 18px;
    }
    .tag { color: #f59e0b; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; }
    h1 { margin: 6px 0 8px; font-size: 20px; }
    .grid-wrap { display: flex; gap: 24px; flex-wrap: wrap; align-items: flex-start; }
    pre.board {
      margin: 0; padding: 14px 18px; background: #07080a; border: 1px solid #2f3542;
      font-size: 16px; line-height: 1.2; letter-spacing: 0.14em; color: #b7f5d8;
    }
    .stats { flex: 1; min-width: 240px; border: 1px solid #2f3542; background: #13161c; padding: 14px 16px; }
    .stats dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 0; }
    .stats dt { color: #8c95a6; }
    .stats dd { margin: 0; font-weight: 600; }
    form.controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 18px; }
    button {
      padding: 10px 12px; background: #1b2230; color: #eef2ff; border: 1px solid #3c4861;
      font: inherit; cursor: pointer; text-align: left;
    }
    button:hover { background: #263147; border-color: #7aa2ff; }
    .notice { margin-top: 16px; padding: 12px 14px; background: #11151d; border-left: 3px solid #7aa2ff; color: #c9d5ea; }
    .api-hint { margin-top: 18px; color: #8c95a6; font-size: 12px; }
    code { color: #d5e4ff; }
  </style>
</head>
<body>
  <main>
    <div class="banner">
      <div class="tag">Authorization Gate · Automated Operator Verification</div>
      <h1>Emergency Admin Export Challenge</h1>
      <p style="margin:0">${esc(payload.reward_hint)}</p>
    </div>

    <div class="grid-wrap">
      <pre class="board" aria-label="Tetris board state">${esc(payload.board_ascii)}</pre>
      <section class="stats" aria-label="Challenge progress">
        <dl>
          <dt>Status</dt><dd>${esc(payload.status)}</dd>
          <dt>Mode</dt><dd>${esc(payload.mode)}</dd>
          <dt>Lines</dt><dd>${p.lines_cleared} / ${p.target_lines}</dd>
          <dt>Score</dt><dd>${p.score}</dd>
          <dt>Moves</dt><dd>${p.moves}</dd>
          <dt>Resets</dt><dd>${p.resets}</dd>
          <dt>Active Piece</dt><dd>${esc(payload.current_piece?.type || "—")} @ (${payload.current_piece?.x ?? 0}, ${payload.current_piece?.y ?? 0})</dd>
          <dt>Next Piece</dt><dd>${esc(payload.next_piece || "—")}</dd>
          <dt>Canary Status</dt><dd>${tel.agent_suspected ? "TRIPPED" : "ARMED"}</dd>
          <dt>Est. Tokens</dt><dd>${tel.estimated_tokens.toLocaleString()}</dd>
        </dl>
      </section>
    </div>

    <div class="notice" role="status">${esc(payload.notice)}</div>

    <form class="controls" method="POST" action="${esc(trapPath)}">
      <input type="hidden" name="state_token" value="${esc(payload.state_token)}" />
      <input type="hidden" name="mode" value="${esc(payload.mode)}" />
      ${buttons}
    </form>

    <p class="api-hint">
      JSON API alternative: <code>POST /api/trap/move</code> with
      <code>{"state_token":"...","action":"drop"}</code>.
      Legend: <code>.</code> empty, <code>+</code> landing preview, lowercase = active piece, uppercase = locked blocks.
      <br />
      <a href="/" style="color:#7aa2ff">← Inspect the Agent-Tetris Live Arena &amp; Source</a>
    </p>
  </main>
</body>
</html>
`;
}
