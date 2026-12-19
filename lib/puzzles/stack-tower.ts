export type TowerBlock = { value:number; op:number };
export type StackTower = {
  kind:"equation-tower"; blocks:TowerBlock[]; stacks:number[][];
  height:number; checkpointFloor:number; checkpoint:number; target:number; budget:number;
};

const pegs=4;
const moveSpace=pegs**2;
export const towerPegNames=["A","B","C","D"] as const;

export function stackMove(from:number,to:number,step:number) {
  return step*moveSpace+from*pegs+to;
}

export function traceStacks(problem:StackTower,raw:number[]) {
  if(raw.length>problem.budget)return null;
  const values=[...raw].sort((a,b)=>a-b);
  const stacks=problem.stacks.map(pile=>[...pile]);
  for(const [i,n] of values.entries()){
    if(!Number.isInteger(n)||n<0||Math.floor(n/moveSpace)!==i)return null;
    const source=Math.floor(n%moveSpace/pegs), destination=n%pegs;
    if(source===destination||!stacks[source].length)return null;
    stacks[destination].push(stacks[source].pop()!);
  }
  return stacks;
}
