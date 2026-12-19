"use client";
import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { RotateCw, Undo2 } from "lucide-react";
import { footprint, layout, pack, rotated, SIDE, symmetryAxis, unpack } from "@/lib/puzzles/symmetry";
import type { Cell, SymmetryProblem } from "@/lib/puzzles/symmetry";
import { usePieceDrag } from "./usePieceDrag";

const paints=["#ba573b","#277e82","#a97721","#7462a7","#416da3"];
const nameOf=(id:number)=>String.fromCharCode(65+id);
const posName=(cell:number)=>nameOf(cell%SIDE)+(1+Math.floor(cell/SIDE));
function pigment(id:number):CSSProperties {return {"--pigment":paints[id]} as CSSProperties;}
function MiniPiece({shape}:{shape:Cell[]}) {
  const width=1+Math.max(...shape.map(c=>c[0])),height=1+Math.max(...shape.map(c=>c[1]));
  return <svg aria-hidden="true" viewBox={[-.13,-.13,width+.26,height+.26].join(" ")} width="45" height="37">{shape.map(([x,y])=><rect key={x+","+y} x={x} y={y} width="1" height="1" rx=".11"/>)}</svg>;
}
const boardCells=Array.from({length:SIDE*SIDE},(_,i)=>i);
export function SymmetrySolution({problem,values}:{problem:SymmetryProblem;values:number[]}) {
  const cells=layout(problem,values)??new Map<number,number>(),axis=symmetryAxis(cells);
  return <figure className="sym-result"><div className="sym-grid" role="img" aria-label="색으로 구분한 조각 배치와 점선 대칭축">
    {boardCells.map(cell=>{const id=cells.get(cell);return <i key={cell} className={"sym-cell"+(id===undefined?"":" filled")} style={id===undefined?undefined:pigment(id)}>{id===undefined?"":nameOf(id)}</i>;})}
    {axis&&<svg viewBox={"0 0 "+SIDE+" "+SIDE} className="sym-axis" aria-hidden="true"><line x1={axis[0]} y1={axis[1]} x2={axis[2]} y2={axis[3]}/></svg>}
  </div><figcaption>점선을 따라 접으면 양쪽 윤곽이 겹쳐요.</figcaption></figure>;
}
type Grab={id:number;dx:number;dy:number;turns:number};
export function SymmetryBoard({problem,values,change,disabled}:{problem:SymmetryProblem;values:number[];change:(values:number[])=>void;disabled:boolean}) {
  const grid=useRef<HTMLDivElement>(null), [active,choose]=useState(0), [turns,setTurns]=useState<number[]>(()=>problem.pieces.map(()=>0));
  const [hover,setHover]=useState<number|null>(null), [notice,setNotice]=useState("");
  const cells=layout(problem,values)??new Map<number,number>();
  const placed=values.map(unpack);
  const pose=(id:number)=>placed.find(p=>p.piece===id);
  const orientation=(id:number)=>pose(id)?.turns??turns[id]??0;
  function discard(id:number){return values.filter(v=>unpack(v).piece!==id);}
  function targetAt(x:number,y:number) {
    const rect=grid.current?.getBoundingClientRect();if(!rect)return null;
    const col=Math.floor((x-rect.left)*SIDE/rect.width),row=Math.floor((y-rect.top)*SIDE/rect.height);
    return col<0||col>=SIDE||row<0||row>=SIDE?null:row*SIDE+col;
  }
  function topLeft(g:Grab,cell:number) {
    const x=cell%SIDE-g.dx,y=Math.floor(cell/SIDE)-g.dy;
    return x<0||y<0?null:y*SIDE+x;
  }
  function anchored(id:number,turn:number):Grab{
    const [dx,dy]=rotated(problem.pieces[id],turn)[0];
    return {id,turns:turn,dx,dy};
  }
  function place(g:Grab,cell:number){
    if(disabled)return;
    choose(g.id);
    const anchor=topLeft(g,cell);
    const proposed=anchor===null?null:[...discard(g.id),pack(g.id,g.turns,anchor)];
    if(!proposed||!layout(problem,proposed)){setNotice("조각이 판 안에 들어가고 다른 조각과 겹치지 않는 칸을 골라 주세요.");return;}
    change(proposed);setNotice("");setHover(null);
  }
  const {drag,bindings,onTap}=usePieceDrag<Grab,number>(targetAt,place);
  function rotate(){
    const next=(orientation(active)+1)%4,p=pose(active);
    if(p){
      const shape=rotated(problem.pieces[active],next);
      const x=Math.min(p.cell%SIDE,SIDE-1-Math.max(...shape.map(c=>c[0])));
      const y=Math.min(Math.floor(p.cell/SIDE),SIDE-1-Math.max(...shape.map(c=>c[1])));
      const proposed=[...discard(active),pack(active,next,y*SIDE+x)];
      if(!layout(problem,proposed)){setNotice("돌릴 공간이 부족해요. 조각을 옮기거나 꺼낸 뒤 돌려 주세요.");return;}
      change(proposed);
    }
    setTurns(prev=>prev.map((r,i)=>i===active?next:r));setNotice("");
  }
  const grab=drag?.piece??anchored(active,orientation(active)), target=drag?drag.target:hover;
  const anchor=target===null?null:topLeft(grab,target);
  const showPreview=drag!==null||target!==null&&!cells.has(target);
  const preview=anchor===null||!showPreview?[]:footprint(problem.pieces[grab.id],grab.turns,anchor);
  const previewLegal=anchor!==null&&layout(problem,[...discard(grab.id),pack(grab.id,grab.turns,anchor)])!==null;
  return <div className="sym-editor"><p className="puzzle-help">조각을 끌어 놓거나, 조각을 고른 뒤 놓을 칸을 누르세요. 모든 조각의 변을 맞대어 선대칭 도형 하나를 만드세요.</p>
    <div className="sym-rack" aria-label="퍼즐 조각">{problem.pieces.map((shape,id)=>{
      const turn=orientation(id);
      return <button type="button" key={id} disabled={disabled} style={pigment(id)} aria-label={nameOf(id)+" 조각 선택"} aria-pressed={id===active} {...bindings(anchored(id,turn),()=>{choose(id);setNotice("");})}>
        <MiniPiece shape={rotated(shape,turn)}/><b>{nameOf(id)}</b><small>{pose(id)?"배치됨":"대기"}</small></button>;
    })}</div>
    <div className="sym-grid" ref={grid} role="group" aria-label="8×8 대칭 퍼즐판" onPointerLeave={()=>setHover(null)}>
      {boardCells.map(cell=>{
        const id=cells.get(cell),marked=preview.some(([x,y])=>x===cell%SIDE&&y===Math.floor(cell/SIDE));
        const picked=id===undefined?null:pose(id)!;
        const handlers=picked?bindings({id:picked.piece,turns:picked.turns,dx:cell%SIDE-picked.cell%SIDE,dy:Math.floor(cell/SIDE)-Math.floor(picked.cell/SIDE)},()=>{choose(picked.piece);setNotice("");}):{onClick:onTap(()=>place(anchored(active,orientation(active)),cell))};
        return <button type="button" key={cell} disabled={disabled} {...handlers} onPointerEnter={e=>{if(e.pointerType==="mouse")setHover(cell);}} aria-label={posName(cell)+(id===undefined?" 빈칸":" "+nameOf(id)+" 조각")} style={id===undefined?(marked?pigment(grab.id):undefined):pigment(id)}
          className={["sym-cell",id===undefined?"":"filled",marked?(previewLegal?"preview":"blocked"):""].join(" ")}>{id!==undefined?nameOf(id):""}</button>;
      })}
    </div><div className="sym-tools"><b>{nameOf(active)} 조각</b><button type="button" className="secondary" disabled={disabled} onClick={rotate}><RotateCw size={15}/>90° 회전</button>
    <button type="button" className="text-btn" disabled={disabled||!pose(active)} onClick={()=>{const prev=orientation(active);setTurns(t=>t.map((n,i)=>i===active?prev:n));change(discard(active));setNotice("");}}><Undo2 size={14}/>꺼내기</button><small>{values.length} / {problem.pieces.length} 배치</small></div>
    {notice&&<p className="sym-message" role="status">{notice}</p>}</div>;
}
