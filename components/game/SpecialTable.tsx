"use client";
import { useState } from "react";
import { BookOpen, DoorOpen, Trophy } from "lucide-react";
import type { GameView } from "@/lib/puzzles/model";
import { EquationDuelTable } from "./EquationDuelTable";
import { SignalTrailTable } from "./SignalTrailTable";
import { PiggyTable } from "./PiggyTable";
import { CardJanggiTable } from "./CardJanggiTable";
import { ChanceTable } from "./ChanceTable";
import type { SpecialMove } from "@/lib/special";
import { GAMES } from "@/lib/game-catalog";
import { matchesTower,traceBundle } from "@/lib/puzzles/bundle-tower";
import { BundleBoard } from "./BundleBoard";
import { Alert, PanelTitle } from "./Lobby";

type Props={view:GameView;busy:boolean;error:string;seconds:number;exit:()=>void;guide:()=>void;
  run:(op:"play"|"ready",move?:SpecialMove)=>void};

export function SpecialTable(props:Props){
  const state=props.view.special;
  if(!state)return null;
  if(state.game==="piggy-bank")return <PiggyTable key={props.view.matchId+":"+props.view.round} {...props} state={state}/>;
  if(state.game==="card-janggi")return <CardJanggiTable key={props.view.matchId+":"+state.turn+":"+state.stage} {...props} state={state}/>;
  if(state.game==="equation-traffic")return <EquationDuelTable key={props.view.matchId+":"+props.view.round+":"+state.stage} {...props} state={state}/>;
  if("mode" in state)return <SignalTrailTable key={props.view.matchId+":"+props.view.round+":"+state.turn} {...props} state={state}/>;
  if(state.game==="russian-roulette")return <ChanceTable {...props} state={state}/>;
  return <TowerMatch key={props.view.matchId+":"+props.view.round+":"+(state.solver??"")} {...props} state={state}/>;
}
type TowerView=Extract<NonNullable<GameView["special"]>,{game:"equation-tower"}>;
function TowerMatch({view,state,busy,error,seconds,exit,guide,run}:Props&{state:TowerView}){
  const me=view.me.id;
  const [count,setCount]=useState("5");
  const [moves,setMoves]=useState<number[]>([]);
  const name=(id:string|null)=>view.seats.find(seat=>seat.id===id)?.name??"";
  const finished=view.phase==="finished";
  const own=view.seats.find(seat=>seat.id===me);
  const scores=[...view.seats].sort((a,b)=>b.score-a.score);
  const leaders=scores.filter(seat=>seat.score===scores[0].score).map(seat=>seat.name);
  const active=state.stage==="proof"&&state.solver===me;
  const role=state.opener===me?"caller":"challenger";
  const after=active?traceBundle(state.problem,moves):null;
  const solved=!!after&&matchesTower(state.problem,after);
  const canBid=state.stage==="open"&&(state.opener===null||state.opener===me) || state.stage==="challenge"&&state.opener!==me&&state.submitted===null;
  const challenge=state.stage==="challenge";
  return <main className={"wrap game-main theme-"+view.game}>
    <div className="room-line"><span><i className="tiny-dot"/>{view.code}</span><button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button></div>
    <div className="game-heading"><div><p className="eyeline">제안과 도전</p><h1>{GAMES[view.game].name}</h1></div><div className="round-wrap"><span>{state.goal?state.goal+"점 선승":"ROUND"}</span><b>{view.round}{!state.goal&&<small> / {state.rounds}</small>}</b></div></div>
    <div className="match-grid versus-grid"><section className="panel">
      <PanelTitle icon={<Trophy/>} end={seconds>0?<span className="time-tag">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</span>:null}>
        {state.stage==="open"?"최초 제안":state.stage==="challenge"?"더 적은 횟수로 도전":state.stage==="proof"?"풀이 증명":"라운드 결과"}
      </PanelTitle>
      {finished&&<p className="versus-winner"><strong>{leaders.join(" · ")}</strong> {leaders.length>1?"공동 우승":"승리"}</p>}
      {state.offer===null?<p>{state.opener?name(state.opener)+"님이 먼저 제안합니다.":"가장 먼저 이동 횟수를 제출한 사람이 최초 제안자가 됩니다."}</p>:<p>최초 제안 · {name(state.opener)}님 {state.offer}회{state.stage==="proof"&&" / "+name(state.solver)+"님 "+state.limit+"회 이내에 증명"}</p>}
      {state.result&&<p className="versus-round-result">{state.result}</p>}
      <BundleBoard key={state.solver??"setup"} problem={state.problem} values={active?moves:state.witness} disabled={busy}
        limit={state.limit??undefined} change={active?setMoves:undefined}/>
      {canBid&&<form className="estimate-form" onSubmit={e=>{
        e.preventDefault();run("play",challenge?{kind:"tower-challenge",count:Number(count)}:{kind:"tower-open",count:Number(count)});
      }}><label>이동 횟수<input type="number" required min={1} max={challenge?state.offer!-1:20} value={count} onChange={e=>setCount(e.currentTarget.value)}/></label>
        <button className="primary" disabled={busy} type="submit">{challenge?"도전하기":"횟수 제안"}</button>
        {challenge&&<button className="secondary" type="button" disabled={busy} onClick={()=>run("play",{kind:"tower-pass"})}>통과</button>}
      </form>}
      {challenge&&state.submitted!==null&&<p role="status">{state.submitted?state.submitted+"회 도전을 제출했습니다.":"통과했습니다."}</p>}
      {active&&<div className="versus-buttons">
        <button type="button" className="primary" disabled={busy||!moves.length||!after||(state.goal===null&&!solved)} onClick={()=>run("play",{kind:"tower-proof",moves,role})}>증명 제출</button>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setMoves([]);run("play",{kind:"tower-fold",role});}}>증명 포기</button>
      </div>}
      {state.stage==="result"&&<button type="button" className="primary versus-next" disabled={busy||own?.ready} onClick={()=>run("ready")}>{own?.ready?"참가자 대기 중":finished?"다시 대결":"다음 라운드"}</button>}
      <Alert>{error}</Alert>
    </section><aside className="panel"><PanelTitle icon={<Trophy/>}>점수판</PanelTitle>
      {scores.map(seat=><div className="score-row" key={seat.id}><b>{seat.name}</b><strong>{seat.score}<span>점</span></strong></div>)}
      <button type="button" className="secondary full versus-next" onClick={guide}><BookOpen size={14}/>규칙서</button>
    </aside></div>
  </main>;
}
