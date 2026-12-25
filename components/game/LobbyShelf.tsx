"use client";
import { useRef, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Users, Sparkle, LayoutGrid, Clock3, Compass } from 'lucide-react';
import { gameSizes, isGame } from '@/lib/game-catalog';
import { LOBBY_GAME_IDS, lobbyCard } from '@/lib/lobby-catalog';
import type { LobbyGameId } from '@/lib/lobby-catalog';
import { ORIGINAL_GAMES } from '@/lib/original-catalog';
import type { OriginalGame } from '@/lib/original-catalog';
import { formatPlayers, gameCopy, originalCopy, UI } from '@/lib/i18n';
import { useLang } from '@/components/i18n/useLang';

export type ShelfGroup = "play" | "original";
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
  for(const src of [...LOBBY_GAME_IDS.map(id=>lobbyCard(id).image),...ORIGINAL_GAMES.map(g=>g.image)]){
    const img=new Image();img.decoding="async";img.src=src;
    img.decode?.().catch(()=>{/* The visible <img> will retry. */});
  }
}
export function LobbyShelf({selected,select,group,changeGroup,activate,activateOriginal,browse}:{
  selected:LobbyGameId;
  select:(id:LobbyGameId)=>void;
  group:ShelfGroup;
  changeGroup:(v:ShelfGroup)=>void;
  activate:(id:LobbyGameId,origin:DOMRect)=>void;
  activateOriginal:(game:OriginalGame,origin:DOMRect)=>void;
  browse:()=>void;
}){
 const [lang]=useLang();
 const t=UI[lang];
 const isOriginal=group==="original";
 const ids:readonly LobbyGameId[]=LOBBY_GAME_IDS;
 const index=isOriginal?0:Math.max(0,ids.indexOf(selected));
 const total=isOriginal?ORIGINAL_GAMES.length:ids.length;
 const swipe=useRef<number|null>(null),cancel=useRef(false);
 const turn=(by:number)=>{
   if(isOriginal||total<=1)return;
   select(ids[(index+total+by)%total]);
 };
 useEffect(warmCovers,[]);
 useEffect(()=>{
   const key=(ev:KeyboardEvent)=>{
    if(document.querySelector("dialog[open]")||ev.metaKey||ev.ctrlKey||ev.altKey)return;
    const target=ev.target as HTMLElement|null;
    if(target?.closest("input,textarea,select"))return;
    if(total<=1)return;
    if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){ev.preventDefault();turn(ev.key==="ArrowLeft"?-1:1)}
   };
   document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);
 });
 return <div className="carousel">
   <div className="fan" aria-label={t.selectGame} onTouchStart={e=>{swipe.current=e.touches[0].clientX;cancel.current=false}} onTouchEnd={e=>{
    if(swipe.current===null)return;
    const dx=e.changedTouches[0].clientX-swipe.current;
    if(total>1&&Math.abs(dx)>38){cancel.current=true;turn(dx>0?-1:1);setTimeout(()=>cancel.current=false,250)}
    swipe.current=null;
   }}>
   {isOriginal?ORIGINAL_GAMES.map((orig,i)=>{
     const d=i-index;
     const oc=originalCopy(orig.id,lang);
     return <button type="button" key={"orig-"+orig.id} className="deck-card original-deck-card" aria-label={oc.name+" · PLAY original"} aria-pressed={d===0} aria-hidden={Math.abs(d)>2} tabIndex={Math.abs(d)>2?-1:0}
      style={{"--offset":d,"--lift":Math.abs(d),"--tone":orig.tone,zIndex:9-Math.abs(d)} as CSSProperties}
      aria-haspopup={d===0?"dialog":undefined} onClick={event=>{if(cancel.current)return;activateOriginal(orig,event.currentTarget.getBoundingClientRect())}}>
       <span className="suit"><Compass size={16}/> PLAY original</span>
       <img src={orig.image} draggable="false" alt="" loading="eager" decoding="async" />
       <strong>{oc.name}</strong><span className="stats"><Users size={15}/> {oc.players}</span><i/>
     </button>;
   }):ids.map((id,i)=>{
     let d=(i-index+total)%total;if(d>total/2)d-=total;
     const info=lobbyCard(id), soon=!isGame(id), copy=gameCopy(id,lang);
     return <button type="button" key={id} className={"deck-card"+(soon?" upcoming":"")} aria-label={copy.name+(soon?" · "+t.comingSoon:"")} aria-pressed={d===0} aria-hidden={Math.abs(d)>2} tabIndex={Math.abs(d)>2?-1:0}
      style={{"--offset":d,"--lift":Math.abs(d),"--tone":palettes[i%palettes.length],zIndex:9-Math.abs(d)} as CSSProperties}
      aria-haspopup={d===0?"dialog":undefined} onClick={event=>{if(cancel.current)return;if(d!==0){select(id);return;}activate(id,event.currentTarget.getBoundingClientRect())}}>
       <span className="suit"><Sparkle size={16} fill="currentColor"/> {copy.genre||info.genre}</span>
       <img src={info.image} draggable="false" alt="" loading="eager" decoding="async" />
       {soon&&<span className="soon-badge"><Clock3 size={13}/>{t.comingSoon}</span>}
       <strong>{copy.name}</strong><span className="stats">{soon?<Clock3 size={15}/>:<Users size={15}/>} {soon?t.comingSoon:formatPlayers(countLabel(id),lang)}</span><i/>
     </button>
   })}
   </div>
   <div className={"pip-nav"+(total<=1?" single":"")} aria-hidden={total<=1}>
     {total>1&&<button type="button" className="step-back" onClick={()=>turn(-1)} aria-label={t.prevGame}><ChevronLeft/></button>}
     <div className="pip-line" aria-label={t.selectGame}>{!isOriginal&&ids.map((id,i)=><button type="button" aria-label={gameCopy(id,lang).name} data-name={gameCopy(id,lang).name} aria-current={i===index} key={id} onClick={()=>select(id)}><i/></button>)}</div>
     {total>1&&<button type="button" className="step-forward" onClick={()=>turn(1)} aria-label={t.nextGame}><ChevronRight/></button>}
   </div>
   <div className="deck-filter">
     <button type="button" onClick={()=>changeGroup("play")} aria-pressed={group==="play"}>PLAY</button>
     <button type="button" onClick={()=>changeGroup("original")} aria-pressed={group==="original"}>PLAY original</button>
     <button type="button" className="browse-all" onClick={browse} aria-haspopup="dialog" title={t.browseAllTitle}><LayoutGrid size={15}/>{t.browseAll}</button>
   </div>
 </div>;
}
