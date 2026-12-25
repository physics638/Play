import { env } from "cloudflare:workers";
import {
  appendAuthError,
  buildCookie,
  createSession,
  decodeOAuthStateCookie,
  isGoogleOAuthConfigured,
  isSecureRequest,
  OAUTH_STATE_COOKIE,
  parseCookies,
  SESSION_COOKIE,
  timingSafeEqualStr,
  upsertGoogleUser,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

function redirectWithCookies(location: string, cookies: string[]): Response {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const secure = isSecureRequest(request);
  const clearStateCookie = buildCookie(OAUTH_STATE_COOKIE, "", {
    maxAge: 0,
    secure,
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
  });

  const stored = decodeOAuthStateCookie(parseCookies(request)[OAUTH_STATE_COOKIE]);
  const returnTo = stored?.returnTo ?? "/";

  const fail = (code: string) =>
    redirectWithCookies(new URL(appendAuthError(returnTo, code), url.origin).toString(), [clearStateCookie]);

  if (url.searchParams.get("error")) {
    return fail("cancelled");
  }

  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (!stored || !code || !state || !timingSafeEqualStr(state, stored.state)) {
    return fail("invalid_state");
  }

  if (!isGoogleOAuthConfigured(env)) {
    return fail("oauth_unconfigured");
  }
  if (!env.DB) {
    return fail("db_unavailable");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: `${url.origin}/api/auth/callback`,
        grant_type: "authorization_code",
        code_verifier: stored.verifier,
      }).toString(),
    });

    if (!tokenRes.ok) {
      console.error(JSON.stringify({ event: "oauth_token_exchange_failed", status: tokenRes.status }));
      return fail("token_failed");
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      console.error(JSON.stringify({ event: "oauth_token_missing_access_token" }));
      return fail("token_failed");
    }

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!infoRes.ok) {
      console.error(JSON.stringify({ event: "oauth_userinfo_failed", status: infoRes.status }));
      return fail("token_failed");
    }

    const profile = (await infoRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
    };
    if (!profile.sub || !profile.email) {
      console.error(JSON.stringify({ event: "oauth_userinfo_incomplete" }));
      return fail("token_failed");
    }

    const user = await upsertGoogleUser(env.DB, {
      sub: profile.sub,
      email: profile.email,
      name: profile.name ?? null,
      picture: profile.picture ?? null,
    });
    const session = await createSession(env.DB, user.id);

    const sessionCookie = buildCookie(SESSION_COOKIE, session.rawToken, {
      maxAge: session.maxAgeSec,
      secure,
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
    });

    return redirectWithCookies(new URL(returnTo, url.origin).toString(), [clearStateCookie, sessionCookie]);
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "oauth_callback_exception",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return fail("oauth_failed");
  }
}
