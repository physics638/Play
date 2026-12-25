import { linkLayout,linkLayoutCount } from "../link-layouts";
import { randomIndex } from "../heavy13";

export type LinkProblem = {
  kind:"color-link";
  side:number;
  blocked?:number[];
  layoutName?:string;
  minLength?:number;
  fullCoverage?:boolean;
  pairs:{from:number;to:number|null;relay:number|null;turns?:number;color?:number}[];
};

export function linkAdjacent(side:number,a:number,b:number) {
  return Math.abs(Math.floor(a/side)-Math.floor(b/side)) + Math.abs(a%side-b%side)===1;
}
export function encodeLink(problem:LinkProblem,paths:number[][]) {
  const cells=problem.side**2;
  return paths.flatMap((path,color)=>path.map((cell,step)=>(color*cells+step)*cells+cell));
}
export function decodeLink(problem:LinkProblem,values:number[]) {
  const cells=problem.side**2;
  const paths=problem.pairs.map(()=>[] as number[]);
  for(const n of values){
    if(!Number.isInteger(n) || n<0 || n>=paths.length*cells*cells)continue;
    const color=Math.floor(n/(cells*cells)), step=Math.floor(n/cells)%cells;
    paths[color][step]=n%cells;
  }
  return paths;
}

export function countLinkTurns(path:number[]) {
  let count=0;
  for(let i=2;i<path.length;i++)if(path[i]-path[i-1]!==path[i-1]-path[i-2])count++;
  return count;
}

function createClassicPractice(round:number) {
  const side=7, cells=side**2;
  let snake=Array.from({length:cells},(_,i)=>{
    const row=Math.floor(i/side), column=i%side;
    return side*row+(row%2===0?column:side-1-column);
  });
  // Reconnect one endpoint to a nonconsecutive neighbor, keeping the whole board covered.
  for(let step=0;step<cells*7;step++){
    if(randomIndex(2)===1) snake.reverse();
    const near=snake.map((cell,i)=>i>1&&linkAdjacent(side,snake[0],cell)?i:0).filter(Boolean);
    if(!near.length) continue;
    const at=near[randomIndex(near.length)];
    snake=[...snake.slice(0,at).reverse(),...snake.slice(at)];
  }
  const paths:number[][]=[];
  const pairCount=3+round;
  const minimum=Math.max(6,Math.floor(cells/pairCount)-2);
  for(let i=0;i<pairCount;i++){
    const pairsLeft=pairCount-i;
    const average=Math.floor(snake.length/pairsLeft);
    const limit=snake.length-(pairsLeft-1)*minimum;
    const length=pairsLeft===1?snake.length:Math.min(limit,Math.max(minimum,average+randomIndex(5)-2));
    paths.push(snake.splice(0,length));
  }
  // Leave a few unoccupied cells. Only the paths, not the whole board, are evaluated.
  for(const path of paths)if(path.length>6)path.pop();
  const problem:LinkProblem={kind:"color-link",side,minLength:6,fullCoverage:false,pairs:paths.map(path=>({
    from:path[0],to:path[path.length-1],relay:null
  }))};
  return {problem,solution:encodeLink(problem,paths)};
}
export function createLink(round:number,shapeIndex?:number) {
  const forced=shapeIndex!==undefined&&Number.isInteger(shapeIndex)&&shapeIndex>=0&&shapeIndex<linkLayoutCount;
  const selected=forced?shapeIndex:randomIndex(linkLayoutCount);
  for(let variation=0;variation<linkLayoutCount;variation++){
    const layout=linkLayout((selected+variation)%linkLayoutCount);
    const blocked=new Set(layout.blocked), cells=layout.side**2;
    const neighbors=Array.from({length:cells},(_,cell)=>[cell-layout.side,cell-1,cell+1,cell+layout.side]
      .filter(next=>next>=0&&next<cells&&!blocked.has(next)&&linkAdjacent(layout.side,cell,next)));
    const maxAttempts=forced&&variation===0?40:20;
    for(let attempt=0;attempt<maxAttempts;attempt++){
      const available=new Set(Array.from({length:cells},(_,cell)=>cell).filter(cell=>!blocked.has(cell)));
      const paths:number[][]=[];
      while(paths.length<round+3){
        let completed:number[]|null=null;
        const starts=[...available];
        for(let trial=0;trial<16&&starts.length;trial++){
          const route=[starts[randomIndex(starts.length)]];
          while(route.length<6){
            const targets=neighbors[route.at(-1)!].filter(cell=>available.has(cell)&&!route.includes(cell));
            if(!targets.length)break;
            route.push(targets[randomIndex(targets.length)]);
          }
          if(route.length===6){completed=route;break;}
        }
        if(!completed)break;
        paths.push(completed);
        for(const cell of completed)available.delete(cell);
      }
      if(paths.length===round+3){
        const problem:LinkProblem={kind:"color-link",side:layout.side,blocked:layout.blocked,layoutName:layout.name,
          minLength:6,fullCoverage:false,pairs:paths.map(path=>({from:path[0],to:path.at(-1)!,relay:null}))};
        return {problem,solution:encodeLink(problem,paths)};
      }
    }
  }
  return createClassicPractice(round);
}

export function validLinkSize(problem:LinkProblem,values:number[]) {
  const cells=problem.side**2;
  return problem.fullCoverage===false ? values.length>=problem.pairs.length*(problem.minLength??2)&&values.length<=cells : values.length===cells;
}
export function correctLink(problem:LinkProblem,values:number[]) {
  const paths=decodeLink(problem,values);
  if(!validLinkSize(problem,values))return false;
  const used=new Set<number>(), blocked=new Set(problem.blocked??[]);
  for(const [i,path] of paths.entries()){
    const pair=problem.pairs[i];
    const a=path[0], b=path.at(-1);
    if(path.length<(problem.minLength??2))return false;
    if(pair.turns!==undefined&&pair.turns!==countLinkTurns(path))return false;
    if(pair.to===null ? a!==pair.from :
      !((a===pair.from&&b===pair.to)||(a===pair.to&&b===pair.from)))return false;
    if(pair.relay!==null&&!path.includes(pair.relay))return false;
    for(let step=0;step<path.length;step++){
      const cell=path[step];
      if(cell===undefined||blocked.has(cell)||used.has(cell)||(step>0&&!linkAdjacent(problem.side,path[step-1],cell)))return false;
      used.add(cell);
    }
  }
  return used.size===values.length;
}
