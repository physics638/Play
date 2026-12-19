import { randomIndex } from "../heavy13";

export const stackOperators = ["", "+", "−", "×", "÷"] as const;
type Block = { value:number; op:number };

export type BundleTower = {
  kind:"equation-tower"; bundle:true; blocks:Block[]; stacks:number[][]; height:number; target:number;
};

type Lift = {from:number;to:number;count:number;flip:boolean};
const moveSpace=4*4*9*2;
export const stackMoveLimit=20;

function shuffled<T>(list:T[]) {
  for(let i=list.length-1;i>0;i--) {
    const j=randomIndex(i+1);
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}

export function bundleValue(blocks:Block[],pile:number[]) {
  const top=pile.at(-1);
  if(top===undefined||blocks[top].op!==0)return null;
  let sum=0, term=blocks[top].value;
  for(let i=pile.length-2;i>=0;i--) {
    const {value,op}=blocks[pile[i]];
    if(op===0)return null;
    if(op===3)term*=value;
    else if(op===4)term/=value;
    else {sum+=term;term=op===1?value:-value;}
  }
  return sum+term;
}

export function matchesTower(problem:BundleTower,stacks:number[][]) {
  return stacks.some(pile=>pile.length===problem.height&&Math.abs((bundleValue(problem.blocks,pile)??Infinity)-problem.target)<1e-8);
}

function lift(stacks:number[][],{from,to,count,flip}:Lift) {
  if(count<1||count>stacks[from].length||(from===to&&(!flip||count===1)))return false;
  const group=stacks[from].splice(-count);
  if(flip)group.reverse();
  stacks[to].push(...group);
  return true;
}

export function encodeLift(step:number,{from,to,count,flip}:Lift) {
  return step*moveSpace+(((from*4+to)*9+(count-1))*2)+Number(flip);
}

export function traceBundle(problem:BundleTower,raw:number[]) {
  if(raw.length>stackMoveLimit)return null;
  const stacks=problem.stacks.map(pile=>[...pile]);
  const actions=[...raw].sort((a,b)=>a-b);
  for(const [step,value] of actions.entries()){
    if(!Number.isInteger(value)||value<0||Math.floor(value/moveSpace)!==step)return null;
    const code=value%moveSpace, pair=Math.floor(code/18);
    if(!lift(stacks,{from:Math.floor(pair/4),to:pair%4,count:Math.floor((code%18)/2)+1,flip:code%2===1}))return null;
  }
  return stacks;
}

function* legalLifts(stacks:number[][]):Generator<number[][]>{
  for(let from=0;from<stacks.length;from++)for(let count=1;count<=stacks[from].length;count++){
    for(let to=0;to<stacks.length;to++)for(const flip of [false,true]){
      if((flip&&count===1)||(from===to&&!flip))continue;
      const next=stacks.map(pile=>[...pile]);
      if(lift(next,{from,to,count,flip}))yield next;
    }
  }
}
export function solvesInTwoLifts(problem:BundleTower){
  if(matchesTower(problem,problem.stacks))return true;
  for(const first of legalLifts(problem.stacks)){
    if(matchesTower(problem,first))return true;
    for(const second of legalLifts(first))if(matchesTower(problem,second))return true;
  }
  return false;
}

export function createBundle(round:number,advanced=false) {
  const height=round+2;
  const blocks=Array.from({length:9},(_,i)=>({value:randomIndex(9)+1,op:i<3?0:[1,2,3,1,3,4][i-3]}));
  const plain=randomIndex(3);
  const operations=shuffled([3,4,5,6,7,8]).slice(0,height-1);
  const division=operations.find(id=>blocks[id].op===4);
  if(division!==undefined){
    operations.splice(operations.indexOf(division),1);
    operations.push(division);
    blocks[division].value=2+randomIndex(5);
    blocks[plain].value=blocks[division].value*(2+randomIndex(5));
  }
  const goal=[...operations,plain];
  const target=bundleValue(blocks,goal)!;
  const others=shuffled(blocks.map((_,i)=>i).filter(i=>!goal.includes(i)));
  const original=[goal,others.slice(0,2),others.slice(2,4),others.slice(4)];
  const problem:BundleTower={kind:"equation-tower",bundle:true,blocks,stacks:[],height,target};
  let fallback:{problem:BundleTower;solution:number[]}|undefined;
  for(let attempt=0;attempt<(advanced?32:20);attempt++){
    const stacks=original.map(pile=>[...pile]);
    const steps:Lift[]=[];
    for(let n=0;n<4+round;n++){
      const sources=[0,1,2,3].filter(i=>stacks[i].length);
      const from=sources[randomIndex(sources.length)],to=(from+1+randomIndex(3))%4;
      const count=1+randomIndex(stacks[from].length), flip=randomIndex(2)===1;
      lift(stacks,{from,to,count,flip});
      steps.unshift({from:to,to:from,count,flip});
    }
    if(matchesTower(problem,stacks))continue;
    const candidate={problem:{...problem,stacks},solution:steps.map((action,i)=>encodeLift(i,action))};
    if(!advanced||!solvesInTwoLifts(candidate.problem))return candidate;
    fallback=candidate;
  }
  if(fallback)return fallback;
  // B already contains blocks, so adding the target tower to it hides the answer.
  lift(original,{from:0,to:1,count:height,flip:false});
  problem.stacks=original;
  return {problem,solution:[encodeLift(0,{from:1,to:0,count:height,flip:false})]};
}
