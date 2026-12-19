import type { EquationFeedback } from "./equation-lights";
import type { SpecialView, TowerGoal } from "../special";
import type { VersusView } from "../versus";
import type { ExtraProblem } from "./extra";
import type { SymmetryProblem } from "./symmetry";
import type { WallBoard } from "../wall-go";
import type { View } from "../heavy13";
import type { FenceMode, GameId } from "../game-catalog";

export const MARKS = ["●", "▲", "◆"] as const;
export const MARK_NAMES = ["원", "삼각형", "마름모"] as const;
export const CODE_COLORS = ["파랑", "주황", "초록"] as const;
export type Card = { value: number; mark: number; color?: number };
export type ClueKey = "sum" | "span" | "odd" | "outer" | "inner" | "gap1" | "gap2" | "gap3" | "gap4" | "alternating" | "mark0" | "mark1" | "mark2" | "adjacent" | "meanRemainder" | "outerMiddle" | "colorBalance" | "colorValue" | "colorEcho" | "zigzag" | "shapeValue" | "shapeEcho";
export type Clue = { key: ClueKey; value: number };
export type Problem = ExtraProblem | SymmetryProblem | { kind: "secret-code"; cards: Card[]; slots?:number; clues: Clue[] } | { kind: "loop-fence"; size: number; clues: (number|null)[] };
export function clueText({key,value}: Clue) {
  switch(key) {
    case "meanRemainder": return "다섯 수의 합을 9로 나눈 나머지는 "+value+"입니다.";
    case "outerMiddle": return "양 끝 두 수의 합에서 가운데 수의 두 배를 빼면 "+value+"입니다.";
    case "colorBalance": return "파랑 카드 장수에서 주황 카드 장수를 빼면 "+value+"입니다.";
    case "colorValue": return "파랑 카드의 숫자 합에서 주황 카드의 숫자 합을 빼면 "+value+"입니다.";
    case "colorEcho": return "숫자순으로 놓았을 때 색이 같은 이웃 카드 쌍은 "+value+"개입니다.";
    case "shapeValue": return "● 카드의 숫자 합에서 ▲ 카드의 숫자 합을 빼면 "+value+"입니다.";
    case "shapeEcho": return "숫자순으로 놓았을 때 도형이 같은 이웃 카드 쌍은 "+value+"개입니다.";
    case "zigzag": return "두 번째와 네 번째 수를 더해 두 배로 만든 뒤 가운데 수를 빼면 "+value+"입니다.";
    case "sum": return "고른 수를 모두 더하면 "+value+"입니다.";
    case "outer": return "가장 작은 수와 가장 큰 수의 합은 "+value+"입니다.";
    case "inner": return "양 끝을 제외한 수를 모두 더하면 "+value+"입니다.";
    case "span": return "가장 큰 수와 가장 작은 수의 차이는 "+value+"입니다.";
    case "odd": return "홀수 카드는 "+value+"장입니다.";
    case "gap1": return "두 번째 수는 첫 번째 수보다 "+value+"만큼 큽니다.";
    case "gap2": return "세 번째 수는 두 번째 수보다 "+value+"만큼 큽니다.";
    case "gap3": return "네 번째 수는 세 번째 수보다 "+value+"만큼 큽니다.";
    case "gap4": return "다섯 번째 수는 네 번째 수보다 "+value+"만큼 큽니다.";
    case "alternating": return "작은 수부터 ＋, −, ＋, −, ＋로 계산하면 "+value+"입니다.";
    case "adjacent": return "차이가 1인 이웃한 숫자 쌍은 "+value+"개입니다.";
    default: {const m=Number(key.slice(4)); return MARKS[m]+" "+MARK_NAMES[m]+" 카드는 "+value+"장입니다.";}
  }
}
export type PuzzleMove = { attempt: number; values: number[]; skip?: boolean; estimate?:number };
export type Status = "trying" | "correct" | "missed" | "skipped" | "timeout";
export type Progress = { attempts: number; status: Status; points: number; values: number[]; estimate?:number; feedback?:EquationFeedback[] };
export type PuzzleRecord = {round:number; problem:Problem; solution:number[]; results:{id:string;status:Status;points:number;attempts:number}[]};
export type PuzzleView = { problem:Problem; me:Progress; records:PuzzleRecord[] };
export type GameView = View & { game: GameId; fenceMode?:FenceMode; solo: boolean; puzzle?: PuzzleView; versus?:VersusView; special?:SpecialView; towerGoal?:TowerGoal; wall?: WallBoard };
export const statusLabel:Record<Status,string> = { trying:"풀이 중", correct:"정답", missed:"기회 소진", skipped:"넘김", timeout:"시간 종료" };
