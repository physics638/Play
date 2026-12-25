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
import { gameCopy, UI } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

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
  const [lang]=useLang();
  const t=UI[lang];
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
    <div className="room-line"><span><i className="tiny-dot"/>{view.code}</span><button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>{t.lobbyBtn}</button></div>
    <div className="game-heading"><div><p className="eyeline">{t.bidCount}</p><h1>{gameCopy(view.game,lang).name}</h1></div><div className="round-wrap"><span>{state.goal?state.goal+t.firstTo:"ROUND"}</span><b>{view.round}{!state.goal&&<small> / {state.rounds}</small>}</b></div></div>
    <div className="match-grid versus-grid"><section className="panel">
      <PanelTitle icon={<Trophy/>} end={seconds>0?<span className="time-tag">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</span>:null}>
        {state.stage==="open"?t.bidCount:state.stage==="challenge"?t.challenge:state.stage==="proof"?t.submitProof:t.finalResult}
      </PanelTitle>
      {finished&&<p className="versus-winner"><strong>{leaders.join(" · ")}</strong> {leaders.length>1?t.coWinner:t.victory}</p>}
      {state.offer===null?<p>{state.opener?name(state.opener)+"님이 먼저 제안합니다.":"가장 먼저 이동 횟수를 제출한 사람이 최초 제안자가 됩니다."}</p>:<p>최초 제안 · {name(state.opener)}님 {state.offer}회{state.stage==="proof"&&" / "+name(state.solver)+"님 "+state.limit+"회 이내에 증명"}</p>}
      {state.result&&<p className="versus-round-result">{state.result}</p>}
      <BundleBoard key={state.solver??"setup"} problem={state.problem} values={active?moves:state.witness} disabled={busy}
        limit={state.limit??undefined} change={active?setMoves:undefined}/>
      {canBid&&<form className="estimate-form" onSubmit={e=>{
        e.preventDefault();run("play",challenge?{kind:"tower-challenge",count:Number(count)}:{kind:"tower-open",count:Number(count)});
      }}><label>{t.bidCount}<input type="number" required min={1} max={challenge?state.offer!-1:20} value={count} onChange={e=>setCount(e.currentTarget.value)}/></label>
        <button className="primary" disabled={busy} type="submit">{challenge?t.challenge:t.bidCount}</button>
        {challenge&&<button className="secondary" type="button" disabled={busy} onClick={()=>run("play",{kind:"tower-pass"})}>{t.pass}</button>}
      </form>}
      {challenge&&state.submitted!==null&&<p role="status">{state.submitted?state.submitted+"":t.pass}</p>}
      {active&&<div className="versus-buttons">
        <button type="button" className="primary" disabled={busy||!moves.length||!after||(state.goal===null&&!solved)} onClick={()=>run("play",{kind:"tower-proof",moves,role})}>{t.submitProof}</button>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setMoves([]);run("play",{kind:"tower-fold",role});}}>{t.yieldProof}</button>
      </div>}
      {state.stage==="result"&&<button type="button" className="primary versus-next" disabled={busy||own?.ready} onClick={()=>run("ready")}>{own?.ready?t.waitingPlayers:finished?t.rematch:t.nextRound}</button>}
      <Alert>{error}</Alert>
    </section><aside className="panel"><PanelTitle icon={<Trophy/>}>{t.scoreboard}</PanelTitle>
      {scores.map(seat=><div className="score-row" key={seat.id}><b>{seat.name}</b><strong>{seat.score}<span>{t.pointsUnit}</span></strong></div>)}
      <button type="button" className="secondary full versus-next" onClick={guide}><BookOpen size={14}/>{t.rulebook}</button>
    </aside></div>
  </main>;
}
