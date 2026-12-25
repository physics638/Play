import { createEquation,validEquation } from "./equation-lights";
import type { EquationProblem } from "./equation-lights";
import { createBundle, matchesTower, traceBundle } from "./bundle-tower";
import type { BundleTower } from "./bundle-tower";
import { traceStacks } from "./stack-tower";
import type { StackTower } from "./stack-tower";
import { createFlagRecall, flagGroup } from "./flags";
import type { MemoryFlags } from "./flags";
import { createLink, correctLink, validLinkSize } from "./link";
import type { LinkProblem } from "./link";
import { SEMANTIC_BANK, WORD_ALIASES } from "./semantic-bank";
import { isWordAnswer, packWord, unpackWord } from "./semantic";
import type { SemanticWord } from "./semantic";
import { randomIndex } from "../heavy13";
import { isExtraGame } from "../extra-games";
import type { ExtraId } from "../extra-games";

export const FLAG_COLORS = ["파랑", "주황", "초록", "보라"] as const;
export const FLAG_SYMBOLS = ["●", "▲", "◆", "✚"] as const;
export const FLAG_SHAPES = ["원", "삼각형", "마름모", "십자"] as const;

type Flag = { ground: number; badge: number; shape: number; diagonal: boolean };
export type FlagsProblem = {
  kind: "world-flags"; rows: Flag[][]; start: number; end: number; diagonal: number; shapes: number;
};
export type WordProblem = { kind:"hidden-word"; clues:string[]; words:string[] };
export const TOWER_OPERATORS = ["+", "−", "×"] as const;
type TowerBlock = { value: number; op: number };
export type TowerProblem = {kind:"equation-tower"; blocks:TowerBlock[]; height:number; checkpointFloor:number; checkpoint:number; target:number};
export type ExtraProblem = FlagsProblem | MemoryFlags | WordProblem | SemanticWord | TowerProblem | StackTower | BundleTower | LinkProblem | EquationProblem;

export function towerFloors(problem:TowerProblem, values:number[]) {
  const n=problem.blocks.length;
  const floors=new Array<number>(problem.height).fill(-1);
  for(const value of values){
    const floor=Math.floor(value/n);
    if(floor>=0 && floor<floors.length)floors[floor]=value%n;
  }
  return floors;
}
export function towerValues(problem:TowerProblem, floors:number[]) {
  return floors.flatMap((block,i)=>block>=0?[i*problem.blocks.length+block]:[]);
}
export function towerTotals(problem:Pick<TowerProblem,"blocks">, floors:number[]) {
  let total=0;
  const result:number[]=[];
  for(const [i, index] of floors.entries()){
    if(index<0) break;
    const block=problem.blocks[index];
    total=i===0?block.value:block.op===0?total+block.value:block.op===1?total-block.value:total*block.value;
    result.push(total);
  }
  return result;
}
function createWord(round:number) {
  const group=SEMANTIC_BANK[round-1];
  const [answer,...associations]=group[randomIndex(group.length)];
  const problem:SemanticWord={kind:"hidden-word",associations};
  return {problem,solution:packWord(answer)};
}

function testFlags(problem: FlagsProblem, path: Flag[]) {
  return path[0].ground===problem.start &&
    path[2].badge===problem.end &&
    path.slice(1).every((flag,i)=>flag.ground===path[i].badge) &&
    path.filter(flag=>flag.diagonal).length===problem.diagonal &&
    new Set(path.map(flag=>flag.shape)).size===problem.shapes;
}
export function makeExtraProblem(game: Exclude<ExtraId,"russian-roulette"|"piggy-bank"|"card-janggi">, round: number, now:number, linkShape?:number) {
  if (game==="equation-traffic") return createEquation(round);
  if (game==="color-link") return createLink(round,linkShape);
  if (game==="equation-tower") return createBundle(round+2,true);
  if (game==="hidden-word") return createWord(round);
  return createFlagRecall(now);
}
export function isExtraProblem(problem: {kind: string}): problem is ExtraProblem {
  return isExtraGame(problem.kind)&&problem.kind!=="piggy-bank"&&problem.kind!=="card-janggi"&&problem.kind!=="russian-roulette";
}
export function validExtraMove(problem: ExtraProblem, values: number[]) {
  if(problem.kind==="equation-traffic")return validEquation(problem,values);
  if(problem.kind==="color-link")return validLinkSize(problem,values);
  if(problem.kind==="equation-tower"){
    if("bundle" in problem)return values.length>0&&traceBundle(problem,values)!==null;
    if("stacks" in problem)return values.length>0&&traceStacks(problem,values)!==null;
    if(values.length!==problem.height||values.some(v=>v<0||v>=problem.height*problem.blocks.length))return false;
    const floors=towerFloors(problem, values);
    return floors.every(v=>v>=0)&&new Set(floors).size===floors.length;
  }
  if(problem.kind==="hidden-word")return "associations" in problem ? isWordAnswer(values) : values.length===1&&values[0]>=0&&values[0]<problem.words.length;
  if("sequence" in problem){
    const n=problem.choices.length;
    if(problem.pickCount!==undefined)return values.length===problem.pickCount && new Set(values).size===values.length && values.every(v=>v>=0&&v<n);
    return values.length===problem.positions.length &&
      values.every(v=>v>=0&&v<n*problem.positions.length) &&
      new Set(values.map(v=>Math.floor(v/n))).size===values.length &&
      new Set(values.map(v=>v%n)).size===values.length;
  }
  const columns=problem.rows[0].length;
  return values.length===3 && new Set(values.map(v=>Math.floor(v/columns))).size===3 &&
    values.every(v=>v>=0 && v<3*columns);
}
export function correctExtraMove(problem: ExtraProblem, values: number[], solution: number[]) {
  if(problem.kind==="equation-traffic")return values.length===solution.length&&values.every((v,i)=>v===solution[i]);
  if(problem.kind==="color-link")return correctLink(problem,values);
  if(problem.kind==="equation-tower"){
    if("bundle" in problem) {
      const stacks=traceBundle(problem,values);
      return stacks!==null&&matchesTower(problem,stacks);
    }
    const floors="stacks" in problem?traceStacks(problem,values)?.[0]:towerFloors(problem,values);
    if(!floors||floors.length!==problem.height)return false;
    const totals=towerTotals(problem,floors);
    return totals[problem.checkpointFloor-1]===problem.checkpoint&&totals.at(-1)===problem.target;
  }
  if(problem.kind==="hidden-word"){
    if(!("associations" in problem))return values[0]===solution[0];
    const answer=unpackWord(solution), guess=unpackWord(values);
    return guess===answer || (WORD_ALIASES[answer]?.includes(guess)??false);
  }
  if("sequence" in problem&&problem.fullCatalog){
    if(!validExtraMove(problem,values))return false;
    const groups=values.map(i=>flagGroup(problem.choices[i][0]));
    const seen=new Set(problem.sequence.map(flag=>flagGroup(flag[0])));
    return new Set(groups).size===groups.length&&groups.every(group=>seen.has(group));
  }
  if("sequence" in problem)return values.length===solution.length&&
    (problem.pickCount!==undefined?new Set(values).size===values.length&&values.every(v=>solution.includes(v)):values.every((v,i)=>v===solution[i]));
  const columns=problem.rows[0].length;
  return testFlags(problem,values.map(v=>problem.rows[Math.floor(v/columns)][v%columns]));
}
