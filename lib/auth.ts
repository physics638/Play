export const SESSION_COOKIE = "play_session";
export const OAUTH_STATE_COOKIE = "play_oauth_state";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_TTL_SEC = 30 * 24 * 60 * 60;
export const OAUTH_STATE_TTL_SEC = 600;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu;

export type AuthUser = {
  id: string;
  email: string;
  nickname: string;
  nicknameSet: boolean;
  avatarUrl: string | null;
  createdAt: number;
};

type UserRow = {
  id: string;
  email: string;
  nickname: string;
  nickname_set: number;
  avatar_url: string | null;
  created_at: number;
};

export type OAuthEnv = {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function isGoogleOAuthConfigured(env: OAuthEnv | undefined | null): boolean {
  return Boolean(env?.GOOGLE_CLIENT_ID?.trim() && env?.GOOGLE_CLIENT_SECRET?.trim());
}

function mapUserRow(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    nicknameSet: row.nickname_set === 1,
    avatarUrl: row.avatar_url ?? null,
    createdAt: Number(row.created_at),
  };
}

export function normalizeNickname(value: unknown): string {
  const raw = typeof value === "string" ? value.trim().normalize("NFC").replace(/\s+/g, " ") : "";
  if (!raw || [...raw].length > 12 || CONTROL_CHARS.test(raw)) {
    throw new AuthError("닉네임은 보이는 글자 1~12자로 입력해 주세요.", 400);
  }
  return raw;
}

export function suggestNickname(googleName: string | null | undefined, email: string): string {
  const clean = (input: string) =>
    input
      .normalize("NFC")
      .replace(CONTROL_CHARS, "")
      .replace(/\s+/g, " ")
      .trim();

  const candidates = [googleName ?? "", email.split("@")[0] ?? "", "플레이어"];
  for (const c of candidates) {
    const cleaned = clean(c);
    if (cleaned) return [...cleaned].slice(0, 12).join("").trim() || "플레이어";
  }
  return "플레이어";
}

export function safeReturnTo(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  try {
    const url = new URL(raw, "https://play.local");
    if (url.origin !== "https://play.local") return "/";
    if (url.pathname.startsWith("/api/auth/")) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function appendAuthError(returnTo: string, code: string): string {
  const safe = safeReturnTo(returnTo);
  const url = new URL(safe, "https://play.local");
  url.searchParams.set("auth_error", code);
  return `${url.pathname}${url.search}${url.hash}`;
}

export async function hashToken(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
}

export function randomHex(bytes = 32): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function randomBase64Url(bytes = 32): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

export function encodeOAuthStateCookie(payload: { state: string; verifier: string; returnTo: string }): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
}

export function decodeOAuthStateCookie(
  raw: string | undefined,
): { state: string; verifier: string; returnTo: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(raw))) as {
      state?: unknown;
      verifier?: unknown;
      returnTo?: unknown;
    };
    if (
      typeof parsed.state !== "string" ||
      typeof parsed.verifier !== "string" ||
      typeof parsed.returnTo !== "string"
    ) {
      return null;
    }
    return {
      state: parsed.state,
      verifier: parsed.verifier,
      returnTo: safeReturnTo(parsed.returnTo),
    };
  } catch {
    return null;
  }
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get("cookie") ?? "";
  const map: Record<string, string> = {};
  if (!header) return map;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      map[key] = decodeURIComponent(val);
    } catch {
      map[key] = val;
    }
  }
  return map;
}

export function isSecureRequest(request: Request): boolean {
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function buildCookie(
  name: string,
  value: string,
  opts: {
    maxAge?: number;
    secure?: boolean;
    sameSite?: "Lax" | "Strict" | "None";
    httpOnly?: boolean;
    path?: string;
  } = {},
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${opts.path ?? "/"}`];
  if (opts.httpOnly !== false) parts.push("HttpOnly");
  parts.push(`SameSite=${opts.sameSite ?? "Lax"}`);
  if (opts.secure !== false) parts.push("Secure");
  if (typeof opts.maxAge === "number") parts.push(`Max-Age=${Math.max(0, Math.floor(opts.maxAge))}`);
  return parts.join("; ");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

export async function getSessionUser(request: Request, db: D1Database, now = Date.now()): Promise<AuthUser | null> {
  const rawToken = parseCookies(request)[SESSION_COOKIE];
  if (!rawToken || rawToken.length < 32) return null;
  const hashed = await hashToken(rawToken);
  const row = await db
    .prepare(
      "SELECT u.id, u.email, u.nickname, u.nickname_set, u.avatar_url, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?",
    )
    .bind(hashed, now)
    .first<UserRow>();
  return row ? mapUserRow(row) : null;
}

export async function createSession(
  db: D1Database,
  userId: string,
  now = Date.now(),
): Promise<{ rawToken: string; expiresAt: number; maxAgeSec: number }> {
  const rawToken = randomHex(32);
  const hashed = await hashToken(rawToken);
  const expiresAt = now + SESSION_TTL_MS;
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now).run();
  await db
    .prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(hashed, userId, expiresAt)
    .run();
  return { rawToken, expiresAt, maxAgeSec: SESSION_TTL_SEC };
}

export async function deleteSession(db: D1Database, rawToken: string): Promise<void> {
  if (!rawToken) return;
  const hashed = await hashToken(rawToken);
  await db.prepare("DELETE FROM sessions WHERE token = ?").bind(hashed).run();
}

export async function upsertGoogleUser(
  db: D1Database,
  profile: { sub: string; email: string; name?: string | null; picture?: string | null },
  now = Date.now(),
): Promise<AuthUser> {
  const email = profile.email.trim().toLowerCase();
  const sub = profile.sub.trim();
  const avatarUrl =
    typeof profile.picture === "string" && /^https:\/\//i.test(profile.picture)
      ? profile.picture.slice(0, 500)
      : null;

  const existing = await db
    .prepare(
      "SELECT id, email, nickname, nickname_set, avatar_url, created_at FROM users WHERE google_sub = ? OR email = ? LIMIT 1",
    )
    .bind(sub, email)
    .first<UserRow>();

  if (existing) {
    await db
      .prepare("UPDATE users SET google_sub = ?, email = ?, avatar_url = ? WHERE id = ?")
      .bind(sub, email, avatarUrl, existing.id)
      .run();
    return mapUserRow({ ...existing, email, avatar_url: avatarUrl });
  }

  const id = crypto.randomUUID();
  const nickname = suggestNickname(profile.name, email);
  await db
    .prepare(
      "INSERT INTO users (id, google_sub, email, nickname, nickname_set, avatar_url, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
    )
    .bind(id, sub, email, nickname, avatarUrl, now)
    .run();

  return {
    id,
    email,
    nickname,
    nicknameSet: false,
    avatarUrl,
    createdAt: now,
  };
}

export async function updateUserNickname(
  db: D1Database,
  userId: string,
  rawNickname: unknown,
): Promise<AuthUser> {
  const nickname = normalizeNickname(rawNickname);
  const res = await db
    .prepare("UPDATE users SET nickname = ?, nickname_set = 1 WHERE id = ?")
    .bind(nickname, userId)
    .run();
  if (!res.meta.changes) {
    throw new AuthError("계정 정보를 찾을 수 없어요.", 404);
  }
  const row = await db
    .prepare("SELECT id, email, nickname, nickname_set, avatar_url, created_at FROM users WHERE id = ?")
    .bind(userId)
    .first<UserRow>();
  if (!row) {
    throw new AuthError("계정 정보를 찾을 수 없어요.", 404);
  }
  return mapUserRow(row);
}
