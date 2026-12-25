"use client";
import { useState } from "react";
import { BookOpen, DoorOpen, Shapes, Trophy } from "lucide-react";
import { duelProblem } from "@/lib/equation-duel";
import type { EquationView } from "@/lib/equation-duel";
import type { GameView } from "@/lib/puzzles/model";
import type { SpecialMove } from "@/lib/special";
import { decodeEquation, validEquation, validProbe } from "@/lib/puzzles/equation-lights";
import { EquationBoard } from "./EquationBoard";
import { Alert, PanelTitle } from "./Lobby";

type Props={view:GameView;state:EquationView;busy:boolean;error:string;seconds:number;exit:()=>void;guide:()=>void;
  run:(op:"play"|"ready",move?:SpecialMove)=>void};
export function EquationDuelTable({view,state,busy,error,seconds,exit,guide,run}:Props){
  const [draft,setDraft]=useState<number[]>([]);
  const setting=state.stage==="set";
  const finished=view.phase==="finished";
  const own=view.seats.find(seat=>seat.id===view.me.id);
  const name=(id:string)=>view.seats.find(seat=>seat.id===id)?.name??"";
  const ranks=[...view.seats].sort((a,b)=>b.score-a.score);
  const canSet=setting&&state.own===null;
  const canProbe=state.stage==="guess"&&state.active;
  return <main className="wrap game-main puzzle-table theme-equation-traffic">
    <div className="room-line"><span><i className="tiny-dot"/>{view.code}</span><button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button></div>
    <div className="game-heading"><div><h1>수식 신호등</h1></div>
      <div className="round-wrap"><span>ROUND</span><b>{view.round}<small> / {state.rounds}</small></b></div>
    </div>
    <div className="match-grid"><section className="panel puzzle-panel">
      <PanelTitle icon={<Shapes/>} end={seconds>0?<span className="time-tag">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</span>:null}>
        {setting?"비공개 출제":state.stage==="guess"?"상대 수식 추리":"라운드 결과"}
      </PanelTitle>
      {setting&&<p>{name(state.assigned)} 님이 풀 등식을 만드세요. 미제출 시 본인만 이번 라운드를 쉽니다. 출제 완료 {state.ready}/{view.seats.length}명</p>}
      {canSet&&<><EquationBoard problem={duelProblem} mode="set" values={draft} disabled={busy} change={setDraft}/>
        <button className="primary full" type="button" disabled={busy||!validEquation(duelProblem,draft)} onClick={()=>run("play",{kind:"equation-set",values:draft})}>비공개로 출제하기</button></>}
      {setting&&!canSet&&<p role="status">내가 낸 등식 {decodeEquation(state.own??[])} · 다른 출제자 대기 중</p>}
      {state.stage==="guess"&&<p>{state.automatic?"자동 출제된":name(state.target)+" 님이 만든"} 등식을 맞히세요. 추리 완료 {state.ready}/{view.seats.length}명</p>}
      {state.stage==="guess"&&(canProbe||state.me.rows.length>0)&&<EquationBoard problem={duelProblem} mode="probe" values={draft} feedback={state.me.rows} disabled={busy||!canProbe} change={setDraft}/>}
      {canProbe&&<button type="button" className="primary full" disabled={busy||!validProbe(duelProblem,draft)}
        onClick={()=>run("play",{kind:"equation-probe",values:draft,attempt:state.me.rows.length+1})}>추측 제출</button>}
      {state.stage==="guess"&&!canProbe&&<p role="status">{state.me.points?"정답 · "+state.me.points+"점":state.me.rows.length?"추측을 모두 사용했습니다.":"출제가 완료되지 않아 이번 라운드를 건너뜁니다."}</p>}
      {state.stage==="result"&&<>{finished&&<p className="versus-winner">{ranks.filter(seat=>seat.score===ranks[0].score).map(seat=>seat.name).join(" · ")} · {ranks[0].score}점</p>}
        <p>{state.automatic?"자동 출제":name(state.target)+" 님의"} 정답 · 내 결과 {state.me.points}점</p>
        {state.solution?<EquationBoard problem={duelProblem} values={state.solution}/>:<p>제출된 정답이 없습니다.</p>}
        <button type="button" className="primary full next-round" disabled={busy||own?.ready} onClick={()=>run("ready")}>{own?.ready?"참가자 대기 중":finished?"다시 대결":"다음 라운드"}</button>
      </>}
      <Alert>{error}</Alert>
    </section><aside className="panel score-panel"><PanelTitle icon={<Trophy/>}>점수판</PanelTitle>
      {ranks.map(seat=><div className="score-row" key={seat.id}><b>{seat.name}</b><strong>{seat.score}<span>점</span></strong></div>)}
      <button type="button" className="secondary full versus-next" onClick={guide}><BookOpen size={14}/>규칙서</button>
    </aside></div>
  </main>;
}
