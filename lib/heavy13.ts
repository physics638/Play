export const SIZES = [3, 4, 5, 6] as const;
export type Size = (typeof SIZES)[number];
export type PlayerCount = 2 | Size;
export type Tactic = "normal" | "rainbow" | "pass";
export type Phase = "lobby" | "choose" | "reveal" | "finished";
export const LANES = [
  { name: "빨강", letter: "A", color: "red" },
  { name: "초록", letter: "B", color: "green" },
  { name: "파랑", letter: "C", color: "blue" },
] as const;
const HANDS: Record<Size, number[]> = {
  3: [0, 1, 2, 4, 5, 6],
  4: [0, 1, 2, 3, 3, 4, 5, 6],
  5: [0, 1, 1, 2, 3, 3, 4, 5, 5, 6],
  6: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6],
};
export function profile(n: PlayerCount) {
  if (!isSize(n)) throw new GameError("무거운 13은 3~6명이 플레이할 수 있어요.");
  return { hand: [...HANDS[n]], lanes: n < 5 ? 2 : 3, rounds: n * 2, chips: n < 5 ? 1 : 2 };
}
export function isSize(n: unknown): n is Size {
  return SIZES.includes(n as Size);
}
export class GameError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}
export function nameFor(value: unknown) {
  const name = typeof value === "string" ? value.trim().normalize("NFC").replace(/\s+/g, " ") : "";
  if (!name || [...name].length > 12 || /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u.test(name)) {
    throw new GameError("닉네임은 보이는 글자 1~12자로 입력해 주세요.");
  }
  return name;
}
export type Move = { card: number; lane: number; tactic: Tactic };
export type Play = Move & { auto: boolean };
export type Step = Play & { id: string; before: number; after: number; penalty: number };
export type RoundRecord = { round: number; steps: Step[] };
export type Seat = { id: string; key: string; name: string; score: number; hand: number[]; rainbow: number; pass: number };
export type Room = {
  code: string; size: PlayerCount; host: string; phase: Phase; seats: Seat[];
  matchId: string; round: number; initialLead: number; first: number; riskStart?: number; piles: number[][];
  pending: Record<string, Play>; history: RoundRecord[]; ready: string[]; until: number;
};
function makeId() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join(""); }
export function newSeat(name: string, key: string): Seat {
  return { id: makeId(), key, name: nameFor(name), score: 0, hand: [], rainbow: 0, pass: 0 };
}
export function makeRoom(code: string, size: PlayerCount, host: Seat): Room {
  return { code, size, host: host.id, phase: "lobby", seats: [host], matchId: "", round: 0, initialLead: 0,
    first: 0, piles: [], pending: {}, history: [], ready: [], until: 0 };
}
export function addSeat(room: Room, seat: Seat) {
  if (room.phase !== "lobby") throw new GameError("이미 시작한 게임이에요. 새로 만든 방에 참가해 주세요.", 409);
  if (room.seats.length >= room.size) throw new GameError("이 방의 자리가 모두 찼어요.", 409);
  if (room.seats.some(s => s.name.toLocaleLowerCase() === seat.name.toLocaleLowerCase())) throw new GameError("방에서 이미 사용 중인 닉네임이에요.", 409);
  room.seats.push(seat);
}
export function removeLobbySeat(room: Room, id: string) {
  if (room.phase !== "lobby") throw new GameError("게임 중에는 자리가 유지돼요.", 409);
  room.seats = room.seats.filter(s => s.id !== id);
  if (room.host === id) room.host = room.seats[0]?.id ?? "";
}
export function randomIndex(n: number) {
  // Rejection sampling gives each starting seat the same probability.
  if (!Number.isSafeInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError("Invalid choice count");
  const limit = 2 ** 32 - (2 ** 32 % n);
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0] >= limit);
  return sample[0] % n;
}
export const PICK_MS = 60000;
export const REVEAL_MS = 24000;
export function startMatch(room: Room, now: number, lead = randomIndex(room.size)) {
  if (room.seats.length !== room.size) throw new GameError("모든 플레이어가 입장하면 시작할 수 있어요.", 409);
  const config = profile(room.size);
  for (const s of room.seats) {
    s.score = 0; s.hand = [...config.hand]; s.rainbow = config.chips; s.pass = config.chips;
  }
  room.matchId = makeId(); room.round = 1; room.initialLead = lead; room.first = lead;
  room.phase = "choose"; room.pending = {}; room.ready = []; room.history = [];
  room.riskStart = randomIndex(config.lanes);
  room.piles = [[2,3],[3,4],[4,5]].slice(0,config.lanes); room.until = now + PICK_MS;
}
export function submit(room: Room, seat: Seat, move: Move, now: number, auto = false) {
  if (room.phase !== "choose") throw new GameError("이번 라운드의 선택이 끝났어요.", 409);
  if (room.pending[seat.id]) return;
  if (!move || !Number.isInteger(move.card) || !seat.hand.includes(move.card)) throw new GameError("손에 남은 바위 카드를 선택해 주세요.");
  if (!Number.isInteger(move.lane) || move.lane < 0 || move.lane >= room.piles.length) throw new GameError("받침대를 선택해 주세요.");
  if (!["normal", "rainbow", "pass"].includes(move.tactic)) throw new GameError("사용할 칩을 확인해 주세요.");
  if (move.tactic !== "normal" && seat[move.tactic] < 1) throw new GameError("이 특수 칩을 모두 사용했어요.");
  room.pending[seat.id] = { card: move.card, lane: move.lane, tactic: move.tactic, auto };
  if (Object.keys(room.pending).length === room.seats.length) settle(room, now);
}
export function total(pile: number[]) { return pile.reduce((a, b) => a + b, 0); }
export function riskLane(room:Room) {
  return room.riskStart===undefined || !room.piles.length ? null : (room.riskStart+room.round-1)%room.piles.length;
}
type OrderedMove = { move: Move; priority: number };
const tacticOrder: Record<Tactic, number> = { rainbow: 0, normal: 1, pass: 2 };
export function comparePlacement(a: OrderedMove, b: OrderedMove) {
  const group = tacticOrder[a.move.tactic] - tacticOrder[b.move.tactic];
  const weight = a.move.tactic === "pass" ? a.move.card - b.move.card : b.move.card - a.move.card;
  return group || weight || a.priority - b.priority;
}
export function placementPenalty(weight:number, count:number, card:number, risk:boolean) {
  return weight + card >= 13 ? count + Number(risk) : 0;
}
function settle(room: Room, now: number) {
  const danger = riskLane(room);
  const order = room.seats.map((seat, i) => ({ seat, move: room.pending[seat.id], priority: (i - room.first + room.size) % room.size }));
  order.sort(comparePlacement);
  const steps: Step[] = [];
  for (const { seat, move } of order) {
    seat.hand.splice(seat.hand.indexOf(move.card), 1);
    if (move.tactic !== "normal") seat[move.tactic]--;
    const pile = room.piles[move.lane], before = total(pile);
    const penalty = placementPenalty(before, pile.length, move.card, move.lane === danger);
    if (penalty) { seat.score += penalty; pile.length = 0; }
    pile.push(move.card);
    steps.push({ ...move, id: seat.id, before, after: total(pile), penalty });
  }
  room.history.push({ round: room.round, steps });
  room.pending = {}; room.ready = [];
  const done = room.round === profile(room.size).rounds;
  room.phase = done ? "finished" : "reveal";
  room.until = done ? 0 : now + REVEAL_MS;
}
function nextRound(room: Room, now: number) {
  room.round++; room.first = (room.initialLead + room.round - 1) % room.size;
  room.pending = {}; room.ready = []; room.phase = "choose"; room.until = now + PICK_MS;
}
export function acknowledge(room: Room, id: string, now: number) {
  if (room.phase !== "reveal" && room.phase !== "finished") throw new GameError("라운드 결과가 나오면 진행할 수 있어요.", 409);
  if (!room.ready.includes(id)) room.ready.push(id);
  if (room.ready.length !== room.seats.length) return;
  if (room.phase === "finished") startMatch(room, now);
  else nextRound(room, now);
}
export function automaticMove(room: Room, seat: Seat): Move {
  // Timeout play is identical for every seat, uses public piles only, and saves special chips.
  const lane = room.piles.map(total).reduce((best, x, i, all) => x < all[best] ? i : best, 0);
  return { card: Math.min(...seat.hand), lane, tactic: "normal" };
}
export function advanceClock(room: Room, now: number) {
  if (!room.until || now < room.until) return false;
  if (room.phase === "choose") {
    const missing = room.seats.filter(seat => !room.pending[seat.id]);
    for (const seat of missing) submit(room, seat, automaticMove(room, seat), now, true);
  } else if (room.phase === "reveal") nextRound(room, now);
  else return false;
  return true;
}
export function visible(room: Room, id: string) {
  const me = room.seats.find(s => s.id === id);
  if (!me) throw new GameError("이 브라우저의 참가 정보를 찾을 수 없어요.", 403);
  return {
    code: room.code, size: room.size, phase: room.phase, matchId: room.matchId, round: room.round,
    host: room.host, riskLane:riskLane(room), first: room.seats[room.first]?.id ?? "", piles: room.piles, history: room.history, until: room.until,
    seats: room.seats.map(s => ({ id: s.id, name: s.name, score: s.score, locked: !!room.pending[s.id], ready: room.ready.includes(s.id) })),
    me: { id: me.id, hand: [...me.hand], rainbow: me.rainbow, pass: me.pass, choice: room.pending[id] ?? null },
  };
}
export type View = ReturnType<typeof visible>;
