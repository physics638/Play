import { env } from "cloudflare:workers";
import {
  buildCookie,
  encodeOAuthStateCookie,
  isGoogleOAuthConfigured,
  isSecureRequest,
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_TTL_SEC,
  pkceChallenge,
  randomBase64Url,
  randomHex,
  safeReturnTo,
  appendAuthError,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get("returnTo"));

  if (!isGoogleOAuthConfigured(env)) {
    const dest = new URL(appendAuthError(returnTo, "oauth_unconfigured"), url.origin);
    return Response.redirect(dest.toString(), 302);
  }

  const clientId = env.GOOGLE_CLIENT_ID!.trim();
  const redirectUri = `${url.origin}/api/auth/callback`;
  const state = randomHex(24);
  const verifier = randomBase64Url(32);
  const challenge = await pkceChallenge(verifier);
  const stateCookie = encodeOAuthStateCookie({ state, verifier, returnTo });

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("prompt", "select_account");

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl.toString(),
      "Cache-Control": "private, no-store",
      "Set-Cookie": buildCookie(OAUTH_STATE_COOKIE, stateCookie, {
        maxAge: OAUTH_STATE_TTL_SEC,
        secure: isSecureRequest(request),
        httpOnly: true,
        sameSite: "Lax",
        path: "/",
      }),
    },
  });
}
