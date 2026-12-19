import { randomIndex } from "../heavy13";
import { normalize, pack, rotated, SIDE } from "./symmetry";
import type { Cell, SymmetryProblem } from "./symmetry";

function shuffle<T>(items:T[]) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=randomIndex(i+1);[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
// Centered rows have a vertical reflection axis. Each template fits the play mat.
const rows = [
  [[2,4,4,2],[3,5,3,1],[2,4,4,4],[3,3,5,3]],
  [[2,4,6,4,2],[3,5,5,3],[4,4,6,4],[3,5,3,5,3]],
  [[3,5,7,5,3],[2,4,6,6,4,2],[4,6,4,6,4],[3,5,5,7,5]]
];
function split(target:number[], count:number) {
  const order=shuffle(target), groups=order.slice(0,count).map(v=>[v]);
  const free=new Set(order.slice(count));
  while(free.size){
    const bySize=shuffle(groups).sort((a,b)=>a.length-b.length);
    let extended=false;
    for(const group of bySize){
      const options=group.flatMap(v=>[v-SIDE,v+SIDE,v%SIDE?v-1:-1,v%SIDE<SIDE-1?v+1:-1]).filter(v=>free.has(v));
      if(!options.length)continue;
      const v=options[randomIndex(options.length)];group.push(v);free.delete(v);extended=true;break;
    }
    if(!extended)return null;
  }
  return groups.every(g=>g.length>=2&&g.length<=7)?groups:null;
}
export function symmetryProblem(round:number):{problem:SymmetryProblem;solution:number[]} {
  const count=round+2, patterns=rows[round-1], widths=patterns[randomIndex(patterns.length)], w=Math.max(...widths);
  const cells=widths.flatMap((width,y)=>Array.from({length:width},(_,x)=>y*SIDE+(w-width)/2+x));
  let groups:number[][]|null=null;
  for(let attempt=0;!groups&&attempt<40;attempt++)groups=split(cells,count);
  // A serpentine traversal of a 4-by-count rectangle also gives a connected partition.
  if(!groups){
    const path=Array.from({length:count*4},(_,i)=>{const y=Math.floor(i/count);return y*SIDE+(y%2?count-1-i%count:i%count);});
    groups=Array.from({length:count},(_,i)=>path.slice(i*4,i*4+4));
  }
  const solution:number[]=[];
  const pieces=shuffle(groups).map((group,i)=>{
    const coords=group.map((v):Cell=>[v%SIDE,Math.floor(v/SIDE)]), turns=randomIndex(4);
    const anchor=Math.min(...coords.map(c=>c[1]))*SIDE+Math.min(...coords.map(c=>c[0]));
    solution.push(pack(i,(4-turns)%4,anchor+SIDE));return rotated(normalize(coords),turns);
  });
  return {problem:{kind:"symmetry",pieces},solution};
}
