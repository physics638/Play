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
import { formatPlayers, formatRank, gameCopy, localizeMaterial, UI } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

type Props = {
  view: GameView; busy: boolean; error: string; practice: boolean; seconds: number; clockOffset: number;
  run: (op: "start"|"play"|"ready", move?: Move|PuzzleMove|WallAction|VersusMove|SpecialMove)=>void;
  exit: ()=>void; copy: (type: "link"|"code"|"share")=>void; guide: ()=>void;
  switchGame?: (game: GameId) => void;
};
const tactics: Record<Tactic,string> = { normal: "일반", rainbow: "레인보우", pass: "패스" };
function nick(view: View, id: string) { return view.seats.find(s=>s.id===id)?.name ?? "플레이어"; }
function RoomLine({ view, practice, exit }: Pick<Props,"view"|"practice"|"exit">) {
  const [lang]=useLang();
  const t=UI[lang];
  return <div className="room-line"><span><i className="tiny-dot"/>{practice?t.practiceTable:t.onlineTable}<span className="room-divider">/</span><b>{practice?"COM":view.code}</b></span><button className="text-btn" onClick={exit}><DoorOpen size={15}/>{t.lobbyBtn}</button></div>;
}
function QrInviteDialog({ url, code, close, copy }: { url: string; code: string; close: () => void; copy: (type: "link"|"code"|"share") => void }) {
  const [lang]=useLang();
  const t=UI[lang];
  const qr = useMemo(() => {
    try { return encodeQr(url); } catch { return null; }
  }, [url]);
  const margin = 3;
  return <Dialog title={t.qrTitle} close={close}>
    <div className="qr-dialog-body">
      {qr && <div className="qr-svg-frame" role="img" aria-label={code}>
        <svg viewBox={"0 0 "+(qr.size+margin*2)+" "+(qr.size+margin*2)} shapeRendering="crispEdges">
          <rect width={qr.size+margin*2} height={qr.size+margin*2} fill="#ffffff"/>
          {qr.modules.map((dark, i) => dark ? <rect key={i} x={(i%qr.size)+margin} y={Math.floor(i/qr.size)+margin} width="1" height="1" fill="#13453d"/> : null)}
        </svg>
      </div>}
      <p className="qr-code-caption">{t.roomCode} <b>{code}</b></p>
      <div className="copy-actions">
        <button type="button" className="secondary" onClick={()=>copy("code")}><Copy size={16}/>{t.copyCode}</button>
        <button type="button" className="primary" onClick={()=>copy("link")}><Link2 size={16}/>{t.copyLink}</button>
      </div>
    </div>
  </Dialog>;
}
function Waiting({view:v,busy,error,run,exit,copy,guide,switchGame,openSwitcher}:Props & { openSwitcher: () => void }) {
  const [lang]=useLang();
  const t=UI[lang];
  const n=v.seats.length, host=v.host===v.me.id, cfg=gameSetup(v.game,v.size,v.fenceMode), gc=gameCopy(v.game,lang);
  const canShare=typeof navigator!=="undefined"&&typeof navigator.share==="function";
  const [qrOpen,setQrOpen]=useState(false);
  const inviteUrl=typeof location!=="undefined"?new URL("?room="+v.code+"&game="+v.game,location.href).href:"";
  return <main className="wrap game-main"><RoomLine view={v} practice={false} exit={exit}/><div className="waiting-intro"><span className="eyeline"><span className="tiny-dot"/>{formatPlayers(v.size+"인",lang)} · {t.soloMode}</span><h1>{gc.name} {t.waitingSuffix}</h1><p>{t.waitingDesc}</p></div>
    <div className="waiting-grid"><section className="panel"><PanelTitle icon={<KeyRound/>}>{t.inviteCode}</PanelTitle><div className="invite-code">{v.code}</div><div className="copy-actions copy-actions-wrap"><button type="button" className="secondary" onClick={()=>copy("code")}><Copy size={16}/>{t.copyCode}</button><button type="button" className="primary" onClick={()=>copy("link")}><Link2 size={16}/>{t.copyLink}</button><button type="button" className="secondary" onClick={()=>setQrOpen(true)}><QrCode size={16}/>{t.qrCode}</button>{canShare&&<button type="button" className="secondary" onClick={()=>copy("share")}><Share2 size={16}/>{t.share}</button>}</div>
    <div className="room-detail"><span>{t.gameLabel}</span><b className="room-detail-game">{gc.name}{switchGame&&<button type="button" className="switch-inline-btn" disabled={busy} onClick={openSwitcher}><Shuffle size={13}/>{t.switchGameShort}</button>}</b><span>{t.gameConfig}</span><b>{formatPlayers(v.size+"인",lang)} · {localizeMaterial(cfg.material,lang)} · {isWallGame(v.game)||v.game==="card-janggi"?t.singleGame:v.game==="color-link"?t.firstTo2:v.game==="hidden-word"?t.rotatingSetter:v.game==="equation-tower"?(v.towerGoal??10)+t.firstTo:t.roundsUnit(cfg.rounds)}</b></div>
    <div className="waiting-guide"><strong>{t.rulesAtGlance}</strong><p>{gc.guide}</p><button type="button" className="text-btn" onClick={guide}><BookOpen size={14}/>{t.openFullRules}</button></div></section>
    <section className="panel"><PanelTitle icon={<UsersRound/>} end={<b className="counter">{n} / {v.size}</b>}>{t.playersTitle}</PanelTitle><div className="waiting-members">{Array.from({length:v.size},(_,i)=><div key={v.seats[i]?.id??i} className={"member "+(!v.seats[i]?"empty":"")}><span className={"avatar av"+(i%6)}>{v.seats[i]?[...v.seats[i].name][0]:<UserRound size={15}/>}</span><span>{v.seats[i]?.name??t.emptySeat}</span>{v.seats[i]?.id===v.me.id&&<small>{t.me}</small>}{v.seats[i]?.id===v.host&&<span className="host-tag"><Crown size={13}/>{t.host}</span>}</div>)}</div>
    <Alert>{error}</Alert>{host?<button className="primary full" disabled={busy||n!==v.size} onClick={()=>run("start")}><Play size={16}/>{n===v.size?t.startGame:t.waitingMore(v.size-n)}</button>:<p className="waiting-note"><Clock3 size={15}/>{t.waitingHostStart}</p>}</section></div>
    {qrOpen&&<QrInviteDialog url={inviteUrl} code={v.code} close={()=>setQrOpen(false)} copy={copy}/>}
    </main>;
}
export function Table(props:Props) {
  const [lang]=useLang();
  const t=UI[lang];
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
    {props.view.phase==="finished"&&props.switchGame&&<div className="wrap switch-game-bar"><button type="button" className="secondary" disabled={props.busy} onClick={()=>setSwitcherOpen(true)}><Shuffle size={15}/>{t.switchGameBar}</button></div>}
    {switcherOpen&&props.switchGame&&<Dialog title={t.switchGameTitle} close={()=>setSwitcherOpen(false)}>
      <p className="confirm-text">{t.switchGameDesc(props.view.size)}</p>
      <div className="switch-grid">
        {compatible.map(id=>{
          const gc=gameCopy(id,lang);
          return <button key={id} type="button" disabled={props.busy||id===props.view.game} className={"switch-item"+(id===props.view.game?" current":"")} onClick={()=>{setSwitcherOpen(false);props.switchGame?.(id);}}>
            <img src={GAMES[id].image} alt=""/>
            <div><strong>{gc.name}</strong><small>{gc.genre}{id===props.view.game?" · "+t.currentGame:""}</small></div>
          </button>;
        })}
      </div>
    </Dialog>}
  </>;
}
function Match({view:v,busy,error,practice,seconds,run,exit,guide}:Props) {
  const [lang]=useLang();
  const t=UI[lang];
  const me=v.me, isChoose=v.phase==="choose", over=v.phase==="finished";
  const cfg=profile(v.size), ownSeat=v.seats.find(s=>s.id===me.id)!;
  const ready=v.seats.filter(s=>s.ready).length;
  const record=v.history[v.history.length-1];
  const ranked=[...v.seats].sort((a,b)=>a.score-b.score);
  const winners=ranked.filter(s=>s.score===ranked[0].score);
  const recentScore=record?.steps.find(s=>s.id===me.id)?.penalty??0;
  return <main className="wrap game-main"><RoomLine view={v} practice={practice} exit={exit}/>
    <div className="game-heading"><div><div className="eyeline"><i className="tiny-dot"/>{over?t.finalResult:t.soloMode}</div><h1>{over?t.gameOver:gameCopy("heavy13",lang).name}</h1></div><div className="round-wrap"><span>ROUND</span><b>{String(v.round).padStart(2,"0")}<small> / {String(cfg.rounds).padStart(2,"0")}</small></b></div></div>
    <div className="round-track" aria-label={t.roundsUnit(v.round)}>{Array.from({length:cfg.rounds},(_,i)=><i key={i} className={i+1<v.round||over?"done":i+1===v.round?"current":""}/>)}</div>
    {over&&<section className="winner-panel"><div className="winner-medal"><Trophy size={32}/></div><div><div className="eyeline">{winners.length>1?t.coWinner:t.winner}</div><h2>{winners.map(s=>s.name).join(" · ")}</h2><p>{t.finalPenalty} <b>{ranked[0].score}{t.pointsUnit}</b></p></div></section>}
    <div className="match-grid"><div className="main-stack">
      <StoneBoard view={v} practice={practice} busy={busy} seconds={seconds} play={move=>run("play",move)}/>
      {!isChoose&&record&&<section className="panel"><PanelTitle icon={<ListOrdered/>} end={<span className="panel-meta"><b>+{recentScore}</b></span>}>R{record.round}</PanelTitle><RecordLines record={record} view={v}/>
      <button className="primary full next-round" disabled={busy||ownSeat.ready} onClick={()=>run("ready")}>{over?<Repeat2 size={16}/>:<Check size={16}/>} {over?(ownSeat.ready?t.waitingRematch:practice?t.playAgain:t.rematch):(ownSeat.ready?t.waitingPlayers:t.nextRound)}<span className="button-end">{ownSeat.ready?ready+"/"+v.size:<ArrowRight size={16}/>}</span></button></section>}
      <Alert>{error}</Alert></div>
      <aside className="side-stack"><section className="panel score-panel"><PanelTitle icon={<Trophy/>} end={<span className="panel-meta">{over?t.finalPenalty:t.totalPenalty}</span>}>{t.scoreboard}</PanelTitle>
      {(over?ranked:v.seats).map(s=>{const index=v.seats.findIndex(p=>p.id===s.id);return <div className="score-row" key={s.id}>{over?<b className="rank">{formatRank(1+ranked.findIndex(p=>p.score===s.score),lang)}</b>:<span className={"avatar av"+index}>{[...s.name][0]}</span>}<div><b>{s.name}{s.id===me.id&&<small className="me-label">{t.me}</small>}</b></div><strong>{s.score}<span>{t.pointsUnit}</span></strong></div>})}
      {!over&&<div className="priority-note"><Flag size={14}/><span><b>{nick(v,v.first)}</b></span></div>}</section>
      {v.history.length>0&&<section className="panel history-panel"><PanelTitle icon={<Clock3/>}>{t.roundHistory}</PanelTitle>{v.history.slice().reverse().map(rec=><details key={rec.round}><summary><span>R{rec.round}</span><small>{rec.steps.reduce((s,x)=>s+x.penalty,0)}{t.pointsUnit}</small><ChevronDown size={15}/></summary><RecordLines view={v} record={rec} compact/></details>)}</section>}
      <button className="secondary full" onClick={guide}><BookOpen size={16}/>{t.openRules}</button></aside>
    </div></main>;
}

function RecordLines({view,record,compact=false}:{view:View;record:RoundRecord;compact?:boolean}) {
  return <ol className={"record-list"+(compact?" compact":"")}>{record.steps.map((s,i)=><li key={s.id}><span className="order">{i+1}</span><div><b>{nick(view,s.id)}{s.auto&&<small>자동</small>}</b><span>{LANES[s.lane].letter} · {LANES[s.lane].name} {tactics[s.tactic]} <i>·</i> {s.before} + {s.card} → {s.after}</span></div><strong className={s.penalty?"bad":""}>{s.penalty?"+"+s.penalty+"점":"안전"}</strong></li>)}</ol>;
}
