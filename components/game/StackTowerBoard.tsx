"use client";
import { useState } from "react";
import { TOWER_OPERATORS,towerTotals } from "@/lib/puzzles/extra";
import { stackMove,towerPegNames,traceStacks } from "@/lib/puzzles/stack-tower";
import type { StackTower } from "@/lib/puzzles/stack-tower";

type Props={problem:StackTower;values:number[];change?:(values:number[])=>void;disabled?:boolean};

export function StackTowerBoard({problem,values,change,disabled}:Props){
  const [held,setHeld]=useState<number|null>(null);
  const stacks=traceStacks(problem,values)??problem.stacks;
  const totals=towerTotals(problem,stacks[0]);
  function tap(peg:number){
    if(held===null){
      if(stacks[peg].length&&values.length<problem.budget)setHeld(peg);
      return;
    }
    if(held!==peg)change?.([...values,stackMove(held,peg,values.length)]);
    setHeld(null);
  }
  return <div className="extra-board">
    <div className="extra-target">
      <strong>A탑 {problem.height}층 · {problem.checkpointFloor}층 값 {problem.checkpoint} · 최종값 {problem.target}</strong>
      {change&&<p>탑을 눌러 맨 위 블록을 들고, 다른 탑을 눌러 옮기세요. A탑의 맨 아래 수부터 시작해 한 층씩 연산하고, 두 목표값을 모두 맞추세요.</p>}
    </div>
    <div className="tower-pegs" aria-label="네 개의 탑">{stacks.map((pile,peg)=>
      <button type="button" key={peg} className={"tower-peg"+(peg===0?" target":"")} aria-pressed={held===peg}
        aria-label={towerPegNames[peg]+"탑, "+pile.length+"층"+(pile.length?", 맨 위 "+problem.blocks[pile.at(-1)!].value:"")}
        disabled={disabled||!change||(held===null&&values.length>=problem.budget)} onClick={()=>tap(peg)}>
        <span className="peg-blocks">{pile.map((index,i)=>{
          const block=problem.blocks[index];
          return <span className="peg-block" key={index}><b>{(peg===0&&i===0?"":TOWER_OPERATORS[block.op])+block.value}</b>
            {peg===0&&<small>= {totals[i]}</small>}</span>;
        })}</span>
        <strong>{towerPegNames[peg]} <small>{peg===0?"목표 탑":""}</small></strong>
      </button>)}</div>
    {change?<div className="link-tools"><span role="status">이동 {values.length} / {problem.budget}회</span>
      <button type="button" className="secondary" disabled={disabled||!values.length}
        onClick={()=>{setHeld(null);change([...values].sort((a,b)=>a-b).slice(0,-1));}}>한 수 되돌리기</button></div>
      :<p className="puzzle-help">이동 예시 {values.map(n=>towerPegNames[Math.floor(n%16/4)]+"→"+towerPegNames[n%4]).join(" · ")}</p>}
  </div>;
}
