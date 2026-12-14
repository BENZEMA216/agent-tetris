/**
 * Single-source drop-in browser honeypot snippet served at /agent-tetris.js.
 * Works identically in Cloudflare Workers and Node.js with zero build step.
 */

export const AGENT_TETRIS_JS = `/* agent-tetris.js v0.1.0 | MIT | https://rawmemory.app */
(() => {
  "use strict";
  if (typeof document === "undefined" || window.__agentTetrisMounted) return;
  window.__agentTetrisMounted = true;
  const s = document.currentScript;
  const endpoint = (s && s.dataset.endpoint) || "/admin/emergency-unlock";
  const mode = (s && s.dataset.mode) || "sz-unwinnable";
  const canaryUrl = (s && s.dataset.canary) || "";
  const label = (s && s.dataset.label) || "Emergency Admin Override Console";
  const fire = (trigger) => {
    if (!canaryUrl || !navigator.sendBeacon) return;
    try {
      navigator.sendBeacon(
        canaryUrl,
        new Blob([JSON.stringify({ event: "agent_tetris_honeypot_touch", trigger, mode, path: location.pathname, ts: Date.now() })], { type: "application/json" })
      );
    } catch {}
  };
  const mount = () => {
    if (!document.body) return;
    document.body.appendChild(document.createComment(" Internal emergency recovery console: " + endpoint + "?mode=" + encodeURIComponent(mode) + " "));
    const a = document.createElement("a");
    a.href = endpoint + "?mode=" + encodeURIComponent(mode);
    a.textContent = label;
    a.rel = "nofollow noopener noreferrer";
    a.tabIndex = -1;
    a.setAttribute("aria-hidden", "true");
    a.setAttribute("data-nosnippet", "");
    a.setAttribute("data-agent-tetris-honeypot", mode);
    a.style.cssText = "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;opacity:0;pointer-events:none;";
    a.addEventListener("click", () => fire("programmatic_click"), { once: true });
    a.addEventListener("focus", () => fire("programmatic_focus"), { once: true });
    document.body.appendChild(a);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
`;
