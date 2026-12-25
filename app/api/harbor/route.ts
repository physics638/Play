import { env } from "cloudflare:workers";
import charts from "../../../public/harbor/multi.json";
import { match, command, visible } from "../../../lib/harbor/engine.mjs";

export const dynamic = "force-dynamic";

type Room = {
  chart?: number;
  n: number;
  seats: { name: string; token: string }[];
  m: ReturnType<typeof match> | null;
};

const respond = (x: unknown, status = 200) =>
  Response.json(x, { status, headers: { "Cache-Control": "private, no-store" } });
const rand = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

function view(r: Room, i: number, id: string, v: number) {
  return { id, v, size: r.n, names: r.seats.map((s) => s.name), seat: i, m: r.m ? visible(r.m, i) : null };
}

export async function POST(req: Request) {
  try {
    const db = env.DB;
    if (!db) return respond({ error: "방 연결이 준비되지 않았어요." }, 503);
    const raw = await req.text();
    if (raw.length > 2400) return respond({ error: "입력이 너무 길어요." }, 400);
    const b = JSON.parse(raw);
    const player = () => {
      if (typeof b.name !== "string" || !b.name.trim() || b.name.trim().length > 16)
        throw Error("이름은 1~16자로 적으세요.");
      return { name: b.name.trim(), token: crypto.randomUUID() };
    };
    if (b.op === "create") {
      if (![2, 3, 4].includes(b.n)) throw Error("정원은 2~4명이에요.");
      const s = player();
      const r: Room = {
        chart: Number.isInteger(b.chart) && charts[b.chart] ? b.chart : rand(charts.length),
        n: b.n,
        seats: [s],
        m: null,
      };
      for (let j = 0; j < 5; j++) {
        const id = Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[rand(32)]).join("");
        const out = await db
          .prepare("INSERT OR IGNORE INTO harbor_rooms VALUES(?,0,?)")
          .bind(id, JSON.stringify(r))
          .run();
        if (out.meta.changes) return respond({ ...view(r, 0, id, 0), token: s.token });
      }
      throw Error("방을 다시 만들어 주세요.");
    }
    const id = String(b.id || "").toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(id)) throw Error("코드 여섯 자리를 확인하세요.");
    const row = await db
      .prepare("SELECT version,data FROM harbor_rooms WHERE code=?")
      .bind(id)
      .first<{ version: number; data: string }>();
    if (!row) return respond({ error: "방을 찾을 수 없어요." }, 404);
    const r: Room = JSON.parse(row.data);
    let i = r.seats.findIndex((s) => s.token === b.token);
    let key: string | undefined;
    if (b.op === "join") {
      if (r.seats.length >= r.n) throw Error("정원이 찼어요.");
      const s = player();
      r.seats.push(s);
      i = r.seats.length - 1;
      key = s.token;
      if (r.seats.length === r.n)
        r.m = match(charts[r.chart ?? rand(charts.length)], r.n, r.seats.map((s) => s.name), rand(5));
    } else {
      if (i < 0) throw Error("이 방의 참가 정보가 없어요.");
      if (b.op === "read") return respond(view(r, i, id, row.version));
      if (b.op !== "play" || !r.m) throw Error("항해를 시작할 수 없어요.");
      if (b.v !== row.version) return respond({ error: "방 상태가 바뀌었어요. 다시 입력하세요." }, 409);
      command(r.m, i, b.c);
    }
    const out = await db
      .prepare("UPDATE harbor_rooms SET version=version+1,data=? WHERE code=? AND version=?")
      .bind(JSON.stringify(r), id, row.version)
      .run();
    if (!out.meta.changes) return respond({ error: "동시에 상태가 바뀌었어요. 다시 시도하세요." }, 409);
    return respond({ ...view(r, i, id, row.version + 1), ...(key ? { token: key } : {}) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "입력을 확인하세요.";
    return respond({ error: /D1_|SQLITE/.test(msg) ? "일시적으로 방에 연결할 수 없어요." : msg }, 400);
  }
}
