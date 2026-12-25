"use client";
import { useMemo, useState } from "react";
import { SpecialTable } from "./SpecialTable";
import { VersusTable } from "./VersusTable";
import type { VersusMove } from "@/lib/versus";
import type { SpecialMove } from "@/lib/special";
import { WallTable } from "./WallTable";
import { isWallGame } from "@/lib/wall-go";
import type { WallAction } from "@/lib/wall-go";
import { StoneBoard } from "./StoneBoard";
import { ArrowRight, BookOpen, Check, ChevronDown, Clock3, Copy, Crown, DoorOpen, Flag, KeyRound, Link2, ListOrdered, Play, QrCode, Repeat2, Share2, Shuffle, Trophy, UserRound, UsersRound } from "lucide-react";
import { LANES, profile } from "@/lib/heavy13";
import type { Move, RoundRecord, Tactic, View } from "@/lib/heavy13";
import { PuzzleTable } from "./PuzzleTable";
import { GAME_IDS, GAMES, gameSetup, supportsSize } from "@/lib/game-catalog";
import type { GameId } from "@/lib/game-catalog";
import type { GameView, PuzzleMove } from "@/lib/puzzles/model";
import { encodeQr } from "@/lib/qr";
import { Alert, Dialog, PanelTitle } from "./Lobby";

type Props = {
  view: GameView; busy: boolean; error: string; practice: boolean; seconds: number; clockOffset: number;
  run: (op: "start"|"play"|"ready", move?: Move|PuzzleMove|WallAction|VersusMove|SpecialMove)=>void;
  exit: ()=>void; copy: (type: "link"|"code"|"share")=>void; guide: ()=>void;
  switchGame?: (game: GameId) => void;
};
const tactics: Record<Tactic,string> = { normal: "일반", rainbow: "레인보우", pass: "패스" };
function nick(view: View, id: string) { return view.seats.find(s=>s.id===id)?.name ?? "플레이어"; }
function RoomLine({ view, practice, exit }: Pick<Props,"view"|"practice"|"exit">) {
  return <div className="room-line"><span><i className="tiny-dot"/>{practice?"연습 테이블":"온라인 테이블"}<span className="room-divider">/</span><b>{practice?"COM 매치":view.code}</b></span><button className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button></div>;
}
function QrInviteDialog({ url, code, close, copy }: { url: string; code: string; close: () => void; copy: (type: "link"|"code"|"share") => void }) {
  const qr = useMemo(() => {
    try { return encodeQr(url); } catch { return null; }
  }, [url]);
  const margin = 3;
  return <Dialog title="QR 코드로 참가하기" close={close}>
    <div className="qr-dialog-body">
      {qr && <div className="qr-svg-frame" role="img" aria-label={"방 코드 "+code+" 초대 QR 코드"}>
        <svg viewBox={"0 0 "+(qr.size+margin*2)+" "+(qr.size+margin*2)} shapeRendering="crispEdges">
          <rect width={qr.size+margin*2} height={qr.size+margin*2} fill="#ffffff"/>
          {qr.modules.map((dark, i) => dark ? <rect key={i} x={(i%qr.size)+margin} y={Math.floor(i/qr.size)+margin} width="1" height="1" fill="#13453d"/> : null)}
        </svg>
      </div>}
      <p className="qr-code-caption">방 코드 <b>{code}</b></p>
      <div className="copy-actions">
        <button type="button" className="secondary" onClick={()=>copy("code")}><Copy size={16}/>코드 복사</button>
        <button type="button" className="primary" onClick={()=>copy("link")}><Link2 size={16}/>초대 링크 복사</button>
      </div>
    </div>
  </Dialog>;
}
function Waiting({view:v,busy,error,run,exit,copy,guide,switchGame,openSwitcher}:Props & { openSwitcher: () => void }) {
  const n=v.seats.length, host=v.host===v.me.id, cfg=gameSetup(v.game,v.size,v.fenceMode);
  const canShare=typeof navigator!=="undefined"&&typeof navigator.share==="function";
  const [qrOpen,setQrOpen]=useState(false);
  const inviteUrl=typeof location!=="undefined"?new URL("?room="+v.code+"&game="+v.game,location.href).href:"";
  return <main className="wrap game-main"><RoomLine view={v} practice={false} exit={exit}/><div className="waiting-intro"><span className="eyeline"><span className="tiny-dot"/>{v.size}인 개인전</span><h1>{GAMES[v.game].name} 대기실</h1><p>초대 링크를 보내거나 친구에게 방 코드를 알려주세요.</p></div>
    <div className="waiting-grid"><section className="panel"><PanelTitle icon={<KeyRound/>}>초대 코드</PanelTitle><div className="invite-code">{v.code}</div><div className="copy-actions copy-actions-wrap"><button type="button" className="secondary" onClick={()=>copy("code")}><Copy size={16}/>코드 복사</button><button type="button" className="primary" onClick={()=>copy("link")}><Link2 size={16}/>초대 링크 복사</button><button type="button" className="secondary" onClick={()=>setQrOpen(true)}><QrCode size={16}/>QR 코드</button>{canShare&&<button type="button" className="secondary" onClick={()=>copy("share")}><Share2 size={16}/>공유</button>}</div>
    <div className="room-detail"><span>게임</span><b className="room-detail-game">{GAMES[v.game].name}{switchGame&&<button type="button" className="switch-inline-btn" disabled={busy} onClick={openSwitcher}><Shuffle size={13}/>다른 게임으로 변경</button>}</b><span>게임 구성</span><b>{v.size}인 · {cfg.material} · {isWallGame(v.game)||v.game==="card-janggi"?"단판":v.game==="color-link"?"2점 선승":v.game==="hidden-word"?"한 사람씩 출제":v.game==="equation-tower"?(v.towerGoal??10)+"점 선승":cfg.rounds+"라운드"}</b></div>
    <div className="waiting-guide"><strong>한눈에 보는 규칙</strong><p>{GAMES[v.game].guide}</p><button type="button" className="text-btn" onClick={guide}><BookOpen size={14}/>전체 규칙서 보기</button></div></section>
    <section className="panel"><PanelTitle icon={<UsersRound/>} end={<b className="counter">{n} / {v.size}</b>}>플레이어</PanelTitle><div className="waiting-members">{Array.from({length:v.size},(_,i)=><div key={v.seats[i]?.id??i} className={"member "+(!v.seats[i]?"empty":"")}><span className={"avatar av"+(i%6)}>{v.seats[i]?[...v.seats[i].name][0]:<UserRound size={15}/>}</span><span>{v.seats[i]?.name??"빈자리"}</span>{v.seats[i]?.id===v.me.id&&<small>나</small>}{v.seats[i]?.id===v.host&&<span className="host-tag"><Crown size={13}/>방장</span>}</div>)}</div>
    <Alert>{error}</Alert>{host?<button className="primary full" disabled={busy||n!==v.size} onClick={()=>run("start")}><Play size={16}/>{n===v.size?"게임 시작":(v.size-n)+"명 더 기다리는 중"}</button>:<p className="waiting-note"><Clock3 size={15}/>방장이 시작하면 자동으로 게임판이 열려요.</p>}</section></div>
    {qrOpen&&<QrInviteDialog url={inviteUrl} code={v.code} close={()=>setQrOpen(false)} copy={copy}/>}
    </main>;
}
export function Table(props:Props) {
  const [switcherOpen,setSwitcherOpen]=useState(false);
  const compatible=useMemo(()=>GAME_IDS.filter(id=>supportsSize(id,props.view.size)),[props.view.size]);
  const content=props.view.phase==="lobby"?<Waiting {...props} openSwitcher={()=>setSwitcherOpen(true)}/>
    :props.view.special?<SpecialTable {...props}/>
    :props.view.versus?<VersusTable {...props}/>
    :props.view.wall?<WallTable {...props}/>
    :props.view.puzzle?<PuzzleTable {...props}/>
    :<Match {...props}/>;
  return <>
    {content}
    {props.view.phase==="finished"&&props.switchGame&&<div className="wrap switch-game-bar"><button type="button" className="secondary" disabled={props.busy} onClick={()=>setSwitcherOpen(true)}><Shuffle size={15}/>같은 멤버 그대로 다른 게임으로 갈아타기</button></div>}
    {switcherOpen&&props.switchGame&&<Dialog title="다른 게임으로 갈아타기" close={()=>setSwitcherOpen(false)}>
      <p className="confirm-text">현재 인원({props.view.size}인)으로 바로 시작할 수 있는 게임 목록입니다. 바꾸면 모두 대기실로 모입니다.</p>
      <div className="switch-grid">
        {compatible.map(id=><button key={id} type="button" disabled={props.busy||id===props.view.game} className={"switch-item"+(id===props.view.game?" current":"")} onClick={()=>{setSwitcherOpen(false);props.switchGame?.(id);}}>
          <img src={GAMES[id].image} alt=""/>
          <div><strong>{GAMES[id].name}</strong><small>{GAMES[id].genre}{id===props.view.game?" · 현재 게임":""}</small></div>
        </button>)}
      </div>
    </Dialog>}
  </>;
}
function Match({view:v,busy,error,practice,seconds,run,exit,guide}:Props) {
  const me=v.me, isChoose=v.phase==="choose", over=v.phase==="finished";
  const cfg=profile(v.size), ownSeat=v.seats.find(s=>s.id===me.id)!;
  const ready=v.seats.filter(s=>s.ready).length;
  const record=v.history[v.history.length-1];
  const ranked=[...v.seats].sort((a,b)=>a.score-b.score);
  const winners=ranked.filter(s=>s.score===ranked[0].score);
  const recentScore=record?.steps.find(s=>s.id===me.id)?.penalty??0;
  return <main className="wrap game-main"><RoomLine view={v} practice={practice} exit={exit}/>
    <div className="game-heading"><div><div className="eyeline"><i className="tiny-dot"/>{over?"최종 결과":isChoose?"비공개 선택":"라운드 결과"}</div><h1>{over?"게임 종료":"무거운 "}{!over&&<em>13</em>}</h1></div><div className="round-wrap"><span>ROUND</span><b>{String(v.round).padStart(2,"0")}<small> / {String(cfg.rounds).padStart(2,"0")}</small></b></div></div>
    <div className="round-track" aria-label={v.round+"라운드"}>{Array.from({length:cfg.rounds},(_,i)=><i key={i} className={i+1<v.round||over?"done":i+1===v.round?"current":""}/>)}</div>
    {over&&<section className="winner-panel"><div className="winner-medal"><Trophy size={32}/></div><div><div className="eyeline">{winners.length>1?"공동 우승":"우승"}</div><h2>{winners.map(s=>s.name).join(" · ")}</h2><p>최종 벌점 <b>{ranked[0].score}점</b></p></div></section>}
    <div className="match-grid"><div className="main-stack">
      <StoneBoard view={v} practice={practice} busy={busy} seconds={seconds} play={move=>run("play",move)}/>
      {!isChoose&&record&&<section className="panel"><PanelTitle icon={<ListOrdered/>} end={<span className="panel-meta">내 벌점 <b>+{recentScore}</b></span>}>{record.round}라운드 정산</PanelTitle><RecordLines record={record} view={v}/>
      <button className="primary full next-round" disabled={busy||ownSeat.ready} onClick={()=>run("ready")}>{over?<Repeat2 size={16}/>:<Check size={16}/>} {over?(ownSeat.ready?"재대결 응답 대기 중":practice?"다시 연습하기":"같은 멤버로 재대결"):(ownSeat.ready?"다른 플레이어 확인 중":"다음 라운드")}<span className="button-end">{ownSeat.ready?ready+"/"+v.size:<ArrowRight size={16}/>}</span></button>
      {!over&&!practice&&<p className="under-action">모두 확인하거나 {seconds}초 뒤에 다음 라운드를 시작합니다.</p>}{over&&!practice&&<p className="under-action">전원이 재대결을 선택하면 새 게임이 시작됩니다.</p>}</section>}
      <Alert>{error}</Alert></div>
      <aside className="side-stack"><section className="panel score-panel"><PanelTitle icon={<Trophy/>} end={<span className="panel-meta">{over?"최종":"누적"} 벌점</span>}>점수판</PanelTitle>
      {(over?ranked:v.seats).map(s=>{const index=v.seats.findIndex(p=>p.id===s.id);return <div className="score-row" key={s.id}>{over?<b className="rank">{1+ranked.findIndex(p=>p.score===s.score)}위</b>:<span className={"avatar av"+index}>{[...s.name][0]}</span>}<div><b>{s.name}{s.id===me.id&&<small className="me-label">나</small>}</b><small>{over?(s.ready?"재대결 준비":"최종 집계"):isChoose?(s.locked?"제출 완료":"선택 중"):(s.ready?"확인 완료":"결과 확인 중")}</small></div><strong>{s.score}<span>점</span></strong></div>})}
      {!over&&<div className="priority-note"><Flag size={14}/><span>동률 우선 <b>{nick(v,v.first)}</b></span></div>}</section>
      {v.history.length>0&&<section className="panel history-panel"><PanelTitle icon={<Clock3/>}>라운드 기록</PanelTitle>{v.history.slice().reverse().map(rec=><details key={rec.round}><summary><span>{rec.round}라운드</span><small>벌점 {rec.steps.reduce((s,x)=>s+x.penalty,0)}점</small><ChevronDown size={15}/></summary><RecordLines view={v} record={rec} compact/></details>)}</section>}
      <button className="secondary full" onClick={guide}><BookOpen size={16}/>규칙서 열기</button></aside>
    </div></main>;
}

function RecordLines({view,record,compact=false}:{view:View;record:RoundRecord;compact?:boolean}) {
  return <ol className={"record-list"+(compact?" compact":"")}>{record.steps.map((s,i)=><li key={s.id}><span className="order">{i+1}</span><div><b>{nick(view,s.id)}{s.auto&&<small>자동</small>}</b><span>{LANES[s.lane].letter} · {LANES[s.lane].name} {tactics[s.tactic]} <i>·</i> {s.before} + {s.card} → {s.after}</span></div><strong className={s.penalty?"bad":""}>{s.penalty?"+"+s.penalty+"점":"안전"}</strong></li>)}</ol>;
}
