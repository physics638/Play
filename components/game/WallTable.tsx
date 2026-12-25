"use client";
import { useState } from "react";
import type { CSSProperties } from "react";
import { ArrowRight, BookOpen, Check, Clock3, DoorOpen, Hammer, Map as MapIcon, Repeat2, Trophy, Undo2 } from "lucide-react";
import { GAMES } from "@/lib/game-catalog";
import { buildEdges, cellName, edgeCells, openingShapes, rankedOwners, routesFor, territories } from "@/lib/wall-go";
import type { Shape, WallAction, WallBoard } from "@/lib/wall-go";
import type { GameView } from "@/lib/puzzles/model";
import { Alert, PanelTitle } from "./Lobby";
import { formatPlayers, formatRank, gameCopy, UI } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

type Props = {
  view: GameView; practice: boolean; busy: boolean; error: string; seconds: number;
  run: (op: "play" | "ready", move?: WallAction) => void; exit: () => void; guide: () => void;
};
const colors = ["파랑", "주홍", "초록", "보라"];
const shapeName = (shape: Shape) => shape === "square" ? "네모" : "동그라미";
function edgeName(side: number, edge: number) {
  return edgeCells(side, edge).map(cell => cellName(side, cell)).join("–");
}
function Piece({owner, shape, ghost = false}: {owner:number; shape:Shape; ghost?:boolean}) {
  return <span aria-hidden="true" className={["wg-piece", "wg-seat-"+owner, "wg-"+shape, ghost ? "wg-ghost" : ""].join(" ")}>{owner+1}</span>;
}
function lastTurn(board: WallBoard, names: string[]) {
  if (!board.last) return "";
  const {owner, move, automatic} = board.last;
  const where = (cell:number) => cellName(board.side, cell);
  const detail = move.kind === "place" ? shapeName(move.shape)+" 말 "+where(move.cell)+" 배치"
    : where(move.from)+" → "+where(move.to)+(move.broken !== null ? " · "+edgeName(board.side, move.broken)+" 벽 부숨" : "")+" · "+edgeName(board.side, move.edge)+" 벽 설치";
  return names[owner]+(automatic ? " (시간 초과)" : "")+" · "+detail;
}
function WallEdge({side, edge, state, label, click}: {
  side:number; edge:number; state:string; label:string; click?:()=>void;
}) {
  const [cell] = edgeCells(side, edge), across = edge % 2 === 0;
  const x = (cell % side + (across ? 1 : .5)) * 100 / side;
  const y = (Math.floor(cell / side) + (across ? .5 : 1)) * 100 / side;
  const className = "wg-edge "+(across ? "wg-v " : "wg-h ")+state;
  const style = {left:x+"%", top:y+"%"};
  return click
    ? <button type="button" className={className} style={style} aria-label={label} title={label} onClick={click}><span/></button>
    : <i className={className} style={style} aria-hidden="true"><span/></i>;
}
export function WallTable({view, practice, busy, error, seconds, run, exit, guide}: Props) {
  const [lang] = useLang();
  const t = UI[lang];
  const board = view.wall!, side = board.side, opening = board.phase === "opening", finished = board.phase === "finished";
  const active = view.seats[board.actor], myTurn = !finished && active.id === view.me.id && !busy;
  const shapes = openingShapes(board);
  const [shape, setShape] = useState<Shape>(shapes[0] ?? "round");
  const [from, setFrom] = useState<number | null>(null), [to, setTo] = useState<number | null>(null);
  const [hammer, setHammer] = useState(false), [breakChoice, setBreakChoice] = useState<number | null>(null);
  const [edge, setEdge] = useState<number | null>(null);
  const owned = board.pawns.filter(p => p.owner === board.actor);
  const allRoutes = new Map(owned.map(p => [p.cell, routesFor(board, p.cell)]));
  const routes = from === null ? [] : (allRoutes.get(from) ?? []).filter(r => hammer === (r.broken !== null));
  const arriving = routes.filter(r => r.to === to);
  const route = arriving.length === 1 ? arriving[0] : arriving.find(r => r.broken === breakChoice);
  const edges = myTurn && route ? buildEdges(board, route.to, route.broken) : [];
  const selectedPawn = board.pawns.find(p => p.cell === from);
  const {ownerAt, scores, largest} = territories(board);
  const ranking = finished ? rankedOwners(board) : [];
  const winners = ranking.filter(r => r.score === ranking[0]?.score && r.largest === ranking[0]?.largest);
  const cells = Array.from({length:side*side}, (_, i) => i);
  const axis = Array.from({length:side}, (_, i) => i);
  const canUseHammer = board.breakers[board.actor] > 0 && [...allRoutes.values()].some(list => list.some(r => r.broken !== null));
  const name = (cell:number) => cellName(side, cell);
  function resetDestination() { setTo(null); setBreakChoice(null); setEdge(null); }
  function chooseCell(cell:number) {
    if (!myTurn) return;
    if (opening) { setTo(cell); return; }
    if (routes.some(r => r.to === cell)) { setTo(cell); setBreakChoice(null); setEdge(null); }
    else { setFrom(cell); resetDestination(); }
  }
  let action: WallAction | undefined;
  if (myTurn && opening && to !== null) action = {kind:"place", cell:to, shape};
  if (myTurn && !opening && from !== null && route && edge !== null && edges.includes(edge)) {
    action = {kind:"build", from, to:route.to, broken:route.broken, edge};
  }
  const prompt = finished ? "최종 영역" : !myTurn ? active.name+" 님이 두고 있어요"
    : opening ? to !== null ? name(to)+"에 "+shapeName(shape)+" 말을 놓을까요?" : "말을 놓을 빈칸을 고르세요"
    : from === null ? "움직일 내 말을 고르세요" : to === null ? "점으로 표시된 도착 칸을 고르세요"
    : !route ? "주황색으로 표시된 벽 중 부술 벽을 고르세요"
    : edge === null ? "도착한 칸 옆의 점선을 눌러 벽을 세우세요" : edgeName(side, edge)+"에 벽을 세울까요?";
  const ordered = finished ? ranking.map(r => r.owner) : view.seats.map((_, i) => i);
  const me = view.seats.find(s => s.id === view.me.id)!;
  const firstMove = 2 * board.size;
  const last = lastTurn(board, view.seats.map(s => s.name));
  return <main className={"wrap game-main wg-main theme-"+board.game}>
    <div className="room-line"><span><i className="tiny-dot"/>{practice ? t.sharedTable : t.onlineTable}<span className="room-divider">/</span><b>{practice ? formatPlayers(board.size+"인",lang) : view.code}</b></span><button className="text-btn" onClick={exit}><DoorOpen size={15}/>{t.lobbyBtn}</button></div>
    <div className="game-heading wg-heading"><div><div className="eyeline"><i className="tiny-dot"/>{side}×{side} · {formatPlayers(board.size+"인",lang)}</div><h1>{gameCopy(board.game,lang).name}</h1></div>
      <span className="wg-turn-number">{opening ? `${board.placed+1} / ${firstMove}` : finished ? t.gameOver : `#${board.turn-firstMove}`}</span></div>
    {finished && <section className="winner-panel"><div className="winner-medal"><Trophy size={30}/></div><div><div className="eyeline">{winners.length > 1 ? t.coWinner : t.winner}</div><h2>{winners.map(r=>view.seats[r.owner].name).join(" · ")}</h2><p>{winners[0].score}{t.cellsUnit}</p></div></section>}
    <div className="wg-layout"><section className="panel wg-board-panel">
      <div className="wg-board-heading"><div>{!finished && <span className={"wg-turn-dot wg-seat-"+board.actor}/>}<strong>{finished ? t.finalResult : active.name}</strong></div>
        {!practice && !finished && <span className={"time-tag"+(seconds<=15?" urgent":"")}><Clock3 size={14}/>{seconds}{t.secUnit}</span>}</div>
      <p className="wg-prompt" role="status">{prompt}</p>
      {opening && !finished && <div className="wg-shapes">{shapes.map(s=><button type="button" key={s} disabled={!myTurn} aria-pressed={shape===s} onClick={()=>setShape(s)}><Piece owner={board.actor} shape={s}/>{shapeName(s)} 말</button>)}</div>}
      <div className="wg-board-frame" style={{"--side":side} as CSSProperties}>
        <div className="wg-axis-x" aria-hidden="true">{axis.map(i=><span key={i}>{String.fromCharCode(65+i)}</span>)}</div>
        <div className="wg-axis-y" aria-hidden="true">{axis.map(i=><span key={i}>{side-i}</span>)}</div>
        <div className="wg-board" role="group" aria-label={side+"×"+side+" 벽바둑판"}>
          {cells.map(cell=>{
            const pawn=board.pawns.find(p=>p.cell===cell), routeHere=routes.some(r=>r.to===cell);
            const canPick=pawn?.owner===board.actor && (allRoutes.get(cell)??[]).some(r=>hammer===(r.broken!==null));
            const enabled=myTurn && (opening ? !pawn : canPick || routeHere);
            const owner=!opening ? ownerAt[cell] : null;
            const selected=cell===to, ghost=selected && !pawn && (opening || selectedPawn);
            const classes=["wg-cell",owner===null?"":"wg-land wg-seat-"+owner,from===cell?"wg-origin":"",selected?"wg-target":"",enabled?"wg-enabled":""].join(" ");
            const tileLabel=name(cell)+(pawn?" "+view.seats[pawn.owner].name+" "+shapeName(pawn.shape)+" 말":" 빈칸")+
              (routeHere?" 이동 가능":"")+(selected?" 선택됨":"");
            const move=board.last?.move;
            const landed=move?.kind==="build" && move.to===cell;
            const travel=landed?{
              "--start-x":((move.from%side - cell%side)*100/side)+"cqi",
              "--start-y":((Math.floor(move.from/side)-Math.floor(cell/side))*100/side)+"cqi"
            } as CSSProperties:undefined;
            return <button type="button" key={cell} style={travel} className={classes+(landed?" wg-arriving":"")} disabled={!enabled} aria-label={tileLabel} onClick={()=>chooseCell(cell)}>
              {pawn && <Piece owner={pawn.owner} shape={pawn.shape}/>}
              {ghost && <Piece owner={board.actor} shape={opening?shape:selectedPawn!.shape} ghost/>}
              {routeHere && !selected && <span className={"wg-spot"+(hammer?" breaking":"")} aria-hidden="true"/>}
            </button>;
          })}
          {board.walls.map(w=><WallEdge key={w} side={side} edge={w} label="" state={route?.broken===w?"wg-broken":board.last?.move.kind==="build"&&board.last.move.edge===w?"wg-solid wg-last-wall":"wg-solid"}/>)}
          {myTurn && !route && arriving.length>1 && arriving.map(r=>r.broken!==null &&
            <WallEdge key={"break"+r.broken} side={side} edge={r.broken} label={edgeName(side,r.broken)+" 벽 부수기"} state="wg-break-option" click={()=>{setBreakChoice(r.broken);setEdge(null);}}/>)}
          {edges.map(w=><WallEdge key={"build"+w} side={side} edge={w} label={edgeName(side,w)+"에 벽 세우기"} state={edge===w?"wg-chosen":"wg-build-option"} click={()=>setEdge(w)}/>)}
        </div>
      </div>
      {!finished && <div className="wg-controls">{myTurn ? <>
        {!opening && board.size>2 && <button type="button" className="secondary wg-hammer" disabled={!hammer&&!canUseHammer} aria-pressed={hammer} onClick={()=>{setHammer(!hammer);setFrom(null);resetDestination();}}><Hammer size={15}/>{t.breakWall} {board.breakers[board.actor]}</button>}
        {(from!==null || to!==null) && <button type="button" className="text-btn" onClick={()=>{setFrom(null);resetDestination();}}><Undo2 size={14}/>{t.reselect}</button>}
        <button type="button" className="primary" disabled={!action} onClick={()=>{if(action)run("play",action);}}><Check size={16}/>{opening?t.placePiece:t.confirmMove}</button>
      </> : <span className="wg-wait">{t.waitingPlayers}</span>}</div>}
      {last && <p className="wg-last">{last}</p>}
      <Alert>{error}</Alert>
    </section>
    <aside className="wg-sidebar"><section className="panel"><PanelTitle icon={<MapIcon/>} end={<span className="panel-meta">{finished?t.finalResult:t.territoryScore}</span>}>{t.territoryScore}</PanelTitle>
      <ol className="wg-players">{ordered.map(i=>{
        const seat=view.seats[i], rank=ranking.findIndex(r=>r.score===scores[i]&&r.largest===largest[i])+1;
        return <li key={seat.id} className={!finished&&i===board.actor?"wg-playing":""}><Piece owner={i} shape="round"/><div><strong>{seat.name}{!practice&&seat.id===me.id&&<small>{t.me}</small>}</strong><span>
          {finished?formatRank(rank,lang):colors[i]+(board.size>2?" · "+t.breakWall+" "+board.breakers[i]:"")}</span></div><b>{opening?"—":scores[i]}<small>{t.cellsUnit}</small></b></li>;
      })}</ol>
    </section><button type="button" className="secondary full" onClick={guide}><BookOpen size={16}/>{t.openRules}</button>
    {finished && <button type="button" className="primary full" disabled={busy||(!practice&&me.ready)} onClick={()=>run("ready")}><Repeat2 size={16}/>{practice?t.playAgainShort:me.ready?t.waitingRematch:t.rematch}{!practice&&me.ready&&" "+view.seats.filter(s=>s.ready).length+"/"+view.size}<ArrowRight size={15}/></button>}
    </aside></div>
  </main>;
}
