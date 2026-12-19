"use client";
import { useState } from "react";
import { BookOpen, Crown, DoorOpen, Flag, Shield, Trophy } from "lucide-react";
import { captainHomes, cardTargets, motionCards } from "@/lib/card-janggi";
import type { CardMove, CardView, JanggiPiece } from "@/lib/card-janggi";
import type { GameView } from "@/lib/puzzles/model";
import { Alert, PanelTitle } from "./Lobby";

type Props={view:GameView;state:CardView;busy:boolean;error:string;seconds:number;exit:()=>void;guide:()=>void;
  run:(op:"play"|"ready",move?:CardMove)=>void};
const pieceNames:Record<JanggiPiece["rank"],string>={captain:"장",guard:"수비",scout:"선봉"};
const pieceIcons={captain:Crown,guard:Shield,scout:Flag};
export function CardJanggiTable({view,state,busy,error,seconds,exit,guide,run}:Props){
  const [order,setOrder]=useState<number[]>([]),[from,setFrom]=useState<number|null>(null);
  const own=view.seats.find(seat=>seat.id===view.me.id);
  const name=(id:string|null)=>view.seats.find(seat=>seat.id===id)?.name??"";
  const live=state.stage==="move"&&state.active===view.me.id&&!busy;
  const targets=from!==null&&state.motion!==null&&live?cardTargets(state.board,from,state.motion):[];
  const activated=state.motion===null?null:motionCards[state.motion];
  const opponentCard=state.opponentMotion===null?null:motionCards[state.opponentMotion];
  const finishNote=state.finishReason==="home"?"상대 장의 시작 칸에 도착했습니다.":
    state.finishReason==="capture"?"상대 장을 잡았습니다.":state.finishReason==="material"?"남은 말의 점수로 판정했습니다.":"";
  const canProgram=state.stage==="program"&&state.ownProgram.length===0;
  const queue=canProgram?order:state.ownProgram;
  return <main className="wrap game-main theme-card-janggi">
    <div className="room-line"><span><i className="tiny-dot"/>{view.solo?"봇과 연습":view.code}</span>
      <button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button>
    </div>
    <div className="game-heading"><div><h1>카드 장기</h1><p>카드를 배열하고 상대 장을 잡거나 상대 장의 시작 칸까지 나아가세요.</p></div>
      <div className="round-wrap"><span>수순</span><b>{state.turn}<small> / {state.limit}</small></b></div>
    </div>
    <div className="match-grid versus-grid"><section className="panel">
      <PanelTitle icon={<Crown/>} end={seconds>0?<span className="time-tag">{seconds}초</span>:null}>
        {state.stage==="program"?"이동 카드 배열":state.stage==="move"?(live?"내 차례":name(state.active)+" 님의 차례"):"대국 종료"}
      </PanelTitle>
      {activated&&<div className="janggi-motion"><strong>{activated.symbol} {activated.name}</strong><span>{activated.description}</span></div>}
      <div className={"janggi-board seat-"+state.mySide} aria-label="카드 장기 판">
        {(state.mySide===0?state.board.map((_,i)=>i):state.board.map((_,i)=>state.board.length-1-i)).map(index=>{
          const piece=state.board[index],Icon=piece?pieceIcons[piece.rank]:null;
          const target=targets.includes(index), ownPiece=piece?.side===state.mySide;
          const last=state.last?.from===index||state.last?.to===index;
          const home=captainHomes[1-state.mySide]===index;
          return <button type="button" key={index} className={(target?"janggi-target ":"")+(last?"janggi-last ":"")+(home?"janggi-home":"")}
            aria-label={String.fromCharCode(65+index%6)+(Math.floor(index/6)+1)+(piece?" · "+(ownPiece?"내 ":"상대 ")+pieceNames[piece.rank]:" · 빈칸")+(home?" · 상대 장 시작 칸":"")}
            aria-pressed={from===index} disabled={!live||(!ownPiece&&!target)} onClick={()=>{
              if(target&&from!==null){run("play",{kind:"janggi-step",turn:state.turn,from,to:index});return;}
              setFrom(from===index?null:index);
            }}>
            {Icon&&piece&&<span className={"janggi-piece player-"+piece.side}><Icon size={21}/><small>{pieceNames[piece.rank]}</small></span>}
            {!piece&&target&&<i aria-hidden="true"/>}
            {home&&<span className="janggi-home-flag" aria-hidden="true"><Flag size={13}/></span>}
          </button>;
        })}
      </div>
      {canProgram&&<><p className="puzzle-help">{state.turn===0&&state.cardCount===5&&state.programSize===4?"후공 · ":""}사용 순서 ({order.length}/{state.programSize})</p>
        <div className="janggi-cards">{motionCards.slice(0,state.cardCount).map((card,i)=><button className="secondary" key={card.name} type="button"
          aria-pressed={order.includes(i)} disabled={busy||(!order.includes(i)&&order.length===state.programSize)}
          onClick={()=>setOrder(list=>list.includes(i)?list.filter(item=>item!==i):[...list,i])}>
          <strong>{card.symbol} {card.name}</strong><small>{order.includes(i)?order.indexOf(i)+1+"번째 · ":""}{card.description}</small>
        </button>)}</div>
        <button className="primary full" disabled={busy||order.length!==state.programSize} onClick={()=>run("play",{kind:"janggi-program",turn:state.turn,cards:order})}>카드 순서 확정</button>
      </>}
      {state.stage==="program"&&!canProgram&&<p role="status">카드 순서를 제출했습니다. 상대를 기다리는 중입니다.</p>}
      {live&&<button className="secondary full" onClick={()=>run("play",{kind:"janggi-discard",turn:state.turn})}>카드 버리고 넘기기</button>}
      {state.stage==="result"&&<>
        <p className="versus-winner">{state.draw?"무승부":name(state.winner)+" 님 승리"}</p>
        {finishNote&&<p>{finishNote}</p>}
        <button className="primary full" disabled={busy||own?.ready} onClick={()=>run("ready")}>{own?.ready?"상대 대기 중":"다시 대결"}</button>
      </>}
      <Alert>{error}</Alert>
    </section><aside className="panel"><PanelTitle icon={<Trophy/>}>내 카드 순서</PanelTitle>
      {queue.length?<ol className="janggi-queue">{queue.map(card=><li key={card}>{motionCards[card].name}</li>)}</ol>:<p className="puzzle-help">카드를 고르면 여기서 확인할 수 있습니다.</p>}
      {opponentCard&&<div className="janggi-motion"><strong>상대 공개 카드</strong><span>{opponentCard.symbol} {opponentCard.name}</span></div>}
      <button className="secondary full versus-next" onClick={guide}><BookOpen size={15}/>규칙서</button>
    </aside></div>
  </main>;
}
