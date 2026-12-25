"use client";
import { useEffect,useState } from "react";
import { flagSprite,recallEnds } from "@/lib/puzzles/flags";
import type { MemoryFlags } from "@/lib/puzzles/flags";

type Props={problem:MemoryFlags;clockOffset?:number;values:number[];disabled?:boolean;change?:(values:number[])=>void};

function CountryFlag({code,label}:{code:string;label?:string}) {
  return <span className="country-flag" role={label?"img":undefined} aria-label={label} aria-hidden={!label}
    style={{backgroundPosition:flagSprite(code)}}/>;
}

export function FlagRecall({problem,values,disabled,change,clockOffset=0}:Props) {
  const [localNow,setNow]=useState(()=>Date.now());
  const now=localNow+clockOffset;
  const ends=recallEnds(problem),interactive=!!change;
  useEffect(()=>{
    if(!interactive||Date.now()+clockOffset>=ends)return;
    const timer=setInterval(()=>{
      const time=Date.now();setNow(time);
      if(time+clockOffset>=ends)clearInterval(timer);
    },60);
    return ()=>clearInterval(timer);
  },[interactive,ends,clockOffset]);
  const index=Math.floor((now-problem.starts)/problem.speed);
  const showing=interactive&&problem.sequence.length>0&&index<problem.sequence.length;
  const card=index>=0?problem.sequence[index]:undefined;
  if(showing)return <section className="flag-reveal" aria-label="국기 기억하기">
    <link rel="preload" as="image" href="/lobby/country-flags.webp"/>
    <p>{card ? (index+1)+" / "+problem.sequence.length : "곧 "+problem.sequence.length+"개 국기가 차례로 나타납니다"}</p>
    {card?<CountryFlag code={card[0]} label={card[1]}/>:<strong>{Math.max(1,Math.ceil((problem.starts-now)/1000))}</strong>}
    <p>{problem.pickCount===undefined?"국기와 등장 순서를 기억하세요. 물어볼 순번은 국기를 모두 본 뒤 공개됩니다.":"어떤 국기가 나왔는지 기억하세요."}</p>
  </section>;
  if(change&&!problem.choices.length)return <p role="status">후보 국기를 불러오는 중…</p>;
  if(problem.pickCount!==undefined)return <div className="extra-board">
    {change&&<div className="extra-target"><strong>방금 본 국기 중 다섯 개를 고르세요.</strong><p>등장 순서와 상관없이 맞히면 됩니다.{problem.fullCatalog&&" 아주 비슷한 두 국기는 한 개로 셉니다."}</p></div>}
    <div className={"recall-options flat-options"+(change&&problem.fullCatalog?" all-flags":"")} role="group" aria-label={change?"후보 국기":"정답 국기"} tabIndex={change&&problem.fullCatalog?0:undefined}>
      {problem.choices.map((option,i)=>{
        const picked=values.includes(i);
        if(!change&&!picked)return null;
        return <button type="button" key={option[0]} aria-label={option[1]} aria-pressed={picked}
          disabled={!change||disabled||(!picked&&values.length>=problem.pickCount!)}
          onClick={()=>change?.(picked?values.filter(v=>v!==i):[...values,i])}>
          <CountryFlag code={option[0]}/>
        </button>;
      })}
    </div>
    {change&&<p className="puzzle-help" role="status">{values.length} / {problem.pickCount}개 선택 · 후보 {problem.choices.length}개</p>}
  </div>;
  const width=problem.choices.length;
  const selected=Array.from({length:problem.positions.length},(_,slot)=>values.find(v=>Math.floor(v/width)===slot));
  return <div className="extra-board">
    {change&&<div className="extra-target"><strong>지정된 순번의 국기를 차례대로 고르세요.</strong>
      <p>방금 본 국기 중 다른 순서에 나온 국기도 후보에 들어 있어요. 선택한 칸을 누르면 국기를 뺄 수 있습니다.</p></div>}
    <div className="recall-slots" aria-label="답을 채울 순번">
      {problem.positions.map((position,i)=>{
        const choice=selected[i]===undefined?null:problem.choices[selected[i]!%width];
        return <button type="button" key={position} disabled={disabled||!change||!choice}
          onClick={()=>change?.(values.filter(v=>Math.floor(v/width)!==i))}
          aria-label={(position+1)+"번째"+(choice?", "+choice[1]+" 지우기":" 빈칸")}>
          <small>{position+1}번째</small>{choice?<CountryFlag code={choice[0]}/>:<span aria-hidden="true">·</span>}
        </button>;
      })}
    </div>
    {change&&<div className="recall-options" role="group" aria-label="후보 국기">
      {problem.choices.map((option,i)=>{
        const filled=selected.findIndex(v=>v!==undefined&&v%width===i);
        const slot=selected.findIndex(v=>v===undefined);
        return <button type="button" key={option[0]} aria-label={option[1]} aria-pressed={filled>=0} disabled={disabled||(slot<0&&filled<0)}
          onClick={()=>change(filled>=0?values.filter(v=>v%width!==i):[...values,slot*width+i])}>
          <CountryFlag code={option[0]}/>
        </button>;
      })}
    </div>}
  </div>;
}
