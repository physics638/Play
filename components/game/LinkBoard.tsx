"use client";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { CaseSensitive, RotateCcw } from "lucide-react";
import { linkLetters as letters, linkPalette as paint } from "@/lib/link-layouts";
import { countLinkTurns, decodeLink, encodeLink, linkAdjacent } from "@/lib/puzzles/link";
import type { LinkProblem } from "@/lib/puzzles/link";

type Props={problem:LinkProblem;values:number[];change?:(values:number[])=>void;disabled?:boolean};
type Hint={tone:"info"|"warn"|"good";text:string}|null;
const LETTER_KEY="play-link-letters";

export function LinkBoard({problem,values,change,disabled}:Props){
  const [active,setActive]=useState<number|null>(null);
  const [hint,setHint]=useState<Hint>(null);
  const [lettered,setLettered]=useState(false);
  const [undoCount,setUndoCount]=useState(0);
  const gesture=useRef<{color:number;paths:number[][]}|null>(null);
  const history=useRef<number[][]>([]);
  useEffect(()=>{try{setLettered(localStorage.getItem(LETTER_KEY)==="1");}catch{/* Optional preference. */}},[]);
  const paths=decodeLink(problem,values), cells=problem.side**2;
  const minimum=problem.minLength??2;
  const endpoints=new Map(problem.pairs.flatMap((pair,color)=>pair.to===null?[[pair.from,color] as const]:[[pair.from,color],[pair.to,color]] as const));
  const blocked=new Set(problem.blocked);
  const pigment=(path:number)=>problem.pairs[path].color??path;
  const relays=new Map(problem.pairs.flatMap((pair,color)=>pair.relay===null?[]:[[pair.relay,color] as const]));
  const connected=(i:number,routes=paths)=>{
    const path=routes[i], pair=problem.pairs[i];
    return path.length>=minimum&&(pair.to===null||[pair.from,pair.to].includes(path.at(-1)!));
  };
  const lengthLabel=(n:number)=>minimum>2?n+" / "+minimum+"칸":n+"칸";
  function describe(color:number,routes:number[][]):Hint{
    const path=routes[color], pair=problem.pairs[color], letter=letters[pigment(color)];
    if(!path.length)return null;
    const end=path.at(-1)!;
    const reachedPartner=pair.to!==null&&path.length>1&&end!==path[0]&&[pair.from,pair.to].includes(end);
    if(reachedPartner&&path.length<minimum)return {tone:"warn",text:letter+" 선이 "+path.length+"칸이에요. 끝점 포함 "+minimum+"칸 이상이어야 연결로 인정돼요."};
    if(reachedPartner)return {tone:"good",text:letter+" 연결 완료 · "+path.length+"칸"};
    if(pair.to===null&&path.length>=minimum)return {tone:"good",text:letter+" 선 "+path.length+"칸 · 짝 위치를 증명할 수 있어요"};
    return {tone:"info",text:letter+" 선 그리는 중 · "+lengthLabel(path.length)};
  }
  function remember(snapshot:number[]){
    history.current=[...history.current.slice(-199),snapshot];
    setUndoCount(history.current.length);
  }
  function place(cell:number, routes:number[][], current:number|null, allowSwitch=true){
    if(!change||disabled||blocked.has(cell))return null;
    const endpoint=endpoints.get(cell);
    const route=current===null?[]:routes[current];
    let color=current;
    let path=route;
    const previous=path.indexOf(cell);
    const owner=routes.findIndex(p=>p.includes(cell));
    if(current!==null&&previous>=0){
      path=path.slice(0,previous+1);
    }else if(current!==null && path.length>0 && linkAdjacent(problem.side,path[path.length-1],cell)
      && (endpoint===undefined||endpoint===current) && (relays.get(cell)===undefined||relays.get(cell)===current)
      && owner===-1 && !(path.length>1&&endpoints.has(path[path.length-1]))){
      path=[...path,cell];
    }else if(allowSwitch&&endpoint!==undefined){
      color=endpoint;path=[cell];
    }else if(allowSwitch&&owner>=0){
      color=owner;path=routes[owner].slice(0,routes[owner].indexOf(cell)+1);
    }else return null;
    if(color===null)return null;
    const next=routes.map((p,i)=>i===color?path:p);
    setActive(color);change(encodeLink(problem,next));setHint(describe(color,next));
    return {color,paths:next};
  }
  function start(cell:number){
    const before=values;
    const next=place(cell,paths,active);
    if(next){remember(before);return next;}
    if(change&&!disabled&&!blocked.has(cell))setHint(active!==null&&paths[active]?.length
      ?{tone:"warn",text:"선 끝과 맞닿은 빈칸을 눌러 이어 그리세요. 다른 색 선이나 끝점은 지나갈 수 없어요."}
      :{tone:"info",text:"글자가 있는 끝점에서 선을 시작하세요."});
    return null;
  }
  function glide(event:PointerEvent<HTMLDivElement>){
    if(!gesture.current)return;
    const tile=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>("[data-link-cell]");
    if(!tile||!event.currentTarget.contains(tile))return;
    const cell=Number(tile.dataset.linkCell);
    const {color,paths:routes}=gesture.current;
    if(routes[color].at(-1)===cell || (endpoints.has(cell)&&endpoints.get(cell)!==color))return;
    const next=place(cell,routes,color,false);
    if(next&&next.color===color)gesture.current=next;
  }
  function undo(){
    if(!change||disabled)return;
    const previous=history.current.pop();
    setUndoCount(history.current.length);
    if(previous===undefined)return;
    setActive(null);setHint({tone:"info",text:"한 단계 되돌렸어요."});change(previous);
  }
  function clearColor(color:number){
    if(!change||disabled||!paths[color].length)return;
    remember(values);
    setActive(null);setHint({tone:"info",text:letters[pigment(color)]+" 선을 지웠어요."});
    change(encodeLink(problem,paths.map((p,i)=>i===color?[]:p)));
  }
  function clearAll(){
    if(!change||disabled||!values.length)return;
    remember(values);setActive(null);setHint(null);change([]);
  }
  function toggleLetters(){
    const next=!lettered;setLettered(next);
    try{localStorage.setItem(LETTER_KEY,next?"1":"0");}catch{/* Optional preference. */}
  }
  const focusing=change!==undefined&&active!==null&&paths[active]?.length>0;
  const linkedCount=paths.filter((_,i)=>connected(i)).length;
  return <div className="extra-board link-area">
    {problem.layoutName&&<p className="shape-label">{problem.layoutName}</p>}
    {change&&<div className="extra-target link-target"><strong>{problem.fullCoverage===false?"같은 글자의 말을 모두 연결하세요.":"같은 글자의 두 점을 잇고 빈칸을 모두 채우세요."}</strong>
      <p className="link-rule-short">{minimum>2&&<>끝점 포함 <b>{minimum}칸 이상</b> · </>}가로·세로로만 · 선끼리 겹침 금지</p>
      <details className="link-rules"><summary>자세한 규칙</summary>
        <p>{problem.pairs.some(pair=>pair.to===null)&&"짝 없는 말은 빈칸까지 선을 그려 짝의 위치를 증명하세요. "}{problem.minLength!==undefined&&<>각 선은 끝점 포함 {problem.minLength}칸 이상을 지나야 합니다. </>}가로·세로로만 이어지고 선은 서로 겹칠 수 없어요. 작은 마름모는 해당 글자의 선이 꼭 지나야 할 중간 지점입니다. 끝점에서 끌어 그리거나 칸을 하나씩 누르세요. 시작점을 다시 누르거나 선을 거슬러 돌아가 지울 수 있어요.</p>
      </details></div>}
    {change&&<div className="link-pairs" role="group" aria-label="색별 연결 상태 · 누르면 그 색 선만 지웁니다">
      {problem.pairs.map((pair,i)=>{
        const length=paths[i].length, done=connected(i), letter=letters[pigment(i)];
        return <button type="button" key={i} className={"link-pair"+(done?" done":"")+(active===i?" current":"")}
          style={{"--link-color":paint[pigment(i)]} as CSSProperties} disabled={disabled||!length} title={letter+" 선만 지우기"}
          aria-label={letter+" "+(done?"연결 완료":length?length+"칸 그리는 중":"아직 시작 안 함")+(length?", 눌러서 이 색 선 지우기":"")} onClick={()=>clearColor(i)}>
          <b>{letter}</b><span>{done?"✓":length?(minimum>2?length+"/"+minimum:length+"칸"):"–"}</span>
        </button>;
      })}
    </div>}
    <div className={"link-board"+(problem.side>7?" extended":"")+(blocked.size?" shaped":"")+(focusing?" focusing":"")+(lettered?" lettered":"")} role="group" aria-label={change?"연결판":"정답 경로 예시"}
      style={{"--side":problem.side} as CSSProperties} onPointerMove={glide}
      onPointerUp={()=>{gesture.current=null;}} onPointerCancel={()=>{gesture.current=null;}}>
      {Array.from({length:cells},(_,cell)=>{
        if(blocked.has(cell))return <span className="link-void" key={cell} aria-hidden="true"/>;
        const owner=paths.findIndex(p=>p.includes(cell));
        const point=endpoints.get(cell), relay=relays.get(cell);
        const color=owner>=0?owner:point??relay;
        const index=owner>=0?paths[owner].indexOf(cell):-1;
        const path=paths[owner]??[];
        const adjacent=owner>=0?[path[index-1],path[index+1]].filter(n=>n!==undefined):[];
        const directions=[-problem.side,1,problem.side,-1];
        const mine=color!==undefined&&color===active;
        return <button type="button" key={cell} data-link-cell={cell}
          className={"link-cell"+(point!==undefined?" endpoint":"")+(relay!==undefined?" relay":"")+(owner>=0?" painted":"")+(mine?" mine":"")}
          style={{"--link-color":color===undefined?"transparent":paint[pigment(color)]} as CSSProperties}
          disabled={!change||disabled}
          aria-label={(Math.floor(cell/problem.side)+1)+"행 "+(cell%problem.side+1)+"열"+(color===undefined?"":", "+letters[pigment(color)]+(point!==undefined?" 끝점":relay!==undefined?" 경유점":" 경로"))}
          onClick={event=>{if(event.detail===0)start(cell);}}
          onKeyDown={event=>{
            const offset=({ArrowUp:-problem.side,ArrowDown:problem.side,ArrowLeft:-1,ArrowRight:1})[event.key];
            if(offset===undefined||cell+offset<0||cell+offset>=cells||!linkAdjacent(problem.side,cell,cell+offset))return;
            event.preventDefault();
            event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-link-cell="'+(cell+offset)+'"]')?.focus();
          }}
          onPointerDown={event=>{
            if(event.button!==0)return;
            event.preventDefault();
            const next=start(cell);
            if(next){gesture.current=next;event.currentTarget.setPointerCapture?.(event.pointerId);}
          }}>
          {directions.map((direction,i)=>adjacent.includes(cell+direction)?<i key={i} className={"link-arm dir-"+i}/>:null)}
          {point!==undefined||relay!==undefined?<span>{letters[pigment((point??relay)!)]}</span>:owner>=0&&problem.pairs[owner].to===null&&index===path.length-1&&path.length>=minimum?
            <span className="ghost-end">{letters[pigment(owner)]}</span>:owner>=0?<i className="link-knot" data-letter={letters[pigment(owner)]}/>:null}
        </button>;
      })}
    </div>
    {change&&problem.pairs.some(pair=>pair.turns!==undefined)&&<div className="link-turns" aria-label="꺾임 조건">
      {problem.pairs.map((pair,i)=>pair.turns===undefined?null:<span key={i}>
        <b style={{background:paint[i]}}>{letters[i]}</b> {countLinkTurns(paths[i])} / {pair.turns}번 꺾기</span>)}
    </div>}
    {change&&<p className={"link-hint"+(hint?" "+hint.tone:"")} role="status" aria-live="polite">{hint?.text??"끝점에서 끌어 그리거나, 칸을 차례로 눌러 선을 이으세요."}</p>}
    {change&&<div className="link-tools"><span className="link-count">{problem.fullCoverage===false?linkedCount+" / "+problem.pairs.length+"쌍 연결":new Set(paths.flat()).size+" / "+cells+"칸 연결"}</span>
      <span className="link-actions">
        <button type="button" className="secondary" aria-pressed={lettered} onClick={toggleLetters} title="선 위에 글자를 표시해 색을 구분하기 쉽게 합니다"><CaseSensitive size={15}/>글자 표시</button>
        <button type="button" className="secondary" disabled={disabled||!undoCount} onClick={undo}><RotateCcw size={14}/>되돌리기</button>
        <button type="button" className="secondary" disabled={disabled||!values.length} onClick={clearAll}>전체 지우기</button>
      </span></div>}
  </div>;
}
