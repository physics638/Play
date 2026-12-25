"use client";
import { linkLetters as letters,linkPalette as colors } from "@/lib/link-layouts";
import { useState } from "react";
import type { CSSProperties } from "react";
import { BookOpen, DoorOpen, Trophy } from "lucide-react";
import type { VersusMove } from "@/lib/versus";
import type { GameView } from "@/lib/puzzles/model";
import { GAMES } from "@/lib/game-catalog";
import { LinkBoard } from "./LinkBoard";
import { Alert, PanelTitle } from "./Lobby";
import { gameCopy, UI } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

type Props={
  view:GameView; busy:boolean; error:string; seconds:number; exit:()=>void; guide:()=>void;
  run:(op:"play"|"ready",move?:VersusMove)=>void;
};
export function VersusTable({view,busy,error,seconds,exit,guide,run}:Props){
  const [lang]=useLang();
  const t=UI[lang];
  const state=view.versus!,me=view.me.id,finished=view.phase==="finished";
  const [picked,setPicked]=useState<number[]>([]);
  const [guess,setGuess]=useState("");
  const [hintText,setHintText]=useState("");
  const [paths,setPaths]=useState<number[]>([]);
  const [placing,setPlacing]=useState<{color:number;cell:number}[]>([]);
  const [paint,setPaint]=useState<number|null>(null);
  const name=(id:string)=>view.seats.find(seat=>seat.id===id)?.name??"";
  const play=(move:VersusMove)=>run("play",move);
  const own=view.seats.find(seat=>seat.id===me);
  const scores=[...view.seats].sort((a,b)=>b.score-a.score);
  const leaders=scores.filter(seat=>seat.score===scores[0].score).map(seat=>seat.name);
  function toggle(id:number, max:number){
    setPicked(current=>current.includes(id)?current.filter(value=>value!==id):current.length<max?[...current,id]:current);
  }
  const activeWord=state.game==="hidden-word"&&state.setter===me;
  const activeLink=state.game==="color-link"&&state.actor===me;
  return <main className={"wrap game-main theme-"+view.game}>
    <div className="room-line"><span><i className="tiny-dot"/>{view.solo?t.practice:view.code}</span><button type="button" className="text-btn" onClick={exit}><DoorOpen size={15}/>{t.lobbyBtn}</button></div>
    <div className="game-heading"><div><p className="eyeline">{state.game==="hidden-word"?state.rotation+" / "+state.totalRotations:t.soloMode}</p><h1>{gameCopy(view.game,lang).name}</h1></div>
      <div className="round-wrap"><span>ROUND</span><b>{view.round}</b></div></div>
    <div className="match-grid versus-grid">
      <section className="panel">
        <PanelTitle icon={state.game==="hidden-word"?<BookOpen/>:<Trophy/>}
          end={seconds>0?<span className="time-tag">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</span>:null}>
          {finished?t.finalResult:state.game==="hidden-word"?(view.solo?"play":name(state.setter)):name(state.actor)}
        </PanelTitle>
        {finished&&<p className="versus-winner"><strong>{leaders.join(" · ")}</strong> {leaders.length>1?t.coWinner:t.victory}</p>}
        {state.game==="hidden-word"? <>
          {state.setterEarned>0&&<p role="status" className="puzzle-help">출제자 획득 점수 · +{state.setterEarned}점</p>}
          {state.stage==="pick"&&(activeWord?<div className="extra-board"><p>숨길 명사를 하나 고르세요.</p>
            <div className="word-options">{state.words.map((word,i)=><button type="button" key={word} disabled={busy} onClick={()=>play({kind:"word-pick",choice:i})}>{word}</button>)}</div></div>:<p>출제자가 비밀 명사를 고르고 있어요.</p>)}
          {state.stage==="clues"&&(state.wave!==null?<div className="extra-board">
            <div className="extra-target"><strong>{state.wave}차 힌트{activeWord&&state.secret?" · "+state.secret:""}</strong>
              <p>제출한 힌트와 유사도가 모두에게 바로 보입니다. 95% 이상인 힌트가 나오면 추리를 시작합니다. 시도 5회나 2분을 다 쓰면 95% 이상인 시스템 힌트가 나옵니다.</p></div>
            {state.hints.length+state.trialScores.length>0&&<ol className="association-list">{[...state.hints,...state.trialScores].map((hint,i)=><li key={i}><strong>{hint.text}</strong><span>{hint.proximity}%</span></li>)}</ol>}
            {activeWord?<><form className="extra-board" onSubmit={e=>{e.preventDefault();play({kind:"word-hint",text:hintText,wave:state.wave!});setHintText("");}}>
              <label className="word-entry">힌트 명사<input value={hintText} maxLength={64}
                autoComplete="off" onChange={e=>setHintText(e.currentTarget.value)} placeholder="한글 명사 또는 명사구 입력"/></label>
              <button type="submit" className="primary" disabled={busy||!hintText.trim()}>힌트 제출 · {state.trialScores.length} / 5</button>
            </form></>:<p>출제자가 힌트를 입력하고 있어요.</p>}
          </div>:activeWord?<div className="extra-board"><div className="extra-target"><strong>{state.secret}</strong><p>연관어 세 개를 고르세요.</p></div>
            <ol className="association-list">{state.choices.map((hint,i)=><li key={i}><button type="button" className="secondary hint-choice"
              aria-pressed={picked.includes(i)} disabled={busy} onClick={()=>toggle(i,3)}>{hint.text}<span>{hint.proximity}%</span></button></li>)}</ol>
            <button type="button" className="primary" disabled={busy||picked.length!==3}
              onClick={()=>{play({kind:"word-clues",choices:picked});setPicked([]);}}>연관어 공개</button></div>:<p>출제자가 연관어를 고르고 있어요.</p>)}
          {(state.stage==="guess"||state.stage==="result")&&<div className="extra-board">
            <ol className="association-list">{state.hints.map(hint=><li key={hint.text}><strong>{hint.text}</strong><span>{hint.proximity}%</span></li>)}</ol>
            {state.stage==="guess"&&(activeWord?<p>정답은 <strong>{state.secret}</strong>입니다. 참가자의 답안이 모두 제출되면 공개됩니다.</p>
              :state.submitted.includes(me)?<p role="status">답안을 제출했어요. 나머지 참가자를 기다립니다.</p>
              :<form className="extra-board" onSubmit={e=>{e.preventDefault();play({kind:"word-guess",text:guess,wave:state.wave??undefined});setGuess("");}}>
                <label className="word-entry">추리한 단어<input value={guess} maxLength={64} onChange={e=>setGuess(e.currentTarget.value)} autoComplete="off" placeholder="한글 명사 입력"/></label>
                <button className="primary" disabled={busy||!guess.trim()}>답안 제출</button>
              </form>)}
            {state.stage==="result"&&<><div className="word-reveal"><span>숨은 단어</span><strong>{state.secret}</strong></div>
              <ul className="versus-answers">{state.results.map(result=><li key={result.id}><strong>{name(result.id)}</strong><span>{result.text||"시간 종료"}</span><b>+{result.points}점</b></li>)}</ul>
            </>}
          </div>}
          {state.history.length>0&&state.stage!=="result"&&<details className="versus-history"><summary>이전 차수 답안</summary>
            {state.history.map(entry=><p key={entry.wave}>{entry.wave}차 · {Object.entries(entry.answers).map(([id,text])=>name(id)+" "+text).join(" · ")||"제출된 답안 없음"}</p>)}</details>}
        </>: <>
          {state.stage==="prove"&&activeLink?<><LinkBoard key={state.turn} values={paths} problem={state.problem} change={setPaths} disabled={busy}/>
            <div className="versus-buttons"><button type="button" className="primary" disabled={busy||!paths.length}
              onClick={()=>play({kind:"link-prove",turn:state.turn,values:paths})}>{t.submitProof}</button>
              <button type="button" className="secondary" disabled={busy} onClick={()=>play({kind:"link-yield",turn:state.turn})}>{t.yieldProof}</button></div></>
            :state.stage==="result"&&state.witness.length?<LinkBoard values={state.witness} problem={state.problem}/>
              :<div className="versus-placement">
                <p className="shape-label">{state.layoutName}</p>
                {activeLink&&state.stage==="place"&&state.required>0&&state.layoutName!=="기본 판"&&<div className="link-colors" role="group" aria-label="놓을 말의 색">
                  {colors.map((pigment,i)=>{
                    const remaining=2-state.tokens.filter(token=>token.color===i).length;
                    const used=placing.some(token=>token.color===i);
                    return <button type="button" key={i} disabled={busy||remaining===0} aria-pressed={paint===i||used}
                      onClick={()=>setPaint(i)} aria-label={letters[i]+"색 말 "+remaining+"개 남음"}>
                      <span style={{background:pigment}}>{letters[i]}</span><small>{remaining}</small></button>;
                  })}
                </div>}
                <div className={"link-board extended"+(state.problem.blocked?.length?" shaped":"")} style={{"--side":state.problem.side} as CSSProperties} role="group" aria-label="말 배치판">
                  {Array.from({length:state.problem.side**2},(_,cell)=>{
                    if(state.problem.blocked?.includes(cell))return <span key={cell} aria-hidden="true" className="link-void"/>;
                    const token=state.tokens.find(token=>token.cell===cell);
                    const staged=placing.find(token=>token.cell===cell);
                    const legacy=state.layoutName==="기본 판";
                    const chosen=!!staged||(legacy&&picked.includes(cell));
                    const canPlace=activeLink&&state.stage==="place"&&state.required>0;
                    const shade=token?.color??staged?.color??(chosen?state.turn:undefined);
                    return <button type="button" key={cell} className={"link-cell"+(shade!==undefined?" endpoint":"")} aria-pressed={chosen}
                      aria-label={(Math.floor(cell/state.problem.side)+1)+"행 "+(cell%state.problem.side+1)+"열"+(token?" "+letters[token.color]:" 빈칸")}
                      disabled={!canPlace||busy||!!token} onClick={()=>{
                        if(legacy){toggle(cell,2);return;}
                        if(staged){setPlacing(items=>items.filter(item=>item.cell!==cell));setPaint(staged.color);return;}
                        if(paint===null)return;
                        if(placing.length>=state.required&&!placing.some(item=>item.color===paint))return;
                        setPlacing(items=>[...items.filter(item=>item.color!==paint),{cell,color:paint}]);setPaint(null);
                      }}>
                      {shade!==undefined&&<span style={{background:colors[shade]}}>{letters[shade]}</span>}</button>;
                  })}
                </div>
                {state.stage==="place"&&<p>{activeLink?(state.required===0?"배치할 말이 없습니다. 마지막 배치를 판정하세요.":state.turn===0&&state.required===1?"선공의 첫 수는 말 한 개를 놓습니다.":state.required===1?"남은 색 말 한 개를 놓으세요.":"서로 다른 색을 골라 말 두 개를 빈칸에 놓으세요."):"상대가 말 배치를 결정하고 있어요."}</p>}
                {state.stage==="prove"&&<p>상대가 모든 쌍을 이을 수 있는지 증명하고 있어요.</p>}
                {activeLink&&state.stage==="place"&&<div className="versus-buttons">
                  {state.required>0?<button type="button" className="primary" disabled={busy||(state.layoutName==="기본 판"?picked.length:placing.length)!==state.required}
                    onClick={()=>{
                      play({kind:"link-place",turn:state.turn,...(state.layoutName==="기본 판"?{cells:picked}:{tokens:placing})});
                      setPicked([]);setPlacing([]);setPaint(null);
                    }}>말 {state.required===1?"한 개":"두 개"} 놓기</button>
                  :<button type="button" className="primary" disabled={busy} onClick={()=>play({kind:"link-accept",turn:state.turn})}>{t.acceptFinal}</button>}
                  <button type="button" className="secondary" disabled={busy||state.turn===0}
                    onClick={()=>{setPicked([]);setPlacing([]);setPaint(null);play({kind:"link-challenge",turn:state.turn});}}>{t.callImpossible}</button></div>}
              </div>}
          {state.stage==="result"&&<p className="versus-round-result">{name(state.winner??"")} +1{t.pointsUnit} · {state.result}</p>}
        </>}
        {state.stage==="result"&&<button type="button" className="primary versus-next" disabled={busy||own?.ready} onClick={()=>{setPicked([]);setGuess("");setPaths([]);setPlacing([]);setPaint(null);run("ready");}}>
          {own?.ready?t.waitingPlayers:finished?t.rematch:t.nextRound}</button>}
        <Alert>{error}</Alert>
      </section>
      <aside className="panel"><PanelTitle icon={<Trophy/>}>{t.scoreboard}</PanelTitle>
        {scores.map(seat=><div className="score-row" key={seat.id}><b>{seat.name}</b><strong>{seat.score}<span>{t.pointsUnit}</span></strong></div>)}
        <button className="secondary full versus-next" type="button" onClick={guide}><BookOpen size={14}/>{t.rulebook}</button>
        {state.game==="hidden-word"&&<a href="/similarity" className="similarity-link" target="_blank" rel="noreferrer">{t.simOpenLink}</a>}
      </aside>
    </div>
  </main>;
}
