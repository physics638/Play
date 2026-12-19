"use client";
import { packWord, unpackWord } from "@/lib/puzzles/semantic";
import { BundleBoard } from "./BundleBoard";
import { EquationBoard } from "./EquationBoard";
import type { EquationFeedback } from "@/lib/puzzles/equation-lights";
import { StackTowerBoard } from "./StackTowerBoard";
import { FlagRecall } from "./FlagRecall";
import { LinkBoard } from "./LinkBoard";
import type { CSSProperties } from "react";
import { FLAG_COLORS, FLAG_SHAPES, FLAG_SYMBOLS, TOWER_OPERATORS, towerFloors, towerTotals, towerValues } from "@/lib/puzzles/extra";
import type { ExtraProblem, TowerProblem } from "@/lib/puzzles/extra";

type Props = {problem:ExtraProblem; values:number[]; change?:(values:number[])=>void; disabled?:boolean;attempts?:number;clockOffset?:number;towerLimit?:number;feedback?:EquationFeedback[]};
const flagColors=["#2e589a","#b84822","#237457","#6943a0"];
function Tower({problem,values,change,disabled}:Props & {problem:TowerProblem}) {
  const floors=towerFloors(problem,values);
  const totals=towerTotals(problem,floors);
  const next=floors.indexOf(-1);
  return <div className="extra-board">
    <div className="extra-target">
      <strong>{problem.checkpointFloor}층 → {problem.checkpoint}　 /　{problem.height}층 → {problem.target}</strong>
      {change&&<p>맨 아래는 숫자로 시작합니다. 그 위부터는 바로 아래 층의 결과에 연산을 하나씩 적용하세요. 블록을 누르면 1층부터 쌓이고, 쌓인 층을 누르면 그 층부터 위쪽을 들어냅니다.</p>}
    </div>
    <div className="tower-stacks" aria-label="수식이 쌓이는 탑">{floors.map((block,i)=>{
      const tile=problem.blocks[block];
      const goal=i===problem.height-1?problem.target:i===problem.checkpointFloor-1?problem.checkpoint:undefined;
      return <button type="button" key={i} disabled={!change||disabled||!tile} className={tile?"filled":""}
        onClick={()=>change?.(towerValues(problem,floors.map((b,j)=>j>=i?-1:b)))}>
        <span>{i+1}층</span><strong>{tile?(i===0?"":TOWER_OPERATORS[tile.op])+tile.value:"·"}</strong>
        <span>{totals[i]!==undefined?"= "+totals[i]:goal===undefined?"":"목표 "+goal}</span>
      </button>;
    }).reverse()}</div>
    {change&&<div className="tower-blocks" aria-label="후보 블록">{problem.blocks.map((tile,i)=>
      <button key={i} type="button" disabled={disabled||next<0||floors.includes(i)} onClick={()=>{
        const updated=[...floors]; updated[next]=i; change(towerValues(problem,updated));
      }}><small>{TOWER_OPERATORS[tile.op]}</small><b>{tile.value}</b></button>)}</div>}
  </div>;
}
export function ExtraBoard({problem,values,change,disabled,attempts=0,clockOffset,towerLimit,feedback}:Props) {
  if(problem.kind==="equation-traffic")return <EquationBoard problem={problem} values={values} change={change} disabled={disabled} feedback={feedback}/>;
  if(problem.kind==="color-link")return <LinkBoard problem={problem} values={values} change={change} disabled={disabled}/>;
  if(problem.kind==="equation-tower"&&"bundle" in problem)return <BundleBoard problem={problem} values={values} change={change} disabled={disabled} limit={towerLimit}/>;
  if(problem.kind==="equation-tower"&&"stacks" in problem)return <StackTowerBoard problem={problem} values={values} change={change} disabled={disabled}/>;
  if(problem.kind==="equation-tower")return <Tower problem={problem} values={values} change={change} disabled={disabled}/>;
  if(problem.kind==="hidden-word" && "associations" in problem)return <div className="extra-board">
    {change?<><div className="extra-target"><strong>연관어가 가리키는 명사를 직접 입력하세요.</strong><p>연관도는 이 문제에서의 관련성을 나타냅니다. 오답을 내면 더 강한 단서가 열려요.</p></div>
      <ol className="association-list" aria-label="연관어">{problem.associations.slice(0,4+attempts).map((hint,i)=>
        <li key={hint}><strong>{hint}</strong><span>{i<2?"약한 연관":i<4?"보통 연관":"강한 연관"}</span></li>)}</ol>
      <label className="word-entry">추리한 명사<input type="text" inputMode="text" autoComplete="off" maxLength={22}
        defaultValue={unpackWord(values)} disabled={disabled} onChange={event=>change(packWord(event.currentTarget.value))} placeholder="한글 명사 입력"/></label></>
      :<div className="word-reveal"><span>숨은 단어</span><strong>{unpackWord(values)}</strong><p>{problem.associations.join(" · ")}</p></div>}
  </div>;
  if(problem.kind==="hidden-word")return <div className="extra-board">
    {change&&<ol className="word-clues">{problem.clues.map(clue=><li key={clue}>{clue}</li>)}</ol>}
    <div className="word-options" role="group" aria-label={change?"단어 후보":"정답 단어"}>
      {problem.words.map((word,i)=>change||values.includes(i)?<button key={word} type="button" aria-pressed={values.includes(i)}
        disabled={disabled||!change} onClick={()=>change?.(values[0]===i?[]:[i])}>{word}</button>:null)}
    </div>
  </div>;
  if("sequence" in problem)return <FlagRecall problem={problem} values={values} change={change} disabled={disabled} clockOffset={clockOffset}/>;
  const columns=problem.rows[0].length;
  return <div className="extra-board flags-board">
    {change&&<div className="extra-target">
      <strong>{FLAG_COLORS[problem.start]} 바탕 → {FLAG_COLORS[problem.end]} 배지</strong>
      <p>윗줄부터 한 장씩 고르세요. 앞 깃발의 배지 색과 다음 깃발의 바탕색을 맞추세요.</p>
      <p>대각선 깃발 {problem.diagonal}장 · 서로 다른 배지 모양 {problem.shapes}종</p>
    </div>}
    {problem.rows.map((row,line)=><div className="flag-row" role="group" aria-label={(line+1)+"번째 줄"} key={line}
      style={{"--flag-columns":columns} as CSSProperties}>{row.map((flag,column)=>{
      const id=line*columns+column, selected=values.includes(id);
      return <button type="button" aria-pressed={selected} key={column} disabled={disabled||!change}
        aria-label={FLAG_COLORS[flag.ground]+" 바탕, "+FLAG_COLORS[flag.badge]+" "+FLAG_SHAPES[flag.shape]+" 배지, "+(flag.diagonal?"대각선":"가로")}
        className={"flag-tile"+(flag.diagonal?" diagonal":"")}
        style={{"--ground":flagColors[flag.ground],"--badge":flagColors[flag.badge]} as CSSProperties}
        onClick={()=>change?.(selected?values.filter(v=>v!==id):[...values.filter(v=>Math.floor(v/columns)!==line),id])}>
        <span aria-hidden="true">{FLAG_SYMBOLS[flag.shape]}</span></button>;
    })}</div>)}
  </div>;
}
