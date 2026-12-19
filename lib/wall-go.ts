import { GameError, randomIndex } from "./heavy13";

export const WALL_GAMES = ["wall-go-1", "wall-go-2"] as const;
export type WallGame = typeof WALL_GAMES[number];
export const WALL_TURN_SECONDS = 90;
export const WALL_SIZES = [2, 3, 4] as const;
export type WallSize = typeof WALL_SIZES[number];
export type Shape = "round" | "square";
export type Pawn = { owner: number; shape: Shape; cell: number };
export type WallRoute = { to: number; broken: number | null };
export type WallAction = { kind: "place"; cell: number; shape: Shape }
  | ({ kind: "build"; from: number; edge: number } & WallRoute);
export type WallBoard = {
  game: WallGame; size: WallSize; side: number; lead: number; actor: number;
  phase: "opening" | "moving" | "finished"; turn: number; placed: number;
  pawns: Pawn[]; walls: number[]; breakers: number[];
  last: { owner: number; move: WallAction; automatic: boolean } | null;
};
export function isWallGame(value: unknown): value is WallGame {
  return WALL_GAMES.includes(value as WallGame);
}
export function isWallSize(value: unknown): value is WallSize {
  return WALL_SIZES.includes(value as WallSize);
}
export function wallSide(size: WallSize) { return size === 4 ? 8 : 7; }
export function cellName(side: number, cell: number) {
  return String.fromCharCode(65 + cell % side) + (side - Math.floor(cell / side));
}
export function newWallBoard(game: WallGame, size: WallSize, lead = randomIndex(size)): WallBoard {
  const pawns: Pawn[] = [];
  if (size === 2) {
    // Opposite diagonals give both players the same opening geometry.
    for (const [offset, cells] of [[8, 40], [12, 36]].entries()) {
      for (const cell of cells) pawns.push({owner: (lead + offset) % size, shape: "round", cell});
    }
  }
  return {game, size, side: wallSide(size), lead, actor: lead, phase: "opening", turn: 1, placed: 0,
    pawns, walls: [], breakers: Array(size).fill(size === 2 ? 0 : 1), last: null};
}
export function openingShapes(board: WallBoard): Shape[] {
  if (board.phase !== "opening") return [];
  if (board.game === "wall-go-1") return ["round"];
  if (board.size === 2) return ["square"];
  return (["round", "square"] as const).filter(shape =>
    !board.pawns.some(p => p.owner === board.actor && p.shape === shape));
}
function validCell(side: number, cell: number) {
  return Number.isInteger(cell) && cell >= 0 && cell < side * side;
}
export function neighbors(side: number, cell: number) {
  const result: number[] = [];
  if (cell >= side) result.push(cell - side);
  if (cell % side < side - 1) result.push(cell + 1);
  if (cell < side * (side - 1)) result.push(cell + side);
  if (cell % side > 0) result.push(cell - 1);
  return result;
}
// Each internal edge belongs to the cell on its left or above it.
export function edgeBetween(a: number, b: number) {
  return 2 * Math.min(a, b) + (Math.abs(a - b) === 1 ? 0 : 1);
}
export function edgeCells(side: number, edge: number): [number, number] {
  const cell = Math.floor(edge / 2);
  return [cell, cell + (edge % 2 ? side : 1)];
}
export function buildEdges(board: WallBoard, to: number, broken: number | null) {
  return neighbors(board.side, to).map(cell => edgeBetween(to, cell))
    .filter(edge => edge === broken || !board.walls.includes(edge));
}
export function routesFor(board: WallBoard, from: number): WallRoute[] {
  const pawn = board.pawns.find(p => p.cell === from);
  if (!pawn || board.phase !== "moving") return [];
  const walls = new Set(board.walls);
  const occupied = new Set(board.pawns.filter(p => p.cell !== from).map(p => p.cell));
  const options: WallRoute[] = [];
  function step(a: number, b: number, broken: number | null): WallRoute | undefined {
    if (occupied.has(b)) return;
    const edge = edgeBetween(a, b);
    if (walls.has(edge) && edge !== broken) {
      if (!board.breakers[pawn!.owner] || broken !== null) return;
      broken = edge;
    }
    return {to: b, broken};
  }
  function add(route: WallRoute) {
    if (!options.some(r => r.to === route.to && r.broken === route.broken)) options.push(route);
  }
  for (const mid of neighbors(board.side, from)) {
    const first = step(from, mid, null);
    if (!first) continue;
    add(first);
    for (const to of neighbors(board.side, mid)) {
      if (board.game === "wall-go-2") {
        if (to === from) continue;
        const straight = mid - from === to - mid;
        if (straight !== (pawn.shape === "square")) continue;
      }
      const second = step(mid, to, first.broken);
      if (second) add(second);
    }
  }
  return options;
}
export function territories(board: WallBoard) {
  const length = board.side ** 2, blocked = new Set(board.walls);
  const pawnAt = new Map(board.pawns.map(p => [p.cell, p.owner]));
  const visited = new Uint8Array(length);
  const ownerAt: (number | null)[] = Array(length).fill(null);
  const scores: number[] = Array(board.size).fill(0), largest: number[] = Array(board.size).fill(0);
  let mixed = 0;
  function credit(owner: number, cells: number[]) {
    scores[owner] += cells.length;
    largest[owner] = Math.max(largest[owner], cells.length);
    for (const cell of cells) ownerAt[cell] = owner;
  }
  for (let start = 0; start < length; start++) {
    if (visited[start]) continue;
    const cells = [start], owners = new Set<number>();
    visited[start] = 1;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i], owner = pawnAt.get(cell);
      if (owner !== undefined) owners.add(owner);
      for (const next of neighbors(board.side, cell)) {
        if (visited[next] || blocked.has(edgeBetween(cell, next))) continue;
        visited[next] = 1;
        cells.push(next);
      }
    }
    if (owners.size === 1) credit([...owners][0], cells);
    if (owners.size > 1) {
      // A completely occupied mixed pocket can only reopen by crossing a wall.
      if (cells.every(cell => pawnAt.has(cell)) && !cells.some(cell => routesFor(board, cell).length)) {
        for (const cell of cells) credit(pawnAt.get(cell)!, [cell]);
      } else mixed++;
    }
  }
  return {scores, largest, ownerAt, mixed};
}
export function rankedOwners(board: WallBoard) {
  const {scores, largest} = territories(board);
  return scores.map((score, owner) => ({owner, score, largest: largest[owner]}))
    .sort((a, b) => b.score - a.score || b.largest - a.largest);
}
function nextActor(board: WallBoard, first: number) {
  if (territories(board).mixed > 0) {
    for (let offset = 0; offset < board.size; offset++) {
      const owner = (first + offset) % board.size;
      if (board.pawns.some(p => p.owner === owner && routesFor(board, p.cell).length)) {
        board.actor = owner;
        return;
      }
    }
  }
  board.phase = "finished";
}
export function applyWallAction(board: WallBoard, owner: number, move: WallAction, automatic = false) {
  if (board.phase === "finished" || owner !== board.actor) throw new GameError("현재 차례를 확인해 주세요.", 409);
  if (board.phase === "opening") {
    if (move?.kind !== "place" || !validCell(board.side, move.cell) ||
        !openingShapes(board).includes(move.shape) || board.pawns.some(p => p.cell === move.cell)) {
      throw new GameError("놓을 수 있는 말과 빈칸을 선택해 주세요.");
    }
    board.pawns.push({owner, shape: move.shape, cell: move.cell});
    board.placed++;
    const reverse = 2 * board.size - 1 - board.placed;
    if (reverse < 0) {
      board.phase = "moving";
      nextActor(board, board.lead);
    } else board.actor = (board.lead + Math.min(board.placed, reverse)) % board.size;
  } else {
    if (move?.kind !== "build") throw new GameError("말과 벽을 놓을 위치를 선택해 주세요.");
    const pawn = board.pawns.find(p => p.cell === move.from && p.owner === owner);
    if (!pawn || !routesFor(board, move.from).some(r => r.to === move.to && r.broken === move.broken)) {
      throw new GameError("이 말이 갈 수 있는 칸과 경로를 선택해 주세요.");
    }
    if (!buildEdges(board, move.to, move.broken).includes(move.edge)) throw new GameError("도착한 칸의 빈 변을 선택해 주세요.");
    if (move.broken !== null) {
      board.walls = board.walls.filter(w => w !== move.broken);
      board.breakers[owner]--;
    }
    pawn.cell = move.to;
    board.walls.push(move.edge);
    nextActor(board, (owner + 1) % board.size);
  }
  board.last = {owner, move, automatic};
  board.turn++;
}
function sample<T>(items: T[]) { return items[randomIndex(items.length)]; }
export function automaticWallAction(board: WallBoard): WallAction {
  if (board.phase === "opening") {
    const empty = Array.from({length: board.side ** 2}, (_, cell) => cell)
      .filter(cell => !board.pawns.some(p => p.cell === cell));
    return {kind: "place", cell: sample(empty), shape: sample(openingShapes(board))};
  }
  const actions = board.pawns.filter(p => p.owner === board.actor)
    .flatMap(p => routesFor(board, p.cell).map(route => ({...route, from: p.cell})));
  const free = actions.filter(route => route.broken === null);
  const route = sample(free.length ? free : actions);
  return {kind: "build", ...route, edge: sample(buildEdges(board, route.to, route.broken))};
}
