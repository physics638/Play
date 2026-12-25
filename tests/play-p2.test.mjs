import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  logLevel: "silent",
  cacheDir: "node_modules/.vite-p2-tests",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
let qrMod, linkMod, layoutsMod, heavyMod, engineMod;
try {
  [qrMod, linkMod, layoutsMod, heavyMod, engineMod] = await Promise.all([
    "/lib/qr.ts",
    "/lib/puzzles/link.ts",
    "/lib/link-layouts.ts",
    "/lib/heavy13.ts",
    "/lib/table-engine.ts",
  ].map(p => vite.ssrLoadModule(p)));
} finally {
  await vite.close();
}

test("encodeQr produces valid QR matrices with finder and timing patterns across versions", () => {
  const samples = [
    "PLAY",
    "https://play.voyagerootx.workers.dev/?room=HF5KD8&game=color-link",
    "https://play.voyagerootx.workers.dev/?room=AB23CD&game=equation-traffic&utm_source=qr_invite_test_payload_long_url",
  ];
  for (const text of samples) {
    const { size, modules } = qrMod.encodeQr(text);
    assert.equal(modules.length, size * size);
    assert.ok((size - 21) % 4 === 0 && size >= 21 && size <= 57, `unexpected size ${size}`);
    const at = (r, c) => modules[r * size + c];
    for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      for (let d = 0; d < 7; d++) {
        assert.equal(at(r0, c0 + d), true);
        assert.equal(at(r0 + 6, c0 + d), true);
        assert.equal(at(r0 + d, c0), true);
        assert.equal(at(r0 + d, c0 + 6), true);
      }
      assert.equal(at(r0 + 3, c0 + 3), true);
      assert.equal(at(r0 + 1, c0 + 1), false);
    }
    for (let i = 8; i < size - 8; i++) {
      assert.equal(at(6, i), i % 2 === 0);
      assert.equal(at(i, 6), i % 2 === 0);
    }
    assert.equal(at(size - 8, 8), true);
  }
});

test("createLink honors every requested board shape index with valid solutions", () => {
  assert.equal(layoutsMod.linkLayoutNames.length, layoutsMod.linkLayoutCount);
  for (let i = 0; i < layoutsMod.linkLayoutCount; i++) {
    const { problem, solution } = linkMod.createLink(1, i);
    assert.equal(problem.layoutName, layoutsMod.linkLayoutNames[i], `expected shape ${layoutsMod.linkLayoutNames[i]}`);
    assert.equal(linkMod.correctLink(problem, solution), true);
    assert.equal(linkMod.decodeLink(problem, solution).length, problem.pairs.length);
  }
});

test("switchTable switches compatible games from lobby and finished while resetting match state", () => {
  const host = heavyMod.newSeat("방장", "k1");
  const guest = heavyMod.newSeat("손님", "k2");
  const room = { ...heavyMod.makeRoom("TEST23", 2, host), game: "color-link", linkShape: 3 };
  heavyMod.addSeat(room, guest);

  engineMod.switchTable(room, "card-janggi");
  assert.equal(room.game, "card-janggi");
  assert.equal(room.phase, "lobby");
  assert.equal(room.linkShape, undefined);
  assert.equal(room.seats.length, 2);

  assert.throws(() => engineMod.switchTable(room, "heavy13"), /현재 인원/);

  engineMod.startTable(room, Date.now());
  assert.equal(room.phase, "choose");
  assert.throws(() => engineMod.switchTable(room, "color-link"), /대기실이나 게임 종료 후/);

  room.phase = "finished";
  room.seats[0].score = 5;
  engineMod.switchTable(room, "color-link", { linkShape: 0 });
  assert.equal(room.game, "color-link");
  assert.equal(room.phase, "lobby");
  assert.equal(room.linkShape, 0);
  assert.equal(room.seats[0].score, 0);
  assert.equal(room.versus, undefined);
  assert.equal(room.round, 0);
});
