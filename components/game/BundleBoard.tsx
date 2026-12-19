"use client";
import { useState } from "react";
import { bundleValue,encodeLift,matchesTower,stackMoveLimit,stackOperators,traceBundle } from "@/lib/puzzles/bundle-tower";
import type { BundleTower } from "@/lib/puzzles/bundle-tower";

const labels=["A","B","C","D"];
type Props={problem:BundleTower;values:number[];change?:(values:number[])=>void;disabled?:boolean;limit?:number};

export function BundleBoard({problem,values,change,disabled,limit=stackMoveLimit}:Props){
  const [held,setHeld]=useState<{from:number;count:number}|null>(null);
  const [flip,setFlip]=useState(false);
  const stacks=traceBundle(problem,values)??problem.stacks;
  function put(to:number){
    if(!held||!change||disabled||values.length>=limit)return;
    const next=[...values,encodeLift(values.length,{...held,to,flip})];
    if(traceBundle(problem,next)){change(next);setHeld(null);setFlip(false);}
  }
  return <div className="extra-board">
    <div className="extra-target"><strong>목표 {problem.target} · {problem.height}층</strong>
      {change&&<p>블록을 누르면 그 층부터 맨 위까지 함께 듭니다. 도착할 탑을 고르세요. 위아래를 뒤집어 옮길 수도 있어요.</p>}
      <p>숫자로 시작하는 탑을 위에서 아래로 읽고, 곱셈과 나눗셈을 먼저 계산합니다.</p>
    </div>
    <div className="bundle-pegs" aria-label="블록 탑">{stacks.map((pile,peg)=>{
      const total=bundleValue(problem.blocks,pile);
      return <section key={peg} className="bundle-peg" aria-label={labels[peg]+"탑"}>
        <div className="bundle-pile">{pile.map((id,i)=>{
          const block=problem.blocks[id],count=pile.length-i;
          const selected=held?.from===peg&&held.count>=count;
          return <button type="button" key={id} className="peg-block" aria-pressed={selected}
            disabled={!change||disabled||values.length>=limit} aria-label={labels[peg]+"탑 "+count+"개 들기, "+stackOperators[block.op]+block.value}
            onClick={()=>{setHeld(held?.from===peg&&held.count===count?null:{from:peg,count});setFlip(false);}}>{stackOperators[block.op]}{block.value}</button>;
        })}</div>
        <button type="button" className="secondary bundle-destination"
          disabled={!change||disabled||!held||(held.from===peg&&(!flip||held.count===1))}
          onClick={()=>put(peg)}>{labels[peg]}탑</button>
        <small>{total===null?"—":"= "+Number(total.toFixed(4))}</small>
      </section>;
    })}</div>
    {change&&<div className="bundle-actions">
      <label><input type="checkbox" checked={flip} disabled={!held||disabled||held.count<2} onChange={e=>setFlip(e.currentTarget.checked)}/>묶음 뒤집기</label>
      <span role="status">{held?held.count+"개 선택 · ":""}이동 {values.length} / {limit}회{matchesTower(problem,stacks)?" · 목표 완성":""}</span>
      <button type="button" className="secondary" disabled={!values.length||disabled}
        onClick={()=>{change(values.slice(0,-1));setHeld(null);setFlip(false);}}>되돌리기</button>
    </div>}
  </div>;
}
