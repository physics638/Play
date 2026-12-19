"use client";
import { useState } from "react";
import { BookOpen, DoorOpen, Eye, Flag, Sparkles, Trophy } from "lucide-react";
import type { GameView } from "@/lib/puzzles/model";
import type { ChanceView,SpecialMove } from "@/lib/special";
import { Alert, PanelTitle } from "./Lobby";

type Props={view:GameView;state:ChanceView;busy:boolean;error:string;seconds:number;exit:()=>void;guide:()=>void;
  run:(op:"play"|"ready",move?:SpecialMove)=>void};

export function ChanceTable({view,state,busy,error,seconds,exit,guide,run}:Props){
  const [selected,setSelected]=useState<number|null>(null);
  const active=state.stage==="pick"&&state.actor===view.me.id;
  const canPick=active&&selected!==null&&state.tiles[selected]===null&&!busy;
  const own=view.seats.find(seat=>seat.id===view.me.id);
  const ranked=[...view.seats].sort((a,b)=>b.score-a.score);
  const winners=ranked.filter(seat=>seat.score===ranked[0].score).map(seat=>seat.name).join(" · ");
  const actor=view.seats.find(seat=>seat.id===state.actor)?.name;
  function select(kind:"chance-open"|"chance-peek"){
    if(!canPick||selected===null)return;
    run("play",{kind,index:selected,turn:state.turn});
    if(kind==="chance-open")setSelected(null);
  }
  return <main className="wrap game-main theme-russian-roulette">
    <div className="room-line"><span><i className="tiny-dot"/>{view.solo?"혼자 연습":view.code}</span><button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button></div>
    <div className="game-heading"><div><p className="eyeline">위험 타일 카드 게임</p><h1>러시안 룰렛</h1></div>
      <div className="round-wrap"><span>ROUND</span><b>{view.round}<small> / {state.rounds}</small></b></div></div>
    <div className="match-grid"><section className="panel">
      <PanelTitle icon={<Flag/>} end={seconds>0?<span className="time-tag">{seconds}초</span>:null}>
        {view.phase==="finished"?"최종 결과":state.stage==="result"?"라운드 결과":actor+" 님의 차례"}
      </PanelTitle>
      {view.phase==="finished"&&<p className="versus-winner"><strong>{winners}</strong> · {ranked[0].score}점</p>}
      <p className="puzzle-help">보너스 타일 +2점 · 경고 타일 −1점 · 남은 경고 {state.risksLeft}장{view.solo&&" · 공개 기회 "+state.flipsLeft+"회"}</p>
      <div className="chance-board" role="group" aria-label="타일 고르기">{state.tiles.map((value,i)=>{
        const peek=state.privateTile?.index===i&&value===null?state.privateTile.kind:null;
        const visible=value??peek;
        return <button type="button" key={i} aria-pressed={selected===i} disabled={!active||value!==null||busy}
          aria-label={(i+1)+"번 타일 "+(visible==="safe"?"보너스":visible==="risk"?"경고":"뒤집히지 않음")}
          className={"chance-tile"+(visible?" "+visible:"")+(peek?" peek":"")} onClick={()=>setSelected(i)}>
          <small>{i+1}</small><b>{visible==="safe"?<Sparkles size={24}/>:visible==="risk"?<Flag size={23}/>:"?"}</b>
          <span>{peek?"나만 확인":value==="safe"?"+2":value==="risk"?"−1":" "}</span>
        </button>;
      })}</div>
      {state.last&&<p className="versus-round-result" role="status">{state.last.name} · {state.last.index+1}번 · {state.last.kind==="risk"?"경고 −1점":"보너스 +2점"}</p>}
      {active&&<div className="versus-buttons"><button className="primary" type="button" disabled={!canPick} onClick={()=>select("chance-open")}>선택한 타일 공개</button>
        <button className="secondary" type="button" disabled={!canPick||!!state.privateTile} onClick={()=>select("chance-peek")}><Eye size={15}/>나만 확인하기</button></div>}
      {state.stage==="result"&&<button type="button" className="primary versus-next" disabled={busy||own?.ready}
        onClick={()=>run("ready")}>{own?.ready?"참가자 대기 중":view.phase==="finished"?"다시 하기":"다음 라운드"}</button>}
      <Alert>{error}</Alert>
    </section><aside className="panel"><PanelTitle icon={<Trophy/>}>점수판</PanelTitle>
      {ranked.map(seat=><div className="score-row" key={seat.id}><b>{seat.name}</b><strong>{seat.score}<span>점</span></strong></div>)}
      <button type="button" className="secondary full versus-next" onClick={guide}><BookOpen size={14}/>규칙서</button>
    </aside></div>
  </main>;
}
