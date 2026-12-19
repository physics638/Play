"use client";
import { Check, Circle, CircleOff } from "lucide-react";
import { decodeEquation,encodeEquation,equationKeys,signalAttempts,tidyEquation,validEquation } from "@/lib/puzzles/equation-lights";
import type { EquationFeedback,EquationProblem,Lamp } from "@/lib/puzzles/equation-lights";

type Props={problem:EquationProblem;values:number[];feedback?:EquationFeedback[];mode?:"set"|"probe";change?:(values:number[])=>void;disabled?:boolean};
const labels:Record<Lamp,string>={exact:"자리까지 일치",elsewhere:"기호만 일치",absent:"남은 기호에 없음"};

export function EquationBoard({problem,values,feedback=[],mode,change,disabled}:Props){
  const text=decodeEquation(values);
  function write(value:string){
    const next=[...tidyEquation(value)].filter(ch=>equationKeys.includes(ch)).slice(0,problem.length).join("");
    change?.(encodeEquation(next));
  }
  if(!change){
    return <div className="equation-result" aria-label="정답 수식">
      {[...decodeEquation(values)].map((character,i)=><b key={i} className="equation-mark exact">{character}</b>)}
    </div>;
  }
  return <div className="extra-board signal-board">
    <div className="extra-target"><strong>{mode==="set"?"정답 등식 만들기":"숨긴 "+problem.length+"칸 등식 찾기"}</strong>
      <p>{mode==="probe"?"아홉 칸을 자유롭게 채워 숫자와 기호의 위치를 알아내세요.":"등호를 포함하고 각 항의 값이 같은 등식을 제출하세요."}</p></div>
    {mode!=="set"&&<div className="signal-legend"><span><Check size={15}/>초록 · 자리까지</span><span><Circle size={13}/>노랑 · 다른 자리</span><span><CircleOff size={14}/>빨강 · 없음</span></div>}
    {feedback.length>0&&<ol className="equation-history" aria-label="제출한 수식과 신호">
      {feedback.map((row,i)=><li key={i}>{[...decodeEquation(row.values)].map((character,j)=>
        <b className={"equation-mark "+row.lamps[j]} key={j} aria-label={character+" "+labels[row.lamps[j]]}>{character}</b>)}</li>)}
    </ol>}
    <label className="word-entry">수식 입력<input value={text} onChange={event=>write(event.currentTarget.value)}
      autoComplete="off" disabled={disabled} placeholder={problem.length+"칸의 등식"} inputMode="text"/></label>
    <div className="equation-keys" role="group" aria-label="숫자와 기호 입력">
      {[...equationKeys].map(key=><button key={key} type="button" className="secondary" disabled={disabled||text.length===problem.length}
        onClick={()=>write(text+key)}>{key}</button>)}
      <button type="button" className="secondary" disabled={disabled||!text.length} onClick={()=>write(text.slice(0,-1))}>지우기</button>
    </div><p className="puzzle-help">{text.length}/{problem.length}칸{mode!=="set"&&" · 시도 "+feedback.length+"/"+signalAttempts+"회"}{mode!=="probe"&&values.length===problem.length&&!validEquation(problem,values)?" · 양변의 계산값을 확인하세요.":""}</p>
  </div>;
}
