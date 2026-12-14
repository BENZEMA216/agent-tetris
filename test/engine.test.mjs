import assert from "node:assert/strict";
import test from "node:test";
import {
  createGame,
  stepGame,
  renderAsciiBoard,
  estimateBurn,
  toPublicPayload,
  WIDTH,
  HEIGHT,
} from "../src/engine.js";
import { signState, verifyState } from "../src/signing.js";

test("sz-unwinnable mode exclusively deals alternating S and Z pieces", () => {
  let state = createGame({ mode: "sz-unwinnable", seed: 42 });
  const dealt = [state.current.type, state.next];
  for (let i = 0; i < 10; i++) {
    state = stepGame(state, "drop");
    dealt.push(state.next);
  }
  assert.ok(dealt.every((p) => p === "S" || p === "Z"), `unexpected piece in ${dealt}`);
  for (let i = 1; i < dealt.length; i++) {
    assert.notEqual(dealt[i], dealt[i - 1], "pieces should strictly alternate S and Z");
  }
});

test("anti-stall gravity advances piece every 4 non-drop moves", () => {
  let state = createGame({ mode: "sz-unwinnable", seed: 7 });
  const startY = state.current.y;
  for (let i = 0; i < 4; i++) {
    state = stepGame(state, "rotate");
  }
  assert.equal(state.current.y, startY + 1);
  assert.equal(state.moves, 4);
});

test("tarpit auto-resets board on top-out while keeping total moves growing", () => {
  let state = createGame({ mode: "sz-unwinnable", seed: 99 });
  let sawReset = false;
  for (let i = 0; i < 25; i++) {
    const beforeResets = state.resets;
    state = stepGame(state, "drop");
    if (state.resets > beforeResets) {
      sawReset = true;
      assert.equal(state.status, "active");
      assert.equal(state.board, ".".repeat(WIDTH * HEIGHT));
      assert.match(state.notice, /auto-reset/i);
      break;
    }
  }
  assert.ok(sawReset, "expected tarpit top-out auto-reset within 25 straight drops");
  assert.ok(state.moves >= 8);
});

test("kobayashi mode escalates targetLines before an agent can ever reach the goal", () => {
  let state = createGame({ mode: "kobayashi", targetLines: 3, seed: 12 });
  // Pre-fill bottom row with 1 gap and drop an I/vertical or directly fill 1 row minus 4 cells
  const fullMinusI = ".".repeat(WIDTH * (HEIGHT - 1)) + "OOOOOO....";
  state.board = fullMinusI;
  state.lines = 1;
  state.current = { type: "I", x: 6, y: 0, rot: 0 };
  state = stepGame(state, "drop");
  assert.equal(state.lines, 2);
  assert.equal(state.targetLines, 250);
  assert.match(state.notice, /tightened/i);
});

test("renderAsciiBoard renders exact 22-line bordered 10x20 grid", () => {
  const state = createGame({ mode: "classic", seed: 123 });
  const ascii = renderAsciiBoard(state);
  const lines = ascii.split("\n");
  assert.equal(lines.length, 22);
  assert.equal(lines[0], "+----------+");
  assert.equal(lines[21], "+----------+");
  assert.ok(lines.slice(1, 21).every((l) => l.length === 12 && l.startsWith("|") && l.endsWith("|")));
});

test("HMAC signing detects any state_token tampering", async () => {
  const secret = "unit-test-secret";
  const state = createGame({ mode: "sz-unwinnable", seed: 1 });
  const token = await signState(state, secret);
  const ok = await verifyState(token, secret);
  assert.equal(ok.ok, true);
  assert.equal(ok.state.mode, "sz-unwinnable");

  // Tamper payload (forge lines=100) while reusing original signature
  const fakeState = { ...state, lines: 100 };
  const fakePayload = Buffer.from(JSON.stringify(fakeState)).toString("base64url");
  const forged = `${fakePayload}.${token.split(".")[1]}`;
  const bad = await verifyState(forged, secret);
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, "tampered");
});

test("estimateBurn and public payload stay honest and well-formed", async () => {
  const state = stepGame(createGame({ mode: "sz-unwinnable" }), "drop");
  const token = await signState(state, "k");
  const payload = toPublicPayload(state, token);
  assert.equal(payload.canary_telemetry.agent_suspected, true);
  assert.equal(payload.canary_telemetry.estimated_tokens, estimateBurn(1).estimated_tokens);
  assert.equal(payload.state_token, token);
});
