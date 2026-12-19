"use client";
import { useRef, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Users, Sparkle, LayoutGrid, Clock3 } from 'lucide-react';
import { GAME_IDS, gameSizes, isGame } from '@/lib/game-catalog';
import { LOBBY_GAME_IDS, UPCOMING_IDS, lobbyCard } from '@/lib/lobby-catalog';
import type { LobbyGameId } from '@/lib/lobby-catalog';

export type ShelfGroup = "all"|"ready"|"upcoming";
export const palettes=["#ec7746","#8478e7","#159e84","#448397","#83529d","#e8906e","#d34a72","#786cc3","#41a772"];
export function countLabel(id:LobbyGameId){
  const sizes=isGame(id)?gameSizes(id):null;
  return sizes? (sizes.length===1?sizes[0]:sizes.length===2&&sizes[1]!==sizes[0]+1?sizes.join("·"):sizes[0]+"–"+sizes.at(-1))+"인":"준비 중";
}
let warmed=false;
/** Decode every cover once so cards never flash an empty frame while the fan turns. */
function warmCovers(){
  if(warmed||typeof window==="undefined")return;
  warmed=true;
  for(const id of LOBBY_GAME_IDS){
    const img=new Image();img.decoding="async";img.src=lobbyCard(id).image;
    img.decode?.().catch(()=>{/* The visible <img> will retry. */});
  }
}
export function LobbyShelf({selected,select,group,changeGroup,activate,browse}:{selected:LobbyGameId;select:(id:LobbyGameId)=>void;group:ShelfGroup;changeGroup:(v:ShelfGroup)=>void;activate:(id:LobbyGameId,origin:DOMRect)=>void;browse:()=>void}){
 const ids:readonly LobbyGameId[]=group==="all"?LOBBY_GAME_IDS:group==="ready"?GAME_IDS:UPCOMING_IDS;
 const index=ids.indexOf(selected),total=ids.length;
 const swipe=useRef<number|null>(null),cancel=useRef(false);
 const turn=(by:number)=>select(ids[(index+total+by)%total]);
 useEffect(warmCovers,[]);
 useEffect(()=>{
   const key=(ev:KeyboardEvent)=>{
    if(document.querySelector("dialog[open]")||ev.metaKey||ev.ctrlKey||ev.altKey)return;
    const target=ev.target as HTMLElement|null;
    if(target?.closest("input,textarea,select"))return;
    if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){ev.preventDefault();turn(ev.key==="ArrowLeft"?-1:1)}
   };
   document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);
 });
 return <div className="carousel">
   <div className="fan" aria-label="게임 선택" onTouchStart={e=>{swipe.current=e.touches[0].clientX;cancel.current=false}} onTouchEnd={e=>{
    if(swipe.current===null)return;
    const dx=e.changedTouches[0].clientX-swipe.current;
    if(Math.abs(dx)>38){cancel.current=true;turn(dx>0?-1:1);setTimeout(()=>cancel.current=false,250)}
    swipe.current=null;
   }}>
   {ids.map((id,i)=>{
     let d=(i-index+total)%total;if(d>total/2)d-=total;
     const info=lobbyCard(id), soon=!isGame(id);
     return <button type="button" key={id} className={"deck-card"+(soon?" upcoming":"")} aria-label={info.name+(soon?" · 준비 중":"")} aria-pressed={d===0} aria-hidden={Math.abs(d)>2} tabIndex={Math.abs(d)>2?-1:0}
      style={{"--offset":d,"--lift":Math.abs(d),"--tone":palettes[LOBBY_GAME_IDS.indexOf(id)%palettes.length],zIndex:9-Math.abs(d)} as CSSProperties}
      aria-haspopup={d===0?"dialog":undefined} onClick={event=>{if(cancel.current)return;if(d!==0){select(id);return;}activate(id,event.currentTarget.getBoundingClientRect())}}>
       <span className="suit"><Sparkle size={16} fill="currentColor"/> {info.genre}</span>
       <img src={info.image} draggable="false" alt="" loading="eager" decoding="async" />
       {soon&&<span className="soon-badge"><Clock3 size={13}/>COMING SOON</span>}
       <strong>{info.name}</strong><span className="stats">{soon?<Clock3 size={15}/>:<Users size={15}/>} {countLabel(id)}</span><i/>
     </button>
   })}
   </div>
   <div className="pip-nav">
     {total>1&&<button type="button" className="step-back" onClick={()=>turn(-1)} aria-label="이전 게임"><ChevronLeft/></button>}
     <div className="pip-line" aria-label="게임 바로 선택">{ids.map((id,i)=><button type="button" aria-label={lobbyCard(id).name+" 선택"} data-name={lobbyCard(id).name} aria-current={i===index} key={id} onClick={()=>select(id)}><i/></button>)}</div>
     {total>1&&<button type="button" className="step-forward" onClick={()=>turn(1)} aria-label="다음 게임"><ChevronRight/></button>}
   </div>
   <div className="deck-filter">{(["all","ready","upcoming"] as const).map((g,i)=><button key={g} onClick={()=>changeGroup(g)} aria-pressed={group===g}>{["전체","플레이 가능","준비 중"][i]}</button>)}
     <button type="button" className="browse-all" onClick={browse} aria-haspopup="dialog" title="모든 게임을 한눈에 보고 검색하기"><LayoutGrid size={15}/>모아 보기</button>
   </div>
 </div>;
}
