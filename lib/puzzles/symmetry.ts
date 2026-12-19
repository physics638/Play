export type Cell = [number, number];
export type SymmetryProblem = {kind:"symmetry"; pieces:Cell[][]};
export const SIDE = 8;

export function normalize(cells:Cell[]): Cell[] {
  const left=Math.min(...cells.map(c=>c[0])), top=Math.min(...cells.map(c=>c[1]));
  return cells.map(([x,y]):Cell=>[x-left,y-top]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
}
export function rotated(cells:Cell[], turns:number):Cell[] {
  let result=cells;
  for(let i=0;i<turns;i++)result=result.map(([x,y]):Cell=>[-y,x]);
  return normalize(result);
}
// Each placement identifies one piece, its orientation and its bounding box's top-left cell.
export function pack(piece:number, turns:number, cell:number) { return (piece*4+turns)*SIDE*SIDE+cell; }
export function unpack(value:number) {
  return {piece:Math.floor(value/(4*SIDE*SIDE)),turns:Math.floor(value/(SIDE*SIDE))%4,cell:value%(SIDE*SIDE)};
}
export function footprint(shape:Cell[], turns:number, cell:number):Cell[] {
  const left=cell%SIDE,top=Math.floor(cell/SIDE);
  return rotated(shape,turns).map(([x,y])=>[x+left,y+top]);
}
export function layout(problem:SymmetryProblem, placements:number[]): Map<number,number> | null {
  const cells=new Map<number,number>(), used=new Set<number>();
  for(const value of placements){
    if(!Number.isSafeInteger(value)||value<0)return null;
    const {piece,turns,cell}=unpack(value);
    if(piece>=problem.pieces.length||used.has(piece))return null;
    used.add(piece);
    for(const [x,y] of footprint(problem.pieces[piece],turns,cell)){
      const pos=y*SIDE+x;
      if(x>=SIDE||y>=SIDE||cells.has(pos))return null;
      cells.set(pos,piece);
    }
  }
  return cells;
}
export function symmetryAxis(cells:Map<number,number>) {
  if(!cells.size)return null;
  const positions=[...cells.keys()], visited=new Set([positions[0]]), queue=[positions[0]];
  for(const pos of queue){
    const x=pos%SIDE;
    for(const next of [pos-SIDE,pos+SIDE,x>0?pos-1:-1,x<SIDE-1?pos+1:-1]){
      if(cells.has(next)&&!visited.has(next)){visited.add(next);queue.push(next);}
    }
  }
  if(visited.size!==cells.size)return null;
  const xs=positions.map(c=>c%SIDE),ys=positions.map(c=>Math.floor(c/SIDE));
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const axes:{line:[number,number,number,number]; reflect:(x:number,y:number)=>Cell}[]=[
    {line:[(l+r+1)/2,t,(l+r+1)/2,b+1], reflect:(x,y)=>[l+r-x,y]},
    {line:[l,(t+b+1)/2,r+1,(t+b+1)/2], reflect:(x,y)=>[x,t+b-y]}
  ];
  if(r-l===b-t)axes.push(
    {line:[l,t,r+1,b+1],reflect:(x,y)=>[l+y-t,t+x-l]},
    {line:[r+1,t,l,b+1],reflect:(x,y)=>[r-y+t,b-x+l]}
  );
  return axes.find(axis=>positions.every(pos=>{
    const [x,y]=axis.reflect(pos%SIDE,Math.floor(pos/SIDE));return cells.has(y*SIDE+x);
  }))?.line??null;
}
export function isSymmetricAnswer(problem:SymmetryProblem, placements:number[]) {
  if(placements.length!==problem.pieces.length)return false;
  const cells=layout(problem,placements);
  return cells!==null && symmetryAxis(cells)!==null;
}
