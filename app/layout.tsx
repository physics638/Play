import type { Metadata } from "next";
import "./globals.css";
import "./arcade.css";
import "./puzzle-boards.css";
import "./wall-go.css";
import "./symmetry.css";
import "./lobby-shelf.css";
import "./extra-games.css";
import "./night.css";
import "./morning.css";

export const metadata: Metadata = {
  title: "play",
  description: "카드를 펼쳐 게임을 고르고, 혼자 연습하거나 친구들과 한 판 즐겨보세요.",
  icons: { icon: "/favicon.svg" }
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="ko"><body>{children}</body></html>;
}
