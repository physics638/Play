"use client";
import { useRef, useState } from "react";
import { ArrowRight, Check, CircleDot, Clock3, Hand, Hourglass, Layers, LockKeyhole, Plus, Sparkles } from "lucide-react";
import { LANES, total } from "@/lib/heavy13";
import type { Move, Tactic } from "@/lib/heavy13";
import type { GameView } from "@/lib/puzzles/model";
import { PanelTitle } from "./Lobby";
import { usePieceDrag } from "./usePieceDrag";

type Props={view:GameView; practice:boolean; seconds:number; busy:boolean; play:(move:Move)=>void};
const tactics={normal:"일반",rainbow:"레인보우",pass:"패스"};
function Stone({value}:{value:number}) {
  return <span className={"stone-piece stone-"+value} aria-hidden="true"><b>{value}</b></span>;
}
export function StoneBoard({view,practice,seconds,busy,play}:Props) {
  const [card,setCard]=useState<number|null>(null),[lane,setLane]=useState<number|null>(null),[tactic,setTactic]=useState<Tactic>("normal");
  const platforms=useRef<(HTMLButtonElement|null)[]>([]),tray=useRef<HTMLDivElement>(null);
  const choosing=view.phase==="choose",locked=view.me.choice,interactive=choosing&&!locked&&!busy;
  const stagedCard=locked?.card??card,stagedLane=locked?.lane??lane;
  const {drag,bindings,onTap}=usePieceDrag<{weight:number;placed:boolean},number|"tray">((x,y)=>{
    const index=platforms.current.findIndex(el=>{
      if(!el)return false;const r=el.getBoundingClientRect();
      return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
    });
    if(index>=0)return index;
    const r=tray.current?.getBoundingClientRect();
    return r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom?"tray":null;
  },(piece,target)=>{
    if(!interactive)return;
    if(typeof target==="number"){setCard(piece.weight);setLane(target);}
    else if(piece.placed){setCard(null);setLane(null);}
  });
  const hand=view.me.hand.reduce<Record<number,number>>((counts,n)=>{counts[n]=(counts[n]??0)+1;return counts;},{});
  const previewCard=drag?drag.piece.weight:stagedCard,previewLane=drag?drag.target:stagedLane;
  const ready=stagedCard!==null&&stagedLane!==null;
  const remaining=view.seats.filter(s=>s.locked).length;

  return <section className="panel stone-board">
    <PanelTitle icon={<Layers/>} end={choosing?<span className={"time-tag"+(!practice&&seconds<=10?" urgent":"")}><Clock3 size={14}/>{practice?"시간 제한 없음":seconds+"초"}</span>:<span className="panel-meta">한계 무게 <b>13</b></span>}>받침대</PanelTitle>
    {choosing&&!locked&&<p className="gesture-hint"><Hand size={16}/>바위를 끌어 놓거나, 바위와 받침대를 차례로 누르세요.</p>}
    <div className="platform-board" style={{gridTemplateColumns:"repeat("+view.piles.length+", minmax(0,1fr))"}}>
      {view.piles.map((pile,i)=>{
        const danger=view.riskLane===i;
        const l=LANES[i],sum=total(pile),preview=choosing&&previewLane===i&&previewCard!==null;
        const amount=sum+(preview?previewCard:0);
        const drops=choosing?[]:(view.history.at(-1)?.steps??[]).filter(step=>step.lane===i);
        const penalty=drops.reduce((sum,step)=>sum+step.penalty,0);
        const canMove=interactive&&stagedLane===i&&stagedCard!==null;
        const pickLane=()=>{if(interactive)setLane(i);};
        return <button key={i} ref={el=>{platforms.current[i]=el;}} type="button" className={"platform "+l.color+(danger?" at-risk":"")+(preview?" staged":"")+(drag?.target===i?" over":"")+(canMove?" movable":"")+(drops.length?" after-settle":"")+(penalty?" tipped":"")}
          aria-label={l.name+" 받침대 "+l.letter+", 무게 "+sum+", 바위 "+pile.length+"개"+(danger?", 위험 받침대":"")} aria-pressed={choosing&&stagedLane===i} aria-disabled={!interactive}
          {...(canMove?bindings({weight:stagedCard,placed:true},pickLane):{onClick:onTap(pickLane)})}>
          <span className="platform-top"><strong>{l.letter}</strong><span>{l.name}</span></span>
          {danger&&<span className="risk-pin">위험 +1</span>}
          <span className="physical-plinth">
            <span className="plinth-shadow"/><span className="plinth-base"/><span className="plinth-face"><i/></span>
            <span className={"stack"+(pile.length>6?" crowded":"")} title={pile.join(" + ")}>
              {!pile.length&&!preview&&<span className="platform-plus"><Plus size={18}/></span>}
              {pile.map((n,j)=><span className="on-plinth" key={j+"-"+n}><Stone value={n}/></span>)}
              {preview&&<span key={"preview-"+previewCard} className="on-plinth my-stone"><Stone value={previewCard}/></span>}
            </span>
          </span>
          <span className={"platform-weight"+(preview&&amount>=13?" pressure":"")}><b>{sum}</b>{preview&&<em> + {previewCard}</em>}<small> / 13</small></span>
          <span className="weight-track"><i style={{width:Math.min(100,amount/13*100)+"%"}}/></span>
          <span className="platform-caption">{preview?(locked?"제출한 바위":amount>=13?"예상 벌점 "+(pile.length+Number(danger))+"점":"내 바위 미리보기"):choosing&&stagedLane===i?"받침대 선택됨":penalty?"정산 벌점 "+penalty+"점":"바위 "+pile.length+"개"}</span>
        </button>;
      })}
    </div>
    {choosing&&(locked?<div className="stone-locked" role="status"><LockKeyhole size={18}/><div><strong>배치를 확정했어요</strong><p>{LANES[locked.lane].letter} 받침대 · 무게 {locked.card} · {tactics[locked.tactic]}</p></div><small>{remaining} / {view.size}명 제출</small></div>:<>
      <div className="tray-label"><h3>내 바위</h3><small>{view.me.hand.length}개 남음</small></div>
      <div ref={tray} className={"stone-tray"+(drag?.piece.placed&&drag.target==="tray"?" take-back":"")} aria-label="내 바위">{Object.entries(hand).map(([key,count])=>{
        const value=Number(key),selected=card===value;
        return <button key={value} type="button" aria-label={"무게 "+value+", "+count+"장"} aria-pressed={selected} disabled={busy} className={"stone-pick"+(selected?" chosen":"")+(drag?.piece.weight===value?" lifting":"")}
          {...bindings({weight:value,placed:false},()=>{if(interactive)setCard(value);})}><Stone value={value}/>{count>1&&<small>×{count}</small>}{selected&&<i><Check size={10}/></i>}</button>;
      })}</div>
      <div className="tactic-row"><span>배치 방식</span><div className="tactics">{(["normal","rainbow","pass"] as const).map(t=><button type="button" key={t} aria-pressed={tactic===t} className={tactic===t?"picked":""} disabled={busy||(t!=="normal"&&view.me[t]===0)} onClick={()=>setTactic(t)}>
        {t==="normal"?<CircleDot size={14}/>:t==="rainbow"?<Sparkles size={14}/>:<Hourglass size={14}/>} {tactics[t]} {t!=="normal"&&<small>×{view.me[t]}</small>}
      </button>)}</div></div>
      <p className="hint tactic-hint">{tactic==="normal"?"일반 배치는 높은 숫자부터 놓습니다.":tactic==="rainbow"?"레인보우끼리 높은 숫자부터, 일반 배치보다 먼저 놓습니다.":"일반 배치가 끝난 뒤 패스끼리 작은 숫자부터 놓습니다."}</p>
      <button type="button" className="primary full" disabled={busy||!ready} onClick={()=>{if(card!==null&&lane!==null)play({card,lane,tactic});}}><LockKeyhole size={15}/>
        {ready?LANES[stagedLane].letter+" · "+stagedCard+" 확정":"배치 확정"}<ArrowRight size={16} className="button-end"/></button>
    </>)}
    {drag&&<div className="floating-piece rock-in-hand" aria-hidden="true" style={{left:drag.x,top:drag.y}}><Stone value={drag.piece.weight}/></div>}
  </section>;
}
