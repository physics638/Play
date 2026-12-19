"use client";
import { useState } from "react";
import { BookOpen, DoorOpen, PiggyBank, Trophy } from "lucide-react";
import { Alert, PanelTitle } from "./Lobby";
import type { GameView } from "@/lib/puzzles/model";
import type { PiggyView, PiggyMove } from "@/lib/piggy-bank";

type Props={view:GameView;state:PiggyView;busy:boolean;error:string;seconds:number;exit:()=>void;guide:()=>void;
  run:(op:"play"|"ready",move?:PiggyMove)=>void};
export function PiggyTable({view,state,busy,error,seconds,exit,guide,run}:Props){
  const [chosen,setChosen]=useState<number|null>(null);
  const [dark,setDark]=useState(1),[light,setLight]=useState(0),[guess,setGuess]=useState("");
  const [recipient,setRecipient]=useState(state.answerer);
  const active=state.actor===view.me.id;
  const mayReview=state.reviewers.includes(view.me.id)&&!state.passed.includes(view.me.id);
  const name=(id:string|null)=>view.seats.find(seat=>seat.id===id)?.name??"";
  const own=view.seats.find(seat=>seat.id===view.me.id);
  const scores=[...view.seats].sort((a,b)=>b.score-a.score);
  const finished=view.phase==="finished";
  const action={deposit:"동전 넣기",answer:"동전 수 맞히기",review:"대답 판정",result:"차례 결과"}[state.stage];
  const color=state.color==="dark"?"검은":"흰";
  return <main className="wrap game-main theme-piggy-bank">
    <div className="room-line"><span><i className="tiny-dot"/>{view.solo?"봇과 연습":view.code}</span>
      <button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button>
    </div>
    <div className="game-heading"><div><h1>돼지 저금통</h1><p>동전 수를 기억하고 대답을 판정하세요.</p></div>
      <div className="round-wrap"><span>TURN</span><b>{view.round}<small> / {state.rounds}</small></b></div>
    </div>
    <div className="match-grid versus-grid">
      <section className="panel"><PanelTitle icon={<PiggyBank/>} end={seconds>0?<span className="time-tag">{seconds}초</span>:null}>{action}</PanelTitle>
        {state.actor&&<p>{active?"내 차례":name(state.actor)+" 님의 차례"}</p>}
        <div className="pig-banks" aria-label="저금통">{state.banks.map((serial,i)=>
          <button className="secondary" type="button" key={serial} aria-pressed={state.bank===i||chosen===i}
            disabled={!active||busy||state.stage!=="deposit"} onClick={()=>setChosen(i)}>
            <PiggyBank size={34}/><strong>{serial}번 저금통</strong>
          </button>)}</div>
        {state.stage==="deposit"&&active&&<form className="estimate-form" onSubmit={event=>{
          event.preventDefault();if(chosen!==null)run("play",{kind:"pig-deposit",bank:chosen,dark,light,recipient});
        }}>
          <label>검은 동전<input type="number" value={dark} min={0} max={4} required onChange={event=>setDark(Number(event.currentTarget.value))}/></label>
          <label>흰 동전<input type="number" value={light} min={0} max={4} required onChange={event=>setLight(Number(event.currentTarget.value))}/></label>
          <label className="pig-recipient">받는 사람<select value={recipient} onChange={event=>setRecipient(event.currentTarget.value)}>
            {view.seats.filter(seat=>seat.id!==state.depositor).map(seat=><option key={seat.id} value={seat.id}>{seat.name}</option>)}
          </select></label>
          <button className="primary" disabled={busy||chosen===null||dark+light<1||dark+light>4}>넣고 넘기기</button>
          <p>동전을 합쳐 1~4개 넣으면 {name(recipient)} 님이 {color} 동전의 개수를 답합니다.</p>
        </form>}
        {state.deposit&&<p className="versus-round-result">이번에 넣은 동전 · 검은 {state.deposit.dark}개 · 흰 {state.deposit.light}개</p>}
        {state.stage==="answer"&&active&&<form className="estimate-form" onSubmit={event=>{
          event.preventDefault();run("play",{kind:"pig-answer",count:Number(guess)});
        }}><label>저금통 속 {color} 동전 수<input type="number" inputMode="numeric" min={0} max={1+4*view.round}
          required value={guess} onChange={event=>setGuess(event.currentTarget.value)}/></label>
          <button className="primary" disabled={busy||!guess}>대답 제출</button>
        </form>}
        {state.answer!==null&&<p>{name(state.answerer)} 님의 대답 · {color} 동전 {state.answer}개</p>}
        {state.stage==="review"&&<p className="puzzle-help">{state.passed.length}명 넘김 · 먼저 의심한 한 명이 판정합니다.</p>}
        {state.stage==="review"&&mayReview&&<div className="versus-buttons">
          <button className="primary" disabled={busy} onClick={()=>run("play",{kind:"pig-review",challenge:true})}>의심하기</button>
          <button className="secondary" disabled={busy} onClick={()=>run("play",{kind:"pig-review",challenge:false})}>넘기기</button>
        </div>}
        {state.stage==="result"&&<>
          {state.opened&&<p>저금통 공개 · 검은 {state.opened.dark}개 · 흰 {state.opened.light}개</p>}
          <p role="status" className="versus-round-result">{state.summary}</p>
          {finished&&<p className="versus-winner">{scores.filter(seat=>seat.score===scores[0].score).map(seat=>seat.name).join(" · ")} · {scores[0].score}점</p>}
          <button className="primary versus-next" disabled={busy||own?.ready} onClick={()=>run("ready")}>
            {own?.ready?"참가자 대기 중":finished?"다시 하기":"다음 차례"}
          </button>
        </>}
        <Alert>{error}</Alert>
      </section>
      <aside className="panel"><PanelTitle icon={<Trophy/>}>점수판</PanelTitle>
        {scores.map(seat=><div className="score-row" key={seat.id}><div><b>{seat.name}</b><small>{seat.id===state.depositor?"넣기":seat.id===state.answerer?"대답":state.stage==="review"&&state.reviewers.includes(seat.id)?"의심 가능":""}</small></div>
          <strong>{seat.score}<span>점</span></strong></div>)}
        <button className="secondary full versus-next" onClick={guide}><BookOpen size={15}/>규칙서</button>
      </aside>
    </div>
  </main>;
}
