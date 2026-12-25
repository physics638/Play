import { UI } from "./i18n";
import type { Lang } from "./i18n";

export type ClientAuthUser = {
  id: string;
  email: string;
  nickname: string;
  nicknameSet: boolean;
  avatarUrl: string | null;
  createdAt: number;
};

export type AuthMeResponse = {
  user: ClientAuthUser | null;
  oauthConfigured: boolean;
};

export function googleLoginHref(returnTo?: string): string {
  const target =
    returnTo ??
    (typeof location !== "undefined"
      ? `${location.pathname}${location.search}${location.hash}`
      : "/");
  return `/api/auth/google?returnTo=${encodeURIComponent(target)}`;
}

export function authErrorMessage(code: string | null | undefined, lang: Lang = "ko"): string {
  if (!code) return "";
  const errs = UI[lang].authErrors as Record<string, string>;
  return errs[code] ?? errs.fallback;
}

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (!res.ok) return { user: null, oauthConfigured: false };
    const data = (await res.json()) as Partial<AuthMeResponse>;
    return {
      user: data.user ?? null,
      oauthConfigured: Boolean(data.oauthConfigured),
    };
  } catch {
    return { user: null, oauthConfigured: false };
  }
}

export async function saveAuthNickname(nickname: string): Promise<ClientAuthUser> {
  const res = await fetch("/api/auth/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nickname }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as {
    user?: ClientAuthUser;
    error?: string;
  } | null;
  if (!res.ok || !data?.user) {
    throw new Error(data?.error ?? "닉네임을 저장하지 못했어요.");
  }
  return data.user;
}

export async function logoutAuth(): Promise<void> {
  const res = await fetch("/api/auth/logout", {
    method: "POST",
    cache: "no-store",
  });
  if (!res.ok) throw new Error("로그아웃에 실패했어요.");
}
