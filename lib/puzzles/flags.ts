import { randomIndex } from "../heavy13";

import catalog from "./flag-catalog.json";

type FlagCard = readonly [code:string,name:string];
const flags = catalog as unknown as readonly FlagCard[];
const lookalikes:Readonly<Record<string,string>>={ID:"MC",TD:"RO",HM:"AU",BL:"FR",GF:"FR",GP:"FR",MF:"FR",PM:"FR",RE:"FR",WF:"FR",YT:"FR",BQ:"NL",SH:"GB",UM:"US"};
export function flagGroup(code:string) { return lookalikes[code]??code; }

export type MemoryFlags = {
  kind:"world-flags";
  choices:FlagCard[];
  sequence:FlagCard[];
  positions:number[];
  pickCount?:number;
  fullCatalog?:true;
  starts:number;
  speed:number;
};

function shuffle<T>(items: readonly T[]) {
  const list=[...items];
  for(let i=list.length-1;i>0;i--){
    const j=randomIndex(i+1);
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}

export function createFlagRecall(now:number) {
  const choices=shuffle(flags);
  const chosen=new Set<string>();
  const sequence:FlagCard[]=[];
  for(const flag of choices){
    const group=flagGroup(flag[0]);
    if(chosen.has(group))continue;
    chosen.add(group);
    sequence.push(flag);
    if(sequence.length===10)break;
  }
  const pickCount=5;
  const distractors:FlagCard[]=[];
  for(const flag of choices){
    const group=flagGroup(flag[0]);
    if(chosen.has(group))continue;
    chosen.add(group);
    distractors.push(flag);
    if(distractors.length===25)break;
  }
  const orderedChoices=shuffle([...shuffle(sequence).slice(0,pickCount),...distractors]);
  const problem:MemoryFlags={kind:"world-flags",choices:orderedChoices,sequence,positions:[],pickCount,starts:now+4000,speed:1000};
  const solution=orderedChoices.flatMap((flag,i)=>sequence.includes(flag)?[i]:[]);
  return {problem,solution};
}

export function recallEnds(problem:MemoryFlags) {
  return problem.starts+problem.sequence.length*problem.speed;
}

export function flagSprite(code:string) {
  const index=flags.findIndex(flag=>flag[0]===code);
  return ((index%16)/15*100)+"% "+(Math.floor(index/16)/15*100)+"%";
}
