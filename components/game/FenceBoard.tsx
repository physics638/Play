"use client";
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { Hand, Scan, ZoomIn } from "lucide-react";
import type { Problem } from "@/lib/puzzles/model";
import { beginTrace, clueEdges, edgeEnds, painted, paintFor, traceTo } from "@/lib/fence-drawing";
import type { FenceDraft, FenceTool, Point, Trace } from "@/lib/fence-drawing";

type Board = Extract<Problem,{kind:"loop-fence"}>;
type Props={board:Board;draft:FenceDraft;tool?:FenceTool;change?:(d:FenceDraft)=>void;disabled?:boolean};
type Gesture={id:number;trace:Trace;base:FenceDraft;tool:FenceTool};
type Preview={draft:FenceDraft;tip:Point|null;end:Point};

function previewOf(gesture:Gesture):Preview {
  const {base,trace,tool}=gesture;
  const first=trace.edges.values().next().value;
  const draft=first===undefined?base:painted(base,trace.edges,paintFor(tool,base,first));
  return {draft,tip:trace.peg,end:trace.last};
}
function Tail({n,tip,end}:{n:number;tip:Point;end:Point}) {
  let dx=end.x-tip.x,dy=end.y-tip.y;
  if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0;
  dx=Math.max(-1,-tip.x,Math.min(1,n-tip.x,dx));dy=Math.max(-1,-tip.y,Math.min(1,n-tip.y,dy));
  const style:CSSProperties={left:(tip.x+Math.min(0,dx))*100/n+"%",top:(tip.y+Math.min(0,dy))*100/n+"%",
    width:dx?Math.abs(dx)*100/n+"%":5,height:dy?Math.abs(dy)*100/n+"%":5,
    transform:dx?"translateY(-50%)":"translateX(-50%)"};
  return <span className="rope-tail" style={style} aria-hidden="true"/>;
}
export const FenceBoard=memo(function FenceBoard({board,draft,tool="line",change,disabled=false}:Props) {
  const n=board.size,interactive=!!change&&!disabled;
  const grid=useRef<HTMLDivElement>(null),active=useRef<Gesture|null>(null);
  const [preview,setPreview]=useState<Preview|null>(null);
  const large=n>=10;
  const viewport=useRef<HTMLDivElement>(null);
  const focusPoint=useRef<{x:number;y:number}|null>(null);
  const mousePan=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null);
  const [zoomed,setZoomed]=useState(false), [pan,setPan]=useState(false), [focusEdge,setFocusEdge]=useState(0);
  const shown=interactive&&preview?preview.draft:draft;
  const lines=useMemo(()=>new Set(shown.values),[shown.values]), marks=useMemo(()=>new Set(shown.marks),[shown.marks]);
  function zoom(to:boolean) {
    const el=viewport.current;
    if(el)focusPoint.current={x:(el.scrollLeft+el.clientWidth/2)/el.scrollWidth,y:(el.scrollTop+el.clientHeight/2)/el.scrollHeight};
    setZoomed(to);
    if(!to)setPan(false);
  }
  useLayoutEffect(()=>{
    const el=viewport.current, point=focusPoint.current;
    if(el&&point){el.scrollLeft=el.scrollWidth*point.x-el.clientWidth/2;el.scrollTop=el.scrollHeight*point.y-el.clientHeight/2;focusPoint.current=null;}
  },[zoomed]);
  function startPan(e:PointerEvent<HTMLDivElement>) {
    const el=viewport.current;
    if(!el||!pan||e.button!==0||e.pointerType==="touch")return;
    e.preventDefault();
    mousePan.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop};
    el.setPointerCapture(e.pointerId);
  }
  function movePan(e:PointerEvent<HTMLDivElement>) {
    const old=mousePan.current,el=viewport.current;
    if(el&&old&&old.id===e.pointerId){el.scrollLeft=old.left+old.x-e.clientX;el.scrollTop=old.top+old.y-e.clientY;}
  }
  function navigateEdge(e:KeyboardEvent<HTMLButtonElement>,id:number) {
    if(!large)return;
    const hCount=n*(n+1), horizontal=id<hCount, width=horizontal?n:n+1;
    const offset=horizontal?0:hCount, local=id-offset;
    let x=local%width,y=Math.floor(local/width);
    let next=id;
    if(e.key==="r"||e.key==="R")next=horizontal?hCount+Math.min(y,n-1)*(n+1)+x:Math.min(x,n-1)+y*n;
    else {
      if(e.key==="ArrowLeft")x--;else if(e.key==="ArrowRight")x++;else if(e.key==="ArrowUp")y--;else if(e.key==="ArrowDown")y++;else return;
      if(x>=0&&x<width&&y>=0&&y<(horizontal?n+1:n))next=offset+y*width+x;
    }
    e.preventDefault();setFocusEdge(next);
    grid.current?.querySelector<HTMLButtonElement>('button[data-edge="'+next+'"]')?.focus();
  }
  function at(e:{clientX:number;clientY:number}):Point {
    const r=grid.current!.getBoundingClientRect();
    return {x:(e.clientX-r.left)*n/r.width,y:(e.clientY-r.top)*n/r.height};
  }
  function start(e:PointerEvent<HTMLDivElement>) {
    if(!interactive||pan||!e.isPrimary||e.button!==0||active.current)return;
    const trace=beginTrace(n,at(e));if(!trace)return;
    active.current={id:e.pointerId,trace,base:draft,tool};
    e.currentTarget.setPointerCapture(e.pointerId);setPreview(previewOf(active.current));
  }
  function update(e:PointerEvent<HTMLDivElement>) {
    const g=active.current;if(!g||g.id!==e.pointerId||!interactive)return;
    const samples=e.nativeEvent.getCoalescedEvents?.()??[];
    for(const sample of samples)traceTo(n,g.trace,at(sample));
    traceTo(n,g.trace,at(e));setPreview(previewOf(g));
  }
  function finish(e:PointerEvent<HTMLDivElement>) {
    const g=active.current;if(!g||g.id!==e.pointerId)return;
    active.current=null;setPreview(null);
    if(!interactive)return;
    traceTo(n,g.trace,at(e));
    if(!g.trace.moved&&g.trace.startEdge!==null)g.trace.edges.add(g.trace.startEdge);
    if(g.trace.edges.size)change?.(previewOf(g).draft);
  }
  function cancel(e:PointerEvent<HTMLDivElement>) {
    if(active.current?.id===e.pointerId){active.current=null;setPreview(null);}
  }
  const frame=<div className={"fence-frame "+(change?"interactive":"readonly")+(large?" is-large":"")+(pan?" pan-active":"")} style={{"--n":n} as CSSProperties}
    onPointerDown={start} onPointerMove={update} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel}>
    <div ref={grid} className="fence-grid" role="group" aria-label={n+"×"+n+" 울타리 격자"}>
    {board.clues.map((clue,i)=>{
      if(clue===null)return null;
      const count=clueEdges(n,i).filter(id=>lines.has(id)).length;
      return <span key={"c"+i} className={"fence-clue"+(count>clue?" too-many":count===clue?" satisfied":"")} style={{left:(i%n+.5)*100/n+"%",top:(Math.floor(i/n)+.5)*100/n+"%"}}>
        <span aria-hidden="true">{clue}</span><span className="screen-reader">{Math.floor(i/n)+1}행 {i%n+1}열 단서 {clue}, 현재 {count}개</span></span>;
    })}
    {Array.from({length:2*n*(n+1)},(_,i)=>{
      const [a,b]=edgeEnds(n,i),h=a.y===b.y,on=lines.has(i),crossed=marks.has(i);
      const style:CSSProperties={left:(a.x+b.x)*50/n+"%",top:(a.y+b.y)*50/n+"%",[h?"width":"height"]:100/n+"%"};
      const cls="fence-edge "+(h?"horizontal":"vertical")+(on?" on":"")+(crossed?" crossed":"");
      const inside=<><i/>{crossed&&<b aria-hidden="true">×</b>}</>;
      return change?<button type="button" className={cls} style={style} key={i} disabled={disabled} aria-label={(a.y+1)+"행 "+(a.x+1)+"열 "+(h?"가로":"세로")+" 변"+(crossed?", 제외 표시":"")}
        aria-pressed={on} data-edge={i} tabIndex={large?(pan||focusEdge!==i?-1:0):undefined} onFocus={large?()=>setFocusEdge(i):undefined} onKeyDown={large?e=>navigateEdge(e,i):undefined} onClick={e=>{if(e.detail===0&&interactive&&!pan)change(painted(draft,[i],paintFor(tool,draft,i)));}}>{inside}</button>
        :<span key={i} className={cls} style={style}>{inside}</span>;
    })}
    {interactive&&tool==="line"&&preview?.tip&&<Tail n={n} tip={preview.tip} end={preview.end}/>}
    {Array.from({length:(n+1)**2},(_,i)=>{
      const x=i%(n+1),y=Math.floor(i/(n+1)),current=interactive&&preview?.tip?.x===x&&preview.tip.y===y;
      return <i key={"d"+i} className={"fence-dot"+(current?" current":"")} style={{left:x*100/n+"%",top:y*100/n+"%"}}/>;
    })}
  </div></div>;
  if(!large)return frame;
  if(!change)return <div className="large-solution">{frame}</div>;
  return <div className="large-workbench">
    <div className="board-controls"><strong>{n}×{n}<small>격자</small></strong><div className="board-view-tools">
      <button type="button" aria-pressed={!zoomed} onClick={()=>zoom(false)}><Scan size={14}/>전체</button>
      <button type="button" aria-pressed={zoomed} onClick={()=>zoom(true)}><ZoomIn size={14}/>확대</button>
      {zoomed&&<button type="button" aria-pressed={pan} onClick={()=>setPan(value=>!value)}><Hand size={14}/>판 이동</button>}
    </div></div>
    <div className={"fence-window"+(zoomed?" zoomed":"")+(pan?" panning":"")} ref={viewport} style={{"--detail-width":(n*43+32)+"px"} as CSSProperties}
      onPointerDown={startPan} onPointerMove={movePan} onPointerUp={()=>{mousePan.current=null;}} onPointerCancel={()=>{mousePan.current=null;}} onLostPointerCapture={()=>{mousePan.current=null;}}>{frame}</div>
    <p className="view-hint">{pan?"판을 끌어 이동하세요. ‘판 이동’을 다시 누르면 선을 그립니다.":zoomed?"다른 부분을 보려면 ‘판 이동’을 누르세요.":"작은 칸은 ‘확대’를 눌러 크게 그릴 수 있어요."}</p>
    <span className="screen-reader">키보드에서는 방향키로 변을 이동하고 R로 가로와 세로를 바꿉니다. 스페이스로 현재 도구를 사용합니다.</span>
  </div>;
});
