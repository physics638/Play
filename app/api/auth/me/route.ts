import { env } from "cloudflare:workers";
import { AuthError, getSessionUser, isGoogleOAuthConfigured, updateUserNickname } from "@/lib/auth";

export const dynamic = "force-dynamic";

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET(request: Request) {
  const oauthConfigured = isGoogleOAuthConfigured(env);
  if (!env.DB) return reply({ user: null, oauthConfigured });
  try {
    const user = await getSessionUser(request, env.DB);
    return reply({ user, oauthConfigured });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "auth_me_get_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return reply({ user: null, oauthConfigured });
  }
}

export async function PATCH(request: Request) {
  if (!env.DB) return reply({ error: "계정 저장소에 연결할 수 없어요." }, 503);
  try {
    const current = await getSessionUser(request, env.DB);
    if (!current) return reply({ error: "로그인이 필요해요." }, 401);

    const body = (await request.json().catch(() => null)) as { nickname?: unknown } | null;
    if (!body || typeof body !== "object") {
      return reply({ error: "입력을 확인해 주세요." }, 400);
    }

    const user = await updateUserNickname(env.DB, current.id, body.nickname);
    return reply({ user });
  } catch (err) {
    if (err instanceof AuthError) {
      return reply({ error: err.message }, err.status);
    }
    console.error(
      JSON.stringify({
        event: "auth_me_patch_failed",
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return reply({ error: "닉네임을 저장하지 못했어요. 다시 시도해 주세요." }, 500);
  }
}
