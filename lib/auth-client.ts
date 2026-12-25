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

export function authErrorMessage(code: string | null | undefined): string {
  switch (code) {
    case "oauth_unconfigured":
      return "Google 로그인 설정(CLIENT_ID / SECRET)이 아직 등록되지 않았어요.";
    case "cancelled":
      return "Google 로그인을 취소했어요.";
    case "invalid_state":
      return "로그인 요청이 만료되었거나 올바르지 않아요. 다시 시도해 주세요.";
    case "token_failed":
      return "Google 인증 확인에 실패했어요. 잠시 후 다시 시도해 주세요.";
    case "db_unavailable":
      return "계정 저장소에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.";
    case "oauth_failed":
      return "로그인 처리 중 문제가 발생했어요. 다시 시도해 주세요.";
    default:
      return code ? "로그인을 완료하지 못했어요. 다시 시도해 주세요." : "";
  }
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
