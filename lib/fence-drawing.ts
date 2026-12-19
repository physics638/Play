export type Point = {x:number;y:number};
export type FenceDraft = {values:number[];marks:number[]};
export type FenceTool = "line"|"mark"|"erase";
type Paint = "draw"|"remove-line"|"mark"|"unmark"|"erase";

export function nearestPeg(n:number,p:Point):Point|null {
  const x=Math.round(p.x),y=Math.round(p.y);
  return x>=0&&y>=0&&x<=n&&y<=n&&Math.hypot(p.x-x,p.y-y)<=0.34?{x,y}:null;
}
export function nearestEdge(n:number,p:Point):number|null {
  const col=Math.floor(p.x),row=Math.floor(p.y),x=Math.round(p.x),y=Math.round(p.y);
  const hd=col>=0&&col<n&&y>=0&&y<=n?Math.abs(p.y-y):Infinity;
  const vd=row>=0&&row<n&&x>=0&&x<=n?Math.abs(p.x-x):Infinity;
  if(Math.min(hd,vd)>0.32)return null;
  return hd<=vd?y*n+col:n*(n+1)+row*(n+1)+x;
}
export function edgeEnds(n:number,id:number):[Point,Point] {
  const startVertical=n*(n+1);
  if(id<startVertical){const x=id%n,y=Math.floor(id/n);return [{x,y},{x:x+1,y}];}
  const k=id-startVertical,x=k%(n+1),y=Math.floor(k/(n+1));
  return [{x,y},{x,y:y+1}];
}
function between(n:number,a:Point,b:Point):number|null {
  if(a.y===b.y&&Math.abs(a.x-b.x)===1)return a.y*n+Math.min(a.x,b.x);
  if(a.x===b.x&&Math.abs(a.y-b.y)===1)return n*(n+1)+Math.min(a.y,b.y)*(n+1)+a.x;
  return null;
}
export function paintFor(tool:FenceTool,base:FenceDraft,edge:number):Paint {
  if(tool==="erase")return "erase";
  if(tool==="mark")return base.marks.includes(edge)?"unmark":"mark";
  return base.values.includes(edge)?"remove-line":"draw";
}
export function painted(base:FenceDraft,edges:Iterable<number>,action:Paint):FenceDraft {
  const values=new Set(base.values),marks=new Set(base.marks);
  for(const id of edges){
    if(action==="draw"){values.add(id);marks.delete(id);}
    if(action==="mark"){marks.add(id);values.delete(id);}
    if(action==="erase"||action==="remove-line")values.delete(id);
    if(action==="erase"||action==="unmark")marks.delete(id);
  }
  return {values:[...values].sort((a,b)=>a-b),marks:[...marks].sort((a,b)=>a-b)};
}
export type Trace = {
  start:Point; last:Point; peg:Point|null; startEdge:number|null; moved:boolean; edges:Set<number>;
};
export function beginTrace(n:number,p:Point):Trace|null {
  const peg=nearestPeg(n,p),startEdge=peg?null:nearestEdge(n,p);
  return peg||startEdge!==null?{start:p,last:p,peg,startEdge,moved:false,edges:new Set()}:null;
}
export function traceTo(n:number,trace:Trace,p:Point) {
  const dx=p.x-trace.start.x,dy=p.y-trace.start.y;
  if(!trace.moved&&Math.hypot(dx,dy)<0.12)return;
  trace.moved=true;
  if(!trace.peg&&trace.startEdge!==null){
    const [a,b]=edgeEnds(n,trace.startEdge);
    const direction=a.x===b.x?dy:dx;
    if(Math.abs(direction)<0.08)return;
    trace.peg=direction>0?a:b;
  }
  const from=trace.last,steps=Math.min(128,Math.max(1,Math.ceil(Math.hypot(p.x-from.x,p.y-from.y)/0.14)));
  for(let i=1;i<=steps;i++){
    const q={x:from.x+(p.x-from.x)*i/steps,y:from.y+(p.y-from.y)*i/steps};
    const next=nearestPeg(n,q);
    if(!next||!trace.peg)continue;
    const edge=between(n,trace.peg,next);
    if(edge!==null){trace.edges.add(edge);trace.peg=next;}
  }
  trace.last=p;
}
export function clueEdges(n:number,cell:number) {
  const x=cell%n,y=Math.floor(cell/n),left=n*(n+1)+y*(n+1)+x;
  return [y*n+x,(y+1)*n+x,left,left+1];
}
