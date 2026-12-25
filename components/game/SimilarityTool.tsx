"use client";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { WordComparison } from "@/lib/puzzles/word-similarity";
import { UI } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

export function SimilarityTool(){
  const [lang]=useLang();
  const t=UI[lang];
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
      setError(t.simError);
    } finally {
      setBusy(false);
    }
  }
  function submit(event:FormEvent){event.preventDefault();if(!busy)void compare(first,second);}
  return <section className="panel similarity-tool">
    <form onSubmit={submit}>
      <label className="word-entry">{t.simFirst}<input value={first} onChange={event=>setFirst(event.currentTarget.value)} maxLength={64} required disabled={!ready||busy} placeholder="사과"/></label>
      <label className="word-entry">{t.simSecond}<input value={second} onChange={event=>setSecond(event.currentTarget.value)} maxLength={64} required disabled={!ready||busy} placeholder="배"/></label>
      <button type="submit" className="primary" disabled={!ready||busy}>{busy?t.simMeasuring:t.simMeasure}</button>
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
    <p className="hint"><a href="/fasttext-ko-notice.txt">{t.simNotice}</a></p>
  </section>;
}
