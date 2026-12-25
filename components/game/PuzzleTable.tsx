"use client";
import { useCallback, useEffect, useState } from "react";
import { signalAttempts } from "@/lib/puzzles/equation-lights";
import { ExtraBoard } from "./ExtraBoard";
import { isExtraProblem, validExtraMove } from "@/lib/puzzles/extra";
import { SymmetryBoard, SymmetrySolution } from "./SymmetryBoard";
import { Shapes } from "lucide-react";
import { CodeCards } from "./CodeCards";
import { FenceBoard } from "./FenceBoard";
import type { FenceDraft as Draft, FenceTool } from "@/lib/fence-drawing";
import { ArrowRight, BookOpen, Check, Clock3, DoorOpen, Eraser, Fence, KeyRound, ListChecks, Pencil, Repeat2, RotateCcw, Trophy, X } from "lucide-react";
import { GAMES, PUZZLE_ROUNDS } from "@/lib/game-catalog";
import { CODE_COLORS, clueText, statusLabel } from "@/lib/puzzles/model";
import type { Clue, GameView, PuzzleMove, PuzzleRecord } from "@/lib/puzzles/model";
import { Alert, Dialog, PanelTitle } from "./Lobby";

type Props = {view:GameView; busy:boolean; error:string; seconds:number; clockOffset:number; exit:()=>void; guide:()=>void; run:(op:"play"|"ready",move?:PuzzleMove)=>void};
function CodeClue({clue}:{clue:Clue}) {
  return <span className="chip-text">{clueText(clue).split(/(파랑|주황|초록)/g).map((text,index)=>{
    const color=CODE_COLORS.findIndex(name=>name===text);
    return color<0?text:<span key={index} className={"code-swatch-pill code-color-"+color}><i aria-hidden="true"/>{text}</span>;
  })}</span>;
}
function Solution({record}:{record:PuzzleRecord}) {
  if(isExtraProblem(record.problem))return <ExtraBoard problem={record.problem} values={record.solution}/>;
  if(record.problem.kind==="symmetry")return <SymmetrySolution problem={record.problem} values={record.solution}/>;
  return record.problem.kind==="loop-fence"?<FenceBoard board={record.problem} draft={{values:record.solution,marks:[]}}/>:<div className="answer-cards" aria-label="정답 코드">{record.solution.map(x=><b key={x}>{x}</b>)}</div>;
}
function RoundHistory({record,view}:{record:PuzzleRecord;view:GameView}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>{record.round}라운드<small>내 점수 +{record.results.find(r=>r.id===view.me.id)?.points}</small></summary>
    {open&&<><ul className="history-results">{record.results.map(r=><li key={r.id}>{view.seats.find(s=>s.id===r.id)?.name}<span>{statusLabel[r.status]} · {r.points}점</span></li>)}</ul><Solution record={record}/></>}
  </details>;
}
export function PuzzleTable({view:v,busy,error,seconds,clockOffset,exit,guide,run}:Props) {
  const puz=v.puzzle!, p=puz.problem, me=puz.me,code=p.kind==="secret-code", choosing=v.phase==="choose", over=v.phase==="finished";
  const storageKey=["piece-puzzle",v.code,v.matchId,v.round,v.me.id].join(":");
  const [draft,setDraft]=useState<Draft>({values:me.values,marks:[]}),[undo,setUndo]=useState<Draft[]>([]),[tool,setTool]=useState<FenceTool>("line"),[skip,setSkip]=useState(false),[loaded,setLoaded]=useState(false);
  const [showMine,setShowMine]=useState(false);
  const [bestInfo,setBestInfo]=useState<{best:number;bestTime:number|null;isNew:boolean}|null>(null);
  const timerKey=["play-timer",v.code,v.matchId].join(":");
  const [elapsedSec,setElapsedSec]=useState(0);
  const formatTime=(sec:number)=>Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");
  useEffect(()=>{setShowMine(false);},[v.round,v.phase]);
  useEffect(()=>{
    if(!v.solo)return;
    try{const raw=sessionStorage.getItem(timerKey);const n=raw?Number(raw):0;setElapsedSec(Number.isFinite(n)&&n>=0?Math.floor(n):0);}catch{}
  },[v.solo,timerKey]);
  useEffect(()=>{
    if(!v.solo||!choosing||me.status!=="trying")return;
    const id=setInterval(()=>{
      setElapsedSec(prev=>{
        const next=prev+1;
        try{sessionStorage.setItem(timerKey,String(next));}catch{}
        return next;
      });
    },1000);
    return()=>clearInterval(id);
  },[v.solo,choosing,me.status,timerKey]);
  useEffect(()=>{
    try{const raw=sessionStorage.getItem(storageKey);if(raw){const val=JSON.parse(raw) as Draft;if(Array.isArray(val?.values)&&Array.isArray(val.marks))setDraft(val);}}catch{/* Storage is optional. */}
    setLoaded(true);
  },[storageKey]);
  useEffect(()=>{
    if(loaded)try{sessionStorage.setItem(storageKey,JSON.stringify(draft));}catch{/* In-memory drafts remain usable. */}
  },[loaded,draft,storageKey]);
  const commit=useCallback((next:Draft)=>{
    if(busy || me.status!=="trying")return;
    if(draft.values.join()===next.values.join()&&draft.marks.join()===next.marks.join())return;
    setUndo(last=>[...last.slice(-299),draft]);setDraft(next);
  },[busy,me.status,draft]);
  const tower="bundle" in p;
  const signal=p.kind==="equation-traffic";
  const maxAttempts=signal?signalAttempts:3;
  const needsEstimate=tower&&!v.solo&&me.estimate===undefined;
  const [estimate,setEstimate]=useState("6");
  const own=v.seats.find(s=>s.id===v.me.id)!, ranked=[...v.seats].sort((a,b)=>b.score-a.score);
  const record=puz.records[puz.records.length-1];
  const open=choosing&&me.status==="trying";
  const send=(pass=false)=>run("play",{attempt:me.attempts+1,values:draft.values,skip:pass});
  const myPaths=me.values.length>0?me.values:draft.values;
  const canCompare=!choosing&&!!record&&record.problem.kind==="color-link"&&myPaths.length>0;
  useEffect(()=>{
    if(!over||!v.solo){setBestInfo(null);return;}
    const key="play-best:"+v.game;
    const timeKey="play-best-time:"+v.game;
    const score=own.score;
    let totalTime=elapsedSec;
    try{const raw=sessionStorage.getItem(timerKey);if(raw){const n=Number(raw);if(Number.isFinite(n)&&n>=0)totalTime=Math.max(totalTime,Math.floor(n));}}catch{}
    try{
      const prevRaw=localStorage.getItem(key);
      const prev=prevRaw===null?-Infinity:Number(prevRaw);
      const prevTimeRaw=localStorage.getItem(timeKey);
      const prevTime=prevTimeRaw!==null&&Number.isFinite(Number(prevTimeRaw))?Number(prevTimeRaw):null;
      const best=Number.isFinite(prev)?Math.max(prev,score):score;
      let bestTime=prevTime;
      let isNew=false;
      if(!Number.isFinite(prev)||score>prev){
        bestTime=totalTime;
        isNew=score>0;
      }else if(score===prev&&(prevTime===null||totalTime<prevTime)){
        bestTime=totalTime;
        isNew=score>0;
      }
      localStorage.setItem(key,String(best));
      if(bestTime!==null)localStorage.setItem(timeKey,String(bestTime));
      setBestInfo({best,bestTime,isNew});
    }catch{setBestInfo({best:score,bestTime:totalTime,isNew:false});}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[over,v.solo,v.game,own.score,timerKey]);
  return <main className={"wrap game-main puzzle-table theme-"+v.game}>
    <div className="room-line"><span><i className="tiny-dot"/>{v.solo?"연습 테이블":"온라인 테이블"}<span className="room-divider">/</span><b>{v.solo?"혼자 풀이":v.code}</b></span><button className="text-btn" onClick={exit}><DoorOpen size={15}/>로비로</button></div>
    <div className="game-heading"><div><div className="eyeline"><i className="tiny-dot"/>{over?"최종 결과":"개인 퍼즐전"}</div><h1>{GAMES[v.game].name}</h1></div><div className="round-wrap"><span>ROUND</span><b>{String(v.round).padStart(2,"0")}<small> / {String(PUZZLE_ROUNDS).padStart(2,"0")}</small></b></div></div>
    <div className="round-track" aria-label={v.round+"라운드"}>{Array.from({length:PUZZLE_ROUNDS},(_,i)=><i key={i} className={i+1<v.round||over?"done":i+1===v.round?"current":""}/>)}</div>
    {over&&<section className="winner-panel"><div className="winner-medal"><Trophy size={30}/></div><div><div className="eyeline">{v.solo?"연습 결과":ranked.filter(s=>s.score===ranked[0].score).length>1?"공동 우승":"우승"}</div><h2>{ranked.filter(s=>s.score===ranked[0].score).map(s=>s.name).join(" · ")}</h2><p>누적 {ranked[0].score}점 / {tower&&!v.solo?12:maxAttempts*PUZZLE_ROUNDS}점{v.solo&&<> · 풀이 {formatTime(elapsedSec)}</>}{v.solo&&bestInfo&&<> · 최고 기록 {bestInfo.best}점{bestInfo.bestTime!==null&&<> (최단 {formatTime(bestInfo.bestTime)})</>}{bestInfo.isNew&&<strong className="best-badge">새 최고 기록!</strong>}</>}</p></div></section>}
    <div className="match-grid"><div className="main-stack"><section className="panel puzzle-panel">
      <PanelTitle icon={code?<KeyRound/>:p.kind==="symmetry"||isExtraProblem(p)?<Shapes/>:<Fence/>} end={choosing?<span className={"time-tag"+(!v.solo&&seconds<=10?" urgent":"")}><Clock3 size={14}/>{v.solo?"시간 제한 없음 · "+formatTime(elapsedSec):formatTime(seconds)}</span>:undefined}>{choosing?(code?"코드 해독":p.kind==="symmetry"?"대칭 모양 만들기":isExtraProblem(p)?"문제 풀기":"울타리 그리기"):v.round+(p.kind==="symmetry"||isExtraProblem(p)?"라운드 정답 예시":"라운드 정답")}</PanelTitle>
      {open&&<>{isExtraProblem(p)?<ExtraBoard problem={p} values={draft.values} attempts={me.attempts} clockOffset={clockOffset} disabled={busy} towerLimit={me.estimate} feedback={me.feedback} change={needsEstimate?undefined:values=>commit({values,marks:[]})}/>:p.kind==="symmetry"?<SymmetryBoard problem={p} values={draft.values} change={values=>commit({values,marks:[]})} disabled={busy}/>:p.kind==="secret-code"?<>
        <div className="tray-label"><h3>해독 단서</h3><small>{p.clues.length}개</small></div><ol className="clues">{p.clues.map((clue,i)=><li key={clue.key}><span>{String(i+1).padStart(2,"0")}</span><CodeClue clue={clue}/></li>)}</ol>
        <CodeCards slots={p.slots??4} cards={p.cards} selected={draft.values} busy={busy} change={values=>commit({values,marks:[]})}/></>:<>
          <p className="puzzle-help">점에서 시작해 손가락이나 마우스로 한 줄씩 이어 그리세요.</p>
          <div className="fence-tools" aria-label="그리기 도구">
            <button className={tool==="line"?"tool-on":""} aria-pressed={tool==="line"} onClick={()=>setTool("line")}><Pencil size={15}/>선 긋기</button>
            <button className={tool==="mark"?"tool-on":""} aria-pressed={tool==="mark"} onClick={()=>setTool("mark")}><X size={15}/>제외 표시</button>
            <button className={tool==="erase"?"tool-on":""} aria-pressed={tool==="erase"} onClick={()=>setTool("erase")}><Eraser size={15}/>지우개</button>
            <button className="undo-stroke" disabled={busy||!undo.length} onClick={()=>{setDraft(undo[undo.length-1]);setUndo(undo.slice(0,-1));}}><RotateCcw size={15}/>되돌리기</button>
          </div>
          <FenceBoard board={p} draft={draft} tool={tool} change={commit} disabled={busy}/>
        </>}
        {needsEstimate&&<form className="estimate-form" onSubmit={event=>{
          event.preventDefault();
          run("play",{attempt:1,values:[],estimate:Number(estimate)});
        }}><label>예상 이동 횟수<input type="number" min={1} max={20} value={estimate} required
          onChange={event=>setEstimate(event.currentTarget.value)}/></label>
          <button type="submit" className="primary" disabled={busy}>횟수 확정</button>
          <p>확정한 횟수 안에 탑을 완성하세요. 정답자 중 가장 적은 횟수를 제시한 사람은 1점을 더 받습니다.</p>
        </form>}
        {me.attempts>0&&<p className="retry-note" role="status">{signal?"직전 등식의 칸별 신호를 확인하세요.":"직전 답은 조건을 만족하지 않았어요."} {maxAttempts-me.attempts}번 더 제출할 수 있어요.</p>}
        <div className="submit-info"><span>이 문제의 제출 기회 <b>{maxAttempts-me.attempts}회</b></span><span>정답 시 <b>{maxAttempts-me.attempts}점</b></span></div>
        <button className="primary full" disabled={busy||needsEstimate||(isExtraProblem(p)?!validExtraMove(p,draft.values):p.kind==="symmetry"?draft.values.length!==p.pieces.length:p.kind==="secret-code"?draft.values.length!==(p.slots??4):draft.values.length<4)} onClick={()=>send()}><Check size={16}/>정답 제출</button>
        <button className="skip-button" disabled={busy} onClick={()=>setSkip(true)}>문제 넘기기</button>
      </>}
      {choosing&&!open&&<div className="locked" role="status"><div><Check size={23}/></div><strong>{statusLabel[me.status]} · {me.points}점</strong><p>다른 참가자가 풀이를 마치면 정답을 공개해요.</p><small>{v.seats.filter(s=>s.locked).length} / {v.seats.length}명 완료</small></div>}
      {!choosing&&record&&<><p className="result-caption">내 결과 <b>{statusLabel[me.status]} · +{me.points}점</b></p>
        {canCompare&&<div className="solution-toggle" role="group" aria-label="풀이 비교">
          <button type="button" aria-pressed={!showMine} onClick={()=>setShowMine(false)}>정답 예시</button>
          <button type="button" aria-pressed={showMine} onClick={()=>setShowMine(true)}>내 풀이</button>
        </div>}
        {canCompare&&showMine&&record.problem.kind==="color-link"?<ExtraBoard problem={record.problem} values={myPaths}/>:<Solution record={record}/>}
        <button className="primary full next-round" disabled={busy||own.ready} onClick={()=>run("ready")}>{over?<Repeat2 size={16}/>:<ArrowRight size={16}/>}
          {own.ready?"다른 플레이어 대기 중":over?(v.solo?"다시 연습하기":"같은 멤버로 재대결"):"다음 라운드"}</button>
        {!over&&!v.solo&&<p className="under-action">모두 확인하거나 {seconds}초 뒤에 다음 라운드가 시작됩니다.</p>}</>}
      <Alert>{error}</Alert></section></div>
      <aside className="side-stack"><section className="panel score-panel"><PanelTitle icon={<Trophy/>} end={<span className="panel-meta">누적 점수</span>}>점수판</PanelTitle>
        {ranked.map(s=><div className="score-row" key={s.id}><b className="rank">{1+ranked.findIndex(r=>r.score===s.score)}위</b><div><b>{s.name}{s.id===v.me.id&&<small className="me-label">나</small>}</b><small>{choosing?(s.locked?"풀이 완료":"풀이 중"):(statusLabel[record.results.find(r=>r.id===s.id)!.status])}</small></div><strong>{s.score}<span>점</span></strong></div>)}
        <p className="hint">{signal?"첫 제출 정답 6점 · 시도마다 1점씩 감소":"첫 정답 3점 · 재시도 2점 / 1점"}{tower&&!v.solo?" · 최소 예상 성공 +1점":""}</p></section>
        {puz.records.length>0&&<section className="panel history-panel"><PanelTitle icon={<ListChecks/>}>라운드 기록</PanelTitle>{puz.records.slice().reverse().map(rec=><RoundHistory key={rec.round} record={rec} view={v}/>)}</section>}
        <button className="secondary full" onClick={guide}><BookOpen size={16}/>규칙서 열기</button></aside>
    </div>
    {skip&&open&&<Dialog title="이 문제를 넘길까요?" close={()=>setSkip(false)}><p className="confirm-text">이번 라운드는 0점으로 기록됩니다.</p><div className="dialog-actions"><button className="secondary" onClick={()=>setSkip(false)}>계속 풀기</button><button className="primary" disabled={busy} onClick={()=>{setSkip(false);send(true);}}>0점으로 넘기기</button></div></Dialog>}
  </main>;
}
