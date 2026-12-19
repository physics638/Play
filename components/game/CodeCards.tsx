"use client";
import { useLayoutEffect, useRef } from "react";
import { Check, Hand, Plus } from "lucide-react";
import type { Card } from "@/lib/puzzles/model";
import { CODE_COLORS, MARK_NAMES, MARKS } from "@/lib/puzzles/model";
import { usePieceDrag } from "./usePieceDrag";

type Zone="hand"|"rack";
type Held={value:number;from:Zone};
type Rect={left:number;top:number;width:number;height:number};
type Arrival={value:number;zone:Zone;origin:Rect};
function Face({card}:{card:Card}) {
  return <span className={"playing-card suit-"+card.mark+(card.color===undefined?"":" code-color-"+card.color)} aria-hidden="true"><i>{MARKS[card.mark]}</i><b>{card.value}</b><i>{MARKS[card.mark]}</i></span>;
}
export function CodeCards({cards,slots,selected,busy,change}:{cards:Card[];slots:number;selected:number[];busy:boolean;change:(values:number[])=>void}) {
  const rack=useRef<HTMLDivElement>(null),hand=useRef<HTMLDivElement>(null),arrival=useRef<Arrival|null>(null);
  const button=(zone:Zone,value:number)=>(zone==="rack"?rack:hand).current?.querySelector<HTMLButtonElement>('button[data-value="'+value+'"]');
  function place(value:number,zone:Zone,origin:Rect) {
    const has=selected.includes(value);
    if(busy||(zone==="rack"?(has||selected.length>=slots):!has))return;
    arrival.current={value,zone,origin};
    change(has?selected.filter(n=>n!==value):[...selected,value].sort((a,b)=>a-b));
  }
  function tap(value:number,from:Zone) {
    const source=button(from,value);if(!source)return;
    place(value,selected.includes(value)?"hand":"rack",source.getBoundingClientRect());
  }
  const {drag,bindings}=usePieceDrag<Held,Zone>((x,y)=>{
    for(const [zone,el] of [["rack",rack.current],["hand",hand.current]] as const){
      if(!el)continue;
      const r=el.getBoundingClientRect();if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return zone;
    }
    return null;
  },(piece,zone,point)=>{
    if(piece.from===zone)return;
    place(piece.value,zone,{left:point.x-28,top:point.y-36,width:56,height:72});
  });
  useLayoutEffect(()=>{
    const next=arrival.current;
    if(!next)return;
    arrival.current=null;
    const target=button(next.zone,next.value);
    if(!target||!target.animate||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const rect=target.getBoundingClientRect(),dx=next.origin.left+next.origin.width/2-rect.left-rect.width/2,dy=next.origin.top+next.origin.height/2-rect.top-rect.height/2;
    const animation=target.animate([
      {transform:"translate("+dx+"px, "+dy+"px) scale("+next.origin.width/rect.width+") rotate(-7deg)",opacity:.88},
      {transform:"translate(0,0) scale(1) rotate(0deg)",opacity:1}
    ],{duration:280,easing:"cubic-bezier(.19,.8,.25,1)"});
    target.style.zIndex="8";
    animation.onfinish=animation.oncancel=()=>{target.style.zIndex="";};
    return ()=>{animation.cancel();target.style.zIndex="";};
  },[selected]);
  const held=cards.find(c=>c.value===drag?.piece.value);
  return <div className="card-workbench">
    <div className="tray-label"><h3>후보 카드</h3><small>{cards.length}장</small></div>
    <div className={"code-hand"+(drag?.target==="hand"?" drop-here":"")} ref={hand}>
      {cards.map(c=>{const picked=selected.includes(c.value);return <button key={c.value} type="button" data-value={c.value} className={"card-handle"+(picked?" taken":"")}
        aria-pressed={picked} aria-label={c.value+" "+MARK_NAMES[c.mark]+(c.color===undefined ? "" : " "+CODE_COLORS[c.color])} disabled={busy||(!picked&&selected.length===slots)}
        {...bindings({value:c.value,from:"hand"},()=>tap(c.value,"hand"))}><Face card={c}/>{picked&&<span className="in-rack"><Check size={14}/></span>}</button>;})}
    </div>
    <div className="rack-label"><h3>내 코드</h3><small aria-live="polite">{selected.length} / {slots}</small></div>
    <div className={"code-rack"+(drag?.target==="rack"?" drop-here":"")} ref={rack} role="group" aria-label={"내 코드 "+slots+"자리"}>
      {Array.from({length:slots},(_,i)=>{
        const card=cards.find(c=>c.value===selected[i]);
        return <div className={"rack-slot"+(card?" filled":"")} key={i}>{card?<button type="button" data-value={card.value} aria-label={card.value+" "+MARK_NAMES[card.mark]+(card.color===undefined?"":" "+CODE_COLORS[card.color])+" 카드 돌려놓기"} disabled={busy}
          {...bindings({value:card.value,from:"rack"},()=>tap(card.value,"rack"))}><Face card={card}/></button>:<Plus size={16} aria-label={(i+1)+"번째 빈자리"}/>}</div>;
      })}
    </div>
    <p className="rack-help"><Hand size={14}/>카드를 누르거나 빈자리에 끌어 놓으세요. 숫자순으로 정렬돼요.</p>
    {drag&&held&&<div className="floating-piece card-in-hand" style={{left:drag.x,top:drag.y}} aria-hidden="true"><Face card={held}/></div>}
  </div>;
}
