import { GAME_IDS, GAMES, isGame } from "./game-catalog";
import type { GameId } from "./game-catalog";

export const UPCOMING = {
  "world-flags": { name: "만국기", genre: "관찰" },
  "point-omok": { name: "포인트 오목", genre: "보드 전략" },
  "russian-roulette": { name: "러시안 룰렛", genre: "심리전" },
  "piggy-bank": { name: "돼지 저금통", genre: "수 싸움" },
  "hidden-word": { name: "히든 워드", genre: "단어 추리" },
  "equation-tower": { name: "수식의 탑", genre: "수리 퍼즐" },
  "card-janggi": { name: "카드 장기", genre: "카드 전략" },
  "color-link": { name: "컬러 링크", genre: "색깔 퍼즐" },
  "equation-traffic": { name: "수식 신호등", genre: "수리 퍼즐" }
} as const;

export type UpcomingId = keyof typeof UPCOMING;
export type LobbyGameId = GameId | UpcomingId;
export const UPCOMING_IDS = (Object.keys(UPCOMING) as UpcomingId[]).filter(id => !isGame(id));
export const LOBBY_GAME_IDS: readonly LobbyGameId[] = [...GAME_IDS, ...UPCOMING_IDS];

export function isUpcoming(id: unknown): id is UpcomingId {
  return typeof id === "string" && !isGame(id) && Object.hasOwn(UPCOMING, id);
}
export function lobbyCard(id: LobbyGameId) {
  if (isGame(id)) return GAMES[id];
  return { ...UPCOMING[id], image: "/lobby/" + id + ".webp" };
}
