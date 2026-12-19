import { profile, SIZES } from "./heavy13";
import type { PlayerCount } from "./heavy13";

import { isWallGame, WALL_GAMES, WALL_SIZES, WALL_TURN_SECONDS, wallSide, isWallSize } from "./wall-go";

import { EXTRA_GAMES, isExtraGame } from "./extra-games";
import type { ExtraId } from "./extra-games";

export const GAME_IDS = ["heavy13", "secret-code", "loop-fence", ...WALL_GAMES, "symmetry", ...(Object.keys(EXTRA_GAMES) as ExtraId[])] as const;
export type GameId = typeof GAME_IDS[number];
export type PuzzleId = "secret-code" | "loop-fence" | "symmetry" | ExtraId;
export function gameSizes(game: GameId): readonly PlayerCount[] {
  if(game==="russian-roulette")return [4,6];
  if(game==="color-link"||game==="card-janggi")return [2];
  if(game==="symmetry"||isExtraGame(game))return [2,3,4,5,6];
  return isWallGame(game) ? WALL_SIZES : SIZES;
}
export function supportsSize(game: GameId, n: unknown): n is PlayerCount {
  return gameSizes(game).includes(n as PlayerCount);
}
export function fitSize(game: GameId, n: number): PlayerCount {
  const choices = gameSizes(game);
  return choices.reduce((best, current) => Math.abs(n - current) < Math.abs(n - best) ? current : best);
}
export function isGame(value: unknown): value is GameId {
  return GAME_IDS.includes(value as GameId);
}
export const GAMES = {
  ...EXTRA_GAMES,
  symmetry: {name:"대칭 퍼즐",type:"유배지 매치",genre:"도형 퍼즐",image:"/symmetry.webp",tagline:"반으로 접으면 겹치는 하나의 모양",guide:"모든 조각을 돌리고 옮겨 변끼리 붙이세요. 반으로 접었을 때 윤곽이 정확히 겹치면 정답이에요."},
  heavy13: { name: "무거운 13", type: "감옥 매치", genre: "수 싸움", image: "/heavy-stones.webp", tagline: "상대의 바위를 예측하는 무게 싸움",
    guide: "내 바위를 받침대에 끌어 놓으세요. 합이 13 이상이 되면 먼저 놓인 바위 수만큼 벌점을 받고, 위험 받침대에서는 1점이 더해집니다." },
  "secret-code": { name: "비밀 코드", type: "유배지 매치", genre: "논리 추리", image: "/secret-code.webp", tagline: "숫자·색·도형으로 푸는 다섯 장의 암호",
    guide: "숫자·색·도형 단서를 함께 해석해 다섯 장을 모으세요. 고른 카드는 작은 수부터 정렬되고 정답 조합은 하나입니다." },
  "wall-go-1": { name: "벽바둑 1", type: "시즌 2 · 감옥 매치", genre: "영역 전략", image: "/wall-go-1.webp",
    tagline: "말 한 걸음, 벽 한 면으로 넓히는 내 땅", guide: "내 말을 한두 칸 옮기고 도착한 칸의 한쪽에 벽을 세우세요. 한 칸 갔다가 돌아와 같은 자리에서 벽을 세울 수도 있어요." },
  "wall-go-2": { name: "벽바둑 2", type: "시즌 3 · 감옥 매치", genre: "영역 전략", image: "/wall-go-2.webp",
    tagline: "직진하는 네모와 모서리를 도는 동그라미", guide: "네모는 직선으로 한두 칸, 동그라미는 한 칸 후 옆으로 꺾어 한 칸 더 갈 수 있어요. 옮긴 말 곁에 벽을 세워 내 땅을 만드세요." },
  "loop-fence": { name: "울타리 치기", type: "유배지 매치", genre: "공간 퍼즐", image: "/loop-fence.webp", tagline: "격자 위에서 완성하는 하나의 고리",
    guide: "숫자는 그 칸의 네 변 중 울타리가 놓일 개수입니다. 손가락으로 점과 점을 이어 고리 하나를 완성하세요." }
} as const;
export const PUZZLE_ROUNDS = 3;
export const CODE_ROUNDS = [
  { cards: 16, clues: 5 },
  { cards: 18, clues: 5 },
  { cards: 26, clues: 6 },
] as const;
export const codeDeckProgression = CODE_ROUNDS.map(round => round.cards).join(" → ");
export const FENCE_MODES = ["course", 3, 4, 5, 10, 15] as const;
export type FenceMode = typeof FENCE_MODES[number];
export function isFenceMode(value:unknown):value is FenceMode { return FENCE_MODES.includes(value as FenceMode); }
export const DEFAULT_FENCE: FenceMode = 10;
export function fenceLabel(mode:FenceMode) { return mode==="course"?"3×3 → 4×4 → 5×5":mode+"×"+mode; }
export function puzzleSeconds(game:PuzzleId,mode:FenceMode="course") {
  if(game==="color-link")return 600;
  if(game==="equation-tower")return 420;
  if(game==="symmetry"||isExtraGame(game))return 240;
  return game==="secret-code"?240:mode===15?1800:mode===10?900:180;
}
export function gameSetup(game:GameId,size:PlayerCount,mode:FenceMode=DEFAULT_FENCE) {
  if(isWallGame(game)){
    const side=wallSide(isWallSize(size)?size:4);
    return {rounds:1,seconds:WALL_TURN_SECONDS,material:side+"×"+side+" · 1인당 말 "+(size===2?4:2)+"개"};
  }
  if(game==="card-janggi")return {rounds:1,seconds:45,material:EXTRA_GAMES[game].material};
  if(game==="piggy-bank")return {rounds:size*2,seconds:30,material:EXTRA_GAMES[game].material};
  if(game==="russian-roulette")return {rounds:3,seconds:35,material:EXTRA_GAMES[game].material};
  if(isExtraGame(game))return {rounds:PUZZLE_ROUNDS,seconds:puzzleSeconds(game),material:EXTRA_GAMES[game].material};
  if(game==="symmetry")return {rounds:PUZZLE_ROUNDS,seconds:puzzleSeconds(game),material:"조각 3 → 4 → 5개"};
  if(game==="heavy13")return {rounds:profile(size).rounds,seconds:60,material:"받침대 "+profile(size).lanes+"개"};
  return {rounds:PUZZLE_ROUNDS,seconds:puzzleSeconds(game,mode),material:game==="secret-code"?"후보 카드 "+codeDeckProgression+"장":"격자 "+fenceLabel(mode)};
}
