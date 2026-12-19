import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SimilarityTool } from "@/components/game/SimilarityTool";

export const metadata={title:"한글 단어 유사도 · play"};

export default function WordSimilarityPage(){
  return <main className="wrap game-main similarity-page">
    <Link href="/?game=hidden-word" className="text-btn"><ArrowLeft size={15}/>히든 워드 로비</Link>
    <div className="game-heading"><div><h1>한글 단어 유사도</h1><p>단어 두 개를 입력해 히든 워드에 나오는 연관도를 확인하세요.</p></div></div>
    <SimilarityTool/>
  </main>;
}
