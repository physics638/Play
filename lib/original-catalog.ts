export type OriginalGame = {
  id: string;
  name: string;
  genre: string;
  players: string;
  image: string;
  href: string;
  summary: string;
  modes: readonly string[];
  tone: string;
};

export const ORIGINAL_GAMES: readonly OriginalGame[] = [
  {
    id: "harbor",
    name: "항로",
    genre: "항해 퍼즐",
    players: "1–4인",
    image: "/lobby/harbor.webp",
    href: "https://play-harbor-atlas.voyagerootx.chatgpt.site/",
    summary: "섬과 섬 사이, 항로를 교환해 화물을 옮기는 항해 퍼즐",
    modes: ["오늘의 항로 · 1인", "모두의 항로 · 2–4인"],
    tone: "#167b6d",
  },
] as const;
