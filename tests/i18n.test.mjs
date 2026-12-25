import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createServer } from "vite";
import { H, HARBOR_LANGS, LANG_NATIVE } from "../lib/harbor/i18n.mjs";
import { parse } from "../lib/harbor/engine.mjs";

const vite = await createServer({
  configFile: false,
  logLevel: "silent",
  cacheDir: "node_modules/.vite-i18n-tests",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
let i18n, lobbyMod;
try {
  [i18n, lobbyMod] = await Promise.all([
    vite.ssrLoadModule("/lib/i18n.ts"),
    vite.ssrLoadModule("/lib/lobby-catalog.ts"),
  ]);
} finally {
  await vite.close();
}

test("supported languages are strictly ko, en, ja, zh in both PLAY and Harbor", () => {
  assert.deepEqual([...i18n.LANGS], ["ko", "en", "ja", "zh"]);
  assert.deepEqual([...HARBOR_LANGS], ["ko", "en", "ja", "zh"]);
  for (const code of i18n.LANGS) {
    assert.ok(i18n.LANG_META[code]?.native);
    assert.ok(LANG_NATIVE[code]);
    assert.ok(i18n.UI[code]?.settings);
    assert.ok(i18n.UI[code]?.language);
  }
});

test("every PLAY lobby game, original game, and link shape is translated in all 4 languages", () => {
  for (const lang of i18n.LANGS) {
    for (const id of lobbyMod.LOBBY_GAME_IDS) {
      const c = i18n.gameCopy(id, lang);
      assert.ok(c.name && c.name.length > 0, `Missing name for ${id} (${lang})`);
      assert.ok(c.genre && c.genre.length > 0, `Missing genre for ${id} (${lang})`);
      assert.ok(c.guide && c.guide.length > 0, `Missing guide for ${id} (${lang})`);
    }
    const harbor = i18n.originalCopy("harbor", lang);
    assert.ok(harbor.name && harbor.summary && harbor.modes.length === 2, `Missing harbor copy (${lang})`);
    assert.equal(i18n.LINK_SHAPE_NAMES[lang].length, 10);
  }
});

test("Harbor i18n dictionaries cover all tiles, tasks, and ship types in 4 languages", () => {
  const tileKeys = Object.keys(H.ko.tileInfo);
  const taskKeys = Object.keys(H.ko.tasks);
  const shipKeys = Object.keys(H.ko.shiptype);
  assert.equal(tileKeys.length, 21);
  assert.equal(taskKeys.length, 21);
  assert.equal(shipKeys.length, 5);
  for (const lang of HARBOR_LANGS) {
    assert.deepEqual(Object.keys(H[lang].tileInfo).sort(), tileKeys.sort());
    assert.deepEqual(Object.keys(H[lang].tasks).sort(), taskKeys.sort());
    assert.deepEqual(Object.keys(H[lang].shiptype).sort(), shipKeys.sort());
  }
});

test("Harbor goal parser accepts Korean, English, Japanese, and Chinese input", () => {
  const charts = JSON.parse(readFileSync(new URL("../public/harbor/multi.json", import.meta.url), "utf8"));
  const board = charts[0];
  const ko = parse(board, "A선 B2 정박");
  const en = parse(board, "Ship A to B2");
  const ja = parse(board, "A船 B2 停泊");
  const zh = parse(board, "A船停靠B2");
  assert.deepEqual(en, ko);
  assert.deepEqual(ja, ko);
  assert.deepEqual(zh, ko);
});
