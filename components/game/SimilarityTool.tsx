"use client";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { WordComparison } from "@/lib/puzzles/word-similarity";

export function SimilarityTool(){
  const [first,setFirst]=useState("");
  const [second,setSecond]=useState("");
  const [compared,setCompared]=useState<{first:string;second:string;result:WordComparison}|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  async function compare(a:string,b:string){
    setBusy(true);setError("");setCompared(null);
    try {
      const response=await fetch("/api/similarity",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({first:a,second:b}),signal:AbortSignal.timeout(10000)});
      const {result,error:message}=await response.json() as {result?:WordComparison;error?:string};
      if(!response.ok||!result){setError(message??"입력을 확인해 주세요.");return;}
      setCompared({first:a.trim(),second:b.trim(),result});
    } catch {
      setError("측정기에 연결하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  function submit(event:FormEvent){event.preventDefault();if(!busy)void compare(first,second);}
  return <section className="panel similarity-tool">
    <form onSubmit={submit}>
      <label className="word-entry">첫 번째 단어<input value={first} onChange={event=>setFirst(event.currentTarget.value)} maxLength={64} required disabled={!ready||busy} placeholder="예: 사과"/></label>
      <label className="word-entry">두 번째 단어<input value={second} onChange={event=>setSecond(event.currentTarget.value)} maxLength={64} required disabled={!ready||busy} placeholder="예: 배"/></label>
      <button type="submit" className="primary" disabled={!ready||busy}>{busy?"측정 중…":"유사도 측정"}</button>
    </form>
    <div className="similarity-examples" aria-label="예시">
      {[["핸드폰","전자기기"],["전기차","배터리"],["관세","수입품"],["사과","자동차"]].map(([a,b])=><button className="secondary" type="button" key={a+b} disabled={!ready||busy}
        onClick={()=>{setFirst(a);setSecond(b);compare(a,b);}}>{a} / {b}</button>)}
    </div>
    {error&&<p className="alert" role="alert">{error}</p>}
    {compared&&<div className="similarity-result" role="status">
      <p>{compared.first} · {compared.second}</p><strong>{compared.result.score}%</strong><span>{compared.result.method}</span>
      <p>{compared.result.reason}</p>
    </div>}
    <p className="hint">게임과 같은 계산을 사용합니다. 한글 표기 150,000개의 fastText 벡터와 뜻 관계를 비교합니다. 사전에 없는 합성어는 구성 단어를 비교합니다. 뜻과 표기에서 충분한 단서를 찾지 못하면 자료 부족으로 표시합니다. <a href="/fasttext-ko-notice.txt">데이터 출처와 라이선스</a></p>
  </section>;
}
