import { GameError, visible } from "./heavy13";
import type { Room, Seat } from "./heavy13";
import { applyWallAction, automaticWallAction, isWallGame, isWallSize, newWallBoard, territories, WALL_TURN_SECONDS } from "./wall-go";
import type { WallAction, WallBoard } from "./wall-go";
import type { GameId } from "./game-catalog";
import type { GameView } from "./puzzles/model";

export type WallRoom = Room & { game?: GameId; wall?: WallBoard };
function syncWall(room: WallRoom, now: number) {
  const board = room.wall!;
  room.round = board.turn;
  room.first = board.actor;
  room.phase = board.phase === "finished" ? "finished" : "choose";
  room.until = room.phase === "finished" ? 0 : now + WALL_TURN_SECONDS * 1000;
  if (room.phase === "finished") {
    const {scores} = territories(board);
    room.seats.forEach((seat, i) => { seat.score = scores[i]; });
  }
}
export function startWallTable(room: WallRoom, now: number) {
  if (!isWallSize(room.size) || !isWallGame(room.game)) throw new GameError("벽바둑은 2~4명이 둘 수 있어요.");
  if (room.seats.length !== room.size) throw new GameError("모든 플레이어가 입장하면 시작할 수 있어요.", 409);
  const nextLead = room.wall ? (room.wall.lead + 1) % room.size : undefined;
  room.wall = newWallBoard(room.game, room.size, nextLead);
  room.matchId = crypto.randomUUID();
  room.ready = [];
  room.seats.forEach(seat => { seat.score = 0; });
  syncWall(room, now);
}
export function playWallTable(room: WallRoom, seat: Seat, move: WallAction, now: number) {
  if (!room.wall) throw new GameError("게임을 먼저 시작해 주세요.", 409);
  applyWallAction(room.wall, room.seats.findIndex(s => s.id === seat.id), move);
  syncWall(room, now);
}
export function tickWallTable(room: WallRoom, now: number) {
  if (!room.wall || room.phase !== "choose" || now < room.until) return false;
  applyWallAction(room.wall, room.wall.actor, automaticWallAction(room.wall), true);
  syncWall(room, now);
  return true;
}
export function wallView(room: WallRoom, id: string): GameView {
  return {...visible(room, id), game: room.wall!.game, solo: false, wall: room.wall};
}
