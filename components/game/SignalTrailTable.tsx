"use client";
import { useState } from "react";
import { ArrowDownLeft, ArrowDownRight, BookOpen, DoorOpen, Eye, Flag, Radar, Shield, Shuffle, Trophy } from "lucide-react";
import type { GameView } from "@/lib/puzzles/model";
import type { SpecialMove } from "@/lib/special";
import { adjacentSignalNodes, signalCosts } from "@/lib/signal-trail";
import type { SignalMove,SignalView } from "@/lib/signal-trail";
import { Alert, PanelTitle } from "./Lobby";

type Props={view:GameView;state:SignalView;busy:boolean;error:string;seconds:number;exit:()=>void;guide:()=>void;
  run:(op:"play"|"ready",move?:SpecialMove)=>void};

function actionDescription(event:SignalView["log"][number]){
  switch(event.kind){
    case "scan-public":
    case "scan-private":
      return (event.kind==="scan-public"?"공개 조사":"나만 본 조사")+" · "+event.readings.map(r=>(r.node+1)+"번 "+(r.tile==="clear"?"안전":"경고")).join(", ");
    case "shift":
      return event.direction===1?"신호 이동 · 시계 방향":"신호 이동 · 반시계 방향";
    case "scramble":
      return event.pair?"비공개 교란 · "+(event.pair[0]+1)+"번 ↔ "+(event.pair[1]+1)+"번":"비공개 교란 · 이전 단서가 달라졌을 수 있음";
    case "wait":return "대기";
    case "quiet":return "비공개 행동 또는 대기";
  }
}

export function SignalTrailTable({view,state,busy,error,seconds,exit,guide,run}:Props){
  const [selection,setSelection]=useState<number[]>([]);
  const me=view.me.id;
  const own=view.seats.find(seat=>seat.id===me);
  const leaders=[...view.seats].sort((a,b)=>b.score-a.score);
  const name=(id:string|null)=>view.seats.find(seat=>seat.id===id)?.name??"";
  const surveying=state.stage==="survey";
  const docking=state.stage==="dock";
  const result=state.stage==="result";
  const canSurvey=surveying&&state.actor===me&&!busy;
  const canDock=docking&&state.dock===null&&!busy;
  const count=state.tiles.length;
  const nearby=(index:number)=>[0,1,count-1].includes((index-state.home+count)%count);
  const [first,second]=selection;
  const last=selection.at(-1);
  const adjacent=selection.length===2&&adjacentSignalNodes(first,second,count);
  const separated=selection.length===2&&!adjacent;
  const phase=surveying?(state.actor===me?"내 조사 차례":name(state.actor)+" 님의 조사 차례"):docking?"최종 도착지 선택":"라운드 결과";

  function select(index:number){
    if(canDock){setSelection([index]);return;}
    if(!canSurvey)return;
    setSelection(value=>value.includes(index)?value.filter(node=>node!==index):[...value.slice(-1),index]);
  }
  function move(action:SignalMove["action"],options:Pick<SignalMove,"node"|"other"|"direction">={}){
    run("play",{kind:"signal",turn:state.turn,action,...options});
    setSelection([]);
  }

  return <main className="wrap game-main theme-russian-roulette">
    <div className="room-line"><span><i className="tiny-dot"/>{view.solo?"혼자 연습":view.code}</span>
      <button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button>
    </div>
    <div className="game-heading"><div><p className="eyeline">play 변형 · 신호 추적</p><h1>러시안 룰렛</h1></div>
      <div className="round-wrap"><span>ROUND</span><b>{view.round}<small> / {state.rounds}</small></b></div>
    </div>
    <div className="match-grid versus-grid trail-grid">
      <section className="panel">
        <PanelTitle icon={<Radar/>} end={seconds>0?<span className="time-tag">{seconds}초</span>:null}>{phase}</PanelTitle>
        {view.phase==="finished"&&<p className="versus-winner"><strong>{leaders.filter(seat=>seat.score===leaders[0].score).map(seat=>seat.name).join(" · ")}</strong> · {leaders[0].score}점</p>}
        <div className="trail-hud"><span>내 크레딧 <b>{state.credits}</b></span><span>숨은 경고 <b>{state.hazards}개</b></span>
          {surveying&&<span>{state.creditMatch?"크레딧 소진":"조사"} <b>{state.creditMatch?state.depleted+"/"+state.cutoff+"명":state.turn+"/"+state.turns}</b></span>}{docking&&<span>제출 <b>{state.ready}/{view.seats.length}</b></span>}
        </div>
        <div className="trail-ring" role="group" aria-label="신호 지도">
          <div className="trail-center"><Radar size={31}/><strong>{state.home+1}번이 내 자리</strong><small>{result?"전체 신호 공개":docking?"내 자리와 양옆에 도착":"번호를 눌러 칸 선택"}</small></div>
          {state.tiles.map((reading,index)=>{
            const theta=index*2*Math.PI/count;
            const marker=state.markers.find(candidate=>candidate.node===index);
            const label=reading?(reading.tile==="alert"?"경고":"안전")+(reading.uncertain?" 추정":""):"미확인";
            return <button type="button" key={index} className={"trail-node "+(reading?.tile??"")+(reading?.uncertain?" uncertain":"")+(nearby(index)&&docking?" reach":"")+(state.dock===index?" docked":"")}
              style={{left:(50+38*Math.sin(theta))+"%",top:(50-38*Math.cos(theta))+"%"}} aria-label={(index+1)+"번 "+label+(marker?" · "+(marker.id===me?"내 자리":name(marker.id)+" 자리"):"")}
              aria-pressed={selection.includes(index)||state.dock===index} disabled={!canSurvey&&!(canDock&&nearby(index))} onClick={()=>select(index)}>
              <span>{index+1}</span>{reading?.tile==="alert"?<Flag size={18}/>:reading?.tile==="clear"?<Shield size={18}/>:<b>?</b>}
              {marker&&<small className={marker.id===me?"mine":""}>{marker.id===me?"나":name(marker.id)}</small>}
            </button>;
          })}
        </div>
        {surveying&&<><p className="puzzle-help">공개·비공개 조사에는 서로 이웃한 두 칸을, 교란에는 서로 떨어진 두 칸을 선택하세요. 점선 표시는 교란 전 단서입니다.</p>
          <div className="trail-actions">
            <button className="secondary" type="button" disabled={!canSurvey||!adjacent||state.credits<signalCosts["scan-public"]} onClick={()=>move("scan-public",{node:first,other:second})}><Radar size={16}/>공개 조사 <b>1</b></button>
            <button className="secondary" type="button" disabled={!canSurvey||!adjacent||state.credits<signalCosts["scan-private"]} onClick={()=>move("scan-private",{node:first,other:second})}><Eye size={16}/>비공개 조사 <b>2</b></button>
            <button className="secondary" type="button" disabled={!canSurvey||state.credits<signalCosts.shift} onClick={()=>move("shift",{direction:-1})}><ArrowDownLeft size={16}/>반시계 이동 <b>3</b></button>
            <button className="secondary" type="button" disabled={!canSurvey||state.credits<signalCosts.shift} onClick={()=>move("shift",{direction:1})}><ArrowDownRight size={16}/>시계 이동 <b>3</b></button>
            <button className="secondary" type="button" disabled={!canSurvey||!separated||state.credits<signalCosts.scramble} onClick={()=>move("scramble",{node:first,other:second})}><Shuffle size={16}/>비공개 교란 <b>4</b></button>
            <button className="secondary" type="button" disabled={!canSurvey} onClick={()=>move("wait")}>대기 <b>0</b></button>
          </div>
        </>}
        {docking&&<div className="trail-dock">
          <p>{state.dock===null?"안전한 칸에 도착하면 +3점, 경고 칸이면 −2점입니다. 안전하게 도착할 때 크레딧을 4개 이상 남겼다면 1점을 더 받습니다.":"도착지를 제출했습니다. 모두 제출하면 동시에 공개합니다."}</p>
          {state.dock===null&&<button className="primary" type="button" disabled={!canDock||last===undefined||!nearby(last)} onClick={()=>move("dock",{node:last})}>도착지 확정</button>}
        </div>}
        {result&&<button className="primary versus-next" type="button" disabled={busy||own?.ready} onClick={()=>run("ready")}>{own?.ready?"참가자 대기 중":view.phase==="finished"?"다시 하기":"다음 라운드"}</button>}
        <Alert>{error}</Alert>
      </section>
      <aside className="side-stack">
        <section className="panel"><PanelTitle icon={<Trophy/>}>점수판</PanelTitle>
          {leaders.map(seat=>{
            const score=state.scores.find(item=>item.id===seat.id);
            return <div className="score-row" key={seat.id}><div><b>{seat.name}</b>{score&&<small>{score.node+1}번 {state.creditMatch?(score.tile==="clear"?"통과":"경고"):"도착"} · {score.gain>0?"+":""}{score.gain}점</small>}</div><strong>{seat.score}<span>점</span></strong></div>;
          })}
          <button className="secondary full versus-next" type="button" onClick={guide}><BookOpen size={14}/>규칙서</button>
        </section>
        <section className="panel trail-history"><PanelTitle icon={<Radar/>}>조사 기록</PanelTitle>
          {state.log.length===0?<p>첫 조사가 끝나면 여기에 기록됩니다.</p>:<ol>
            {state.log.map((event,index)=><li key={index}><b>{event.actor===me?"나":name(event.actor)}</b><span>{actionDescription(event)}</span></li>)}
          </ol>}
        </section>
      </aside>
    </div>
  </main>;
}
