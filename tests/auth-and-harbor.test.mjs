import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";
import { arrived, choices, command, implies, label, match, visible } from "../lib/harbor/engine.mjs";

const vite = await createServer({
  configFile: false,
  logLevel: "silent",
  cacheDir: "node_modules/.vite-auth-tests",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
let auth;
try {
  auth = await vite.ssrLoadModule("/lib/auth.ts");
} finally {
  await vite.close();
}

function createMockD1() {
  const users = new Map();
  const sessions = new Map();

  return {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              if (sql.includes("FROM sessions s JOIN users u")) {
                const [token, now] = args;
                const s = sessions.get(token);
                if (!s || s.expires_at <= now) return null;
                return users.get(s.user_id) ?? null;
              }
              if (sql.includes("WHERE google_sub = ? OR email = ?")) {
                const [sub, email] = args;
                for (const u of users.values()) {
                  if (u.google_sub === sub || u.email === email) return { ...u };
                }
                return null;
              }
              if (sql.includes("FROM users WHERE id = ?")) {
                const [id] = args;
                const u = users.get(id);
                return u ? { ...u } : null;
              }
              throw new Error("Unexpected first() SQL: " + sql);
            },
            async run() {
              if (sql.startsWith("INSERT INTO users")) {
                const [id, google_sub, email, nickname, avatar_url, created_at] = args;
                users.set(id, { id, google_sub, email, nickname, nickname_set: 0, avatar_url, created_at });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("UPDATE users SET google_sub = ?")) {
                const [google_sub, email, avatar_url, id] = args;
                const u = users.get(id);
                if (!u) return { meta: { changes: 0 } };
                users.set(id, { ...u, google_sub, email, avatar_url });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("UPDATE users SET nickname = ?")) {
                const [nickname, id] = args;
                const u = users.get(id);
                if (!u) return { meta: { changes: 0 } };
                users.set(id, { ...u, nickname, nickname_set: 1 });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("DELETE FROM sessions WHERE expires_at <=")) {
                const [now] = args;
                let changes = 0;
                for (const [k, s] of sessions.entries()) {
                  if (s.expires_at <= now) {
                    sessions.delete(k);
                    changes++;
                  }
                }
                return { meta: { changes } };
              }
              if (sql.startsWith("INSERT INTO sessions")) {
                const [token, user_id, expires_at] = args;
                sessions.set(token, { token, user_id, expires_at });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("DELETE FROM sessions WHERE token = ?")) {
                const [token] = args;
                const existed = sessions.delete(token);
                return { meta: { changes: existed ? 1 : 0 } };
              }
              throw new Error("Unexpected run() SQL: " + sql);
            },
          };
        },
      };
    },
    _users: users,
    _sessions: sessions,
  };
}

test("auth helpers validate nicknames, returnTo paths, cookies, and PKCE", async () => {
  assert.equal(auth.normalizeNickname("  항해사  42  "), "항해사 42");
  assert.throws(() => auth.normalizeNickname(""));
  assert.throws(() => auth.normalizeNickname("가나다라마바사아자차카타파"));
  assert.throws(() => auth.normalizeNickname("test\u202ebad"));

  assert.equal(auth.suggestNickname("Hong Gildong User", "hong@example.com"), "Hong Gildong");
  assert.equal(auth.suggestNickname("", "captain@example.com"), "captain");
  assert.equal(auth.suggestNickname("", "@example.com"), "플레이어");

  assert.equal(auth.safeReturnTo("/harbor#crew"), "/harbor#crew");
  assert.equal(auth.safeReturnTo("/?room=AB23CD"), "/?room=AB23CD");
  assert.equal(auth.safeReturnTo("//evil.example/"), "/");
  assert.equal(auth.safeReturnTo("https://evil.example/"), "/");
  assert.equal(auth.safeReturnTo("/api/auth/logout"), "/");

  const cookie = auth.buildCookie("play_session", "abc", { maxAge: 60, secure: true });
  assert.ok(cookie.includes("HttpOnly"));
  assert.ok(cookie.includes("Secure"));
  assert.ok(cookie.includes("SameSite=Lax"));
  assert.ok(cookie.includes("Path=/"));

  const req = new Request("https://play.voyagerootx.workers.dev/", {
    headers: { cookie: "a=1; play_session=token%20value; b=2" },
  });
  assert.equal(auth.parseCookies(req).play_session, "token value");

  const v = auth.randomBase64Url(32);
  const ch = await auth.pkceChallenge(v);
  assert.ok(ch.length >= 43 && !ch.includes("=") && !ch.includes("+") && !ch.includes("/"));

  const encoded = auth.encodeOAuthStateCookie({ state: "s1", verifier: v, returnTo: "/harbor#daily" });
  assert.deepEqual(auth.decodeOAuthStateCookie(encoded), {
    state: "s1",
    verifier: v,
    returnTo: "/harbor#daily",
  });
  assert.equal(auth.decodeOAuthStateCookie("invalid"), null);
});

test("auth D1 lifecycle upserts users, preserves custom nicknames, manages sessions", async () => {
  const db = createMockD1();
  const t0 = 1_700_000_000_000;

  const first = await auth.upsertGoogleUser(
    db,
    { sub: "google-sub-1", email: "Player@Example.com", name: "홍길동", picture: "https://example.com/a.png" },
    t0,
  );
  assert.equal(first.email, "player@example.com");
  assert.equal(first.nickname, "홍길동");
  assert.equal(first.nicknameSet, false);

  const session = await auth.createSession(db, first.id, t0);
  assert.ok(session.rawToken.length === 64);
  assert.equal(db._sessions.has(session.rawToken), false); // Stored hashed!

  const req = new Request("https://play.voyagerootx.workers.dev/api/auth/me", {
    headers: { cookie: `play_session=${session.rawToken}` },
  });
  const active = await auth.getSessionUser(req, db, t0 + 1000);
  assert.equal(active?.id, first.id);

  const updated = await auth.updateUserNickname(db, first.id, "바다왕");
  assert.equal(updated.nickname, "바다왕");
  assert.equal(updated.nicknameSet, true);

  const reLogin = await auth.upsertGoogleUser(
    db,
    { sub: "google-sub-1", email: "Player@Example.com", name: "다른이름", picture: "https://example.com/b.png" },
    t0 + 2000,
  );
  assert.equal(reLogin.id, first.id);
  assert.equal(reLogin.nickname, "바다왕");
  assert.equal(reLogin.nicknameSet, true);
  assert.equal(reLogin.avatarUrl, "https://example.com/b.png");

  // Expired session returns null
  const expired = await auth.getSessionUser(req, db, t0 + auth.SESSION_TTL_MS + 1);
  assert.equal(expired, null);

  // Logout removes session
  await auth.deleteSession(db, session.rawToken);
  assert.equal(await auth.getSessionUser(req, db, t0 + 1000), null);
});

test("integrated harbor engine and copied JSON datasets work cleanly", () => {
  const puzzles = JSON.parse(readFileSync(new URL("../public/harbor/puzzles.json", import.meta.url), "utf8"));
  const charts = JSON.parse(readFileSync(new URL("../public/harbor/multi.json", import.meta.url), "utf8"));
  assert.equal(puzzles.daily.length, 32);
  assert.equal(puzzles.practice.length, 21);
  assert.equal(charts.length, 9);

  // Quick BFS smoke test on practice #1
  const b = puzzles.practice[0];
  let layer = [b.start];
  let found = false;
  for (let d = 0; d <= b.par; d++) {
    if (layer.some((s) => arrived(b, s))) {
      found = true;
      break;
    }
    layer = layer.flatMap((s) => choices(b, s).map((x) => x.state));
  }
  assert.equal(found, true);

  // Quick crew match creation + secret sealing smoke test
  const m = match(charts[0], 2, ["알파", "베타"], 0);
  const legal = charts[0].candidates.filter((g) => !m.publicGoals.some((k) => implies(k, g)));
  const g1 = legal[0];
  const g2 = legal.find((g) => !implies(g, g1) && !implies(g1, g));
  command(m, 0, { type: "seal", words: [g1, g2].map((g) => label(charts[0], g)) });
  const v0 = visible(m, 0);
  const v1 = visible(m, 1);
  assert.equal(v0.ready[0], true);
  assert.equal(v1.ready[0], true);
  assert.equal(v1.goals, undefined);
});
