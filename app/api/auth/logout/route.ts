import { env } from "cloudflare:workers";
import { buildCookie, deleteSession, isSecureRequest, parseCookies, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawToken = parseCookies(request)[SESSION_COOKIE];
  if (rawToken && env.DB) {
    try {
      await deleteSession(env.DB, rawToken);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "auth_logout_delete_failed",
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  }

  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
        "Set-Cookie": buildCookie(SESSION_COOKIE, "", {
          maxAge: 0,
          secure: isSecureRequest(request),
          httpOnly: true,
          sameSite: "Lax",
          path: "/",
        }),
      },
    },
  );
}
