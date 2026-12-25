import { isTowerGoal } from "@/lib/special";
import type { VersusMove } from "@/lib/versus";
import type { SpecialMove } from "@/lib/special";
import { isExtraGame } from "@/lib/extra-games";
import { env } from "cloudflare:workers";
import { addSeat, GameError, makeRoom, nameFor, newSeat, randomIndex, removeLobbySeat } from "@/lib/heavy13";
import type { Move } from "@/lib/heavy13";
import { isLinkShape } from "@/lib/link-layouts";
import { isFenceMode, isGame, supportsSize } from "@/lib/game-catalog";
import { isWallGame } from "@/lib/wall-go";
import type { WallAction } from "@/lib/wall-go";
import type { PuzzleMove } from "@/lib/puzzles/model";
import { playTable, readyTable, startTable, switchTable, tableView, tickTable } from "@/lib/table-engine";
import type { TableRoom } from "@/lib/table-engine";

export const dynamic = "force-dynamic";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TTL = 24 * 60 * 60 * 1000;
type RequestData = { op?: string; code?: string; name?: string; size?: number; game?: unknown; fenceMode?: unknown; towerGoal?:unknown; linkShape?:unknown; round?: number; matchId?: string; move?: Move | PuzzleMove | WallAction | VersusMove | SpecialMove; phase?: string };
type RecordRow = { code: string; state: string; revision: number };
const missing = () => new GameError("방을 찾을 수 없어요. 초대 코드나 링크를 확인해 주세요.", 404);
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
async function keyFrom(request: Request) {
  const token = request.headers.get("X-Player-Key") ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) throw new GameError("참가 정보가 만료됐어요. 로비에서 다시 참가해 주세요.", 403);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
}
function answer(room: TableRoom, id: string, revision: number, now: number) {
  return { room: tableView(room, id), revision, now };
}
async function create(db: D1Database, data: RequestData, key: string, now: number) {
  const game = data.game === undefined ? "heavy13" : data.game;
  if (!isGame(game)) throw new GameError("게임을 선택해 주세요.");
  if (!supportsSize(game, data.size)) throw new GameError(game==="card-janggi" ? "카드 장기는 두 명이 겨룹니다." : game==="color-link" ? "컬러 링크는 두 명이 겨룹니다." : game==="russian-roulette" ? "러시안 룰렛은 4인 또는 6인으로 시작할 수 있어요." : (game==="symmetry"||isExtraGame(game)) ? "2~6명 중 인원을 선택해 주세요." : isWallGame(game) ? "벽바둑은 2~4명 중 인원을 선택해 주세요." : "3~6명 중 인원을 선택해 주세요.");
  const mode = data.fenceMode ?? "course";
  if (game === "loop-fence" && !isFenceMode(mode)) throw new GameError("울타리 격자 크기를 골라 주세요.");
  const goal=data.towerGoal??10;
  if(game==="equation-tower"&&!isTowerGoal(goal))throw new GameError("10점 또는 15점 선승을 골라 주세요.");
  const solo = data.op === "practice";
  if (solo && isWallGame(game)) throw new GameError("한 기기 대국은 로비에서 바로 시작할 수 있어요.");
  if (solo && game === "heavy13") throw new GameError("무거운 13은 기기에서 연습할 수 있어요.");
  const name = nameFor(data.name);
  await db.prepare("DELETE FROM game_rooms WHERE expires_at <= ?").bind(now).run();
  for (let i = 0; i < 5; i++) {
    const old = await db.prepare("SELECT code, revision, state FROM game_rooms WHERE creator = ?").bind(key).first<RecordRow>();
    if (old) {
      const room: TableRoom = JSON.parse(old.state), me = room.seats.find(s => s.key === key);
      if (!me) throw new GameError("새 방을 다시 만들어 주세요.", 409);
      return answer(room, me.id, old.revision, now);
    }
    const code = Array.from({ length: 6 }, () => ALPHABET[randomIndex(ALPHABET.length)]).join("");
    const me = newSeat(name, key), room: TableRoom = { ...makeRoom(code, data.size, me), game, solo };
    if (game === "loop-fence" && isFenceMode(mode)) room.fenceMode = mode;
    if(game==="equation-tower"&&!solo&&isTowerGoal(goal))room.towerGoal=goal;
    if(game==="color-link"&&isLinkShape(data.linkShape))room.linkShape=data.linkShape;
    if (solo) startTable(room, now);
    const inserted = await db.prepare("INSERT OR IGNORE INTO game_rooms (code, creator, revision, expires_at, state) VALUES (?, ?, 1, ?, ?)")
      .bind(code, key, now + TTL, JSON.stringify(room)).run();
    if (inserted.meta.changes === 1) return answer(room, me.id, 1, now);
  }
  throw new GameError("방 코드 발급이 지연되고 있어요. 다시 시도해 주세요.", 503);
}
async function access(db: D1Database, data: RequestData, key: string) {
  const code = String(data.code ?? "").trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) throw missing();
  for (let tries = 0; tries < 12; tries++) {
    const now = Date.now();
    const row = await db.prepare("SELECT code, state, revision FROM game_rooms WHERE code = ? AND expires_at > ?").bind(code, now).first<RecordRow>();
    if (!row) throw missing();
    const room: TableRoom = JSON.parse(row.state);
    let me = room.seats.find(s => s.key === key);
    let changed = false;
    let left = false;
    if (!me && data.op === "join") {
      me = newSeat(nameFor(data.name), key); addSeat(room, me); changed = true;
    }
    if (!me) throw new GameError("이 방에 참가한 뒤 게임을 열 수 있어요.", 403);
    changed = tickTable(room, now) || changed;
    const current = data.matchId === room.matchId && data.round === room.round;
    switch (data.op) {
      case "status":
      case "join":
        break;
      case "start":
        if (room.host !== me.id) throw new GameError("방장이 게임을 시작할 수 있어요.", 403);
        if (room.phase === "lobby") { startTable(room, now); changed = true; }
        break;
      case "play":
        if (current && room.phase === "choose") {
          changed = playTable(room, me, data.move, now) || changed;
        }
        break;
      case "ready":
        if (current && data.phase === room.phase && (room.phase === "reveal" || room.phase === "finished") && !room.ready.includes(me.id)) {
          readyTable(room, me.id, now); changed = true;
        }
        break;
      case "leave":
        if (room.phase === "lobby") { removeLobbySeat(room, me.id); changed = true; left = true; }
        break;
      case "switch": {
        if (room.host !== me.id) throw new GameError("방장이 게임을 바꿀 수 있어요.", 403);
        if (!isGame(data.game)) throw new GameError("게임을 선택해 주세요.");
        const nextFence = isFenceMode(data.fenceMode) ? data.fenceMode : undefined;
        const nextGoal = isTowerGoal(data.towerGoal) ? data.towerGoal : undefined;
        const nextShape = isLinkShape(data.linkShape) ? data.linkShape : undefined;
        switchTable(room, data.game, { fenceMode: nextFence, towerGoal: nextGoal, linkShape: nextShape });
        changed = true;
        break;
      }
      default:
        throw new GameError("지원하지 않는 요청이에요.");
    }
    let revision = row.revision;
    if (changed) {
      const write = room.seats.length
        ? await db.prepare("UPDATE game_rooms SET state = ?, revision = revision + 1, expires_at = ? WHERE code = ? AND revision = ?")
          .bind(JSON.stringify(room), now + TTL, code, revision).run()
        : await db.prepare("DELETE FROM game_rooms WHERE code = ? AND revision = ?").bind(code, revision).run();
      if (write.meta.changes !== 1) continue;
      revision++;
    }
    if (left) return { left: true };
    return answer(room, me.id, revision, now);
  }
  throw new GameError("동시에 여러 선택이 도착했어요. 한 번 더 눌러 주세요.", 409);
}
export async function POST(request: Request) {
  try {
    if (!env.DB) throw new GameError("게임 서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.", 503);
    const key = await keyFrom(request);
    const raw = await request.text();
    if (raw.length > 4096) throw new GameError("요청이 너무 커요.");
    let data: RequestData;
    try { data = JSON.parse(raw); } catch { throw new GameError("요청을 읽을 수 없어요."); }
    if (!data || typeof data !== "object") throw new GameError("게임 요청을 확인해 주세요.");
    return reply(data.op === "create" || data.op === "practice" ? await create(env.DB, data, key, Date.now()) : await access(env.DB, data, key));
  } catch (e) {
    if (e instanceof GameError) return reply({ error: e.message }, e.status);
    console.error("table request failed", e instanceof Error ? e.message : "unknown");
    return reply({ error: "서버 연결이 잠시 끊겼어요. 다시 시도해 주세요." }, 503);
  }
}
