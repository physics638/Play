import "./harbor-base.css";
import "./harbor-isles.css";

export const metadata = {
  title: "항로 · PLAY",
  description: "섬과 섬 사이, 항로를 교환해 화물을 옮기는 항해 퍼즐",
  icons: { icon: "/harbor/favicon.svg" },
};

export default function HarborLayout({ children }: { children: React.ReactNode }) {
  return children;
}
