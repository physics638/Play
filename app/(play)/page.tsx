"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock3, LoaderCircle } from "lucide-react";
import { Dialog, Header } from "@/components/game/Lobby";
import { Lobby, Rulebook } from "@/components/game/GameLobby";
import type { Entry } from "@/components/game/GameLobby";
import { CODE_ROUNDS, DEFAULT_FENCE, fitSize, GAMES, isFenceMode, isGame } from "@/lib/game-catalog";
import { UPCOMING, isUpcoming } from "@/lib/lobby-catalog";
import type { LobbyGameId, UpcomingId } from "@/lib/lobby-catalog";
import type { FenceMode, GameId } from "@/lib/game-catalog";
import type { VersusMove } from "@/lib/versus";
import type { SpecialMove } from "@/lib/special";
import type { GameView, PuzzleMove } from "@/lib/puzzles/model";
import { Table } from "@/components/game/Table";
import { acknowledge, addSeat, isSize, makeRoom, newSeat, startMatch, submit, visible } from "@/lib/heavy13";
import { practiceMove } from "@/lib/practice-move";
import type { Move, PlayerCount } from "@/lib/heavy13";
import { isLinkShape } from "@/lib/link-layouts";
import { isWallGame } from "@/lib/wall-go";
import type { WallAction } from "@/lib/wall-go";
import { startWallTable, playWallTable, wallView } from "@/lib/wall-table";
import type { WallRoom } from "@/lib/wall-table";
import { authErrorMessage, fetchAuthMe } from "@/lib/auth-client";
import type { ClientAuthUser } from "@/lib/auth-client";
import { gameCopy, UI } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

type Session = { code: string; token: string };
type Packet = { room: GameView; revision: number; now: number };
type Intent = "start"|"play"|"ready";
const prefix = "pieceroom13:";
const memory = new Map<string,string>();
function saved(key:string, tab=false) {
  try {return (tab?sessionStorage:localStorage).getItem(prefix+key)??memory.get(key)??"";} catch {return memory.get(key)??"";}
}
function save(key:string, val:string, tab=false) {
  memory.set(key,val);
  try { const storage=tab?sessionStorage:localStorage; if(val)storage.setItem(prefix+key,val);else storage.removeItem(prefix+key); } catch { /* In-memory play still works. */ }
}
function recordRecent(id:GameId) {
  try {
    const raw=saved("recent");
    const parsed=raw?JSON.parse(raw):[];
    const list=(Array.isArray(parsed)?parsed:[]).filter((x):x is GameId=>isGame(x)&&x!==id);
    save("recent",JSON.stringify([id,...list].slice(0,4)));
  } catch { /* Optional convenience history. */ }
}
function secret() {return Array.from(crypto.getRandomValues(new Uint8Array(32)), n=>n.toString(16).padStart(2,"0")).join("");}
class ApiError extends Error {status:number; constructor(message:string,status:number){super(message);this.status=status;}}
function call(token:string, body:{op:"leave";code:string}, signal?:AbortSignal): Promise<Packet | {left:true}>;
function call(token:string, body:Record<string,unknown>, signal?:AbortSignal): Promise<Packet>;
async function call(token:string, body:Record<string,unknown>, signal?:AbortSignal):Promise<Packet | {left:true}> {
  const timeout=AbortSignal.timeout(14000);
  const combined=signal&&typeof AbortSignal.any==="function"?AbortSignal.any([signal,timeout]):signal??timeout;
  const res=await fetch("/api/table",{method:"POST",headers:{"Content-Type":"application/json","X-Player-Key":token},body:JSON.stringify(body),cache:"no-store",signal:combined});
  const payload=await res.json().catch(()=>null) as (Partial<Packet> & {error?:string;left?:boolean}) | null;
  if (!res.ok || !payload) throw new ApiError(payload?.error??"게임 서버에 연결할 수 없어요. 다시 시도해 주세요.",res.status);
  if (body.op==="leave" && payload.left) return {left:true};
  if (!payload.room || typeof payload.revision!=="number" || typeof payload.now!=="number") throw new ApiError("게임 정보를 다시 불러와 주세요.",503);
  return {room:payload.room,revision:payload.revision,now:payload.now};
}
function message(e:unknown) {return e instanceof ApiError||e instanceof Error&&!["TypeError","TimeoutError","AbortError"].includes(e.name)?e.message:"연결이 지연되고 있어요. 인터넷 연결을 확인해 주세요.";}
export default function Home() {
  const [lang]=useLang();
  const t=UI[lang];
  const [game,setGame]=useState<GameId>("heavy13"), [fenceMode,setFenceMode]=useState<FenceMode>(DEFAULT_FENCE), [linkShape,setLinkShape]=useState<number|"random">("random");
  const [upcoming,setUpcoming]=useState<UpcomingId|null>(null);
  const [size,setSize]=useState<PlayerCount>(4), [nickname,setNickname]=useState(""), [invited,setInvited]=useState(""), [resumeCode,setResumeCode]=useState("");
  const [authUser,setAuthUser]=useState<ClientAuthUser|null>(null);
  const [sharedMatch,setSharedMatch]=useState<{game:GameId;size:PlayerCount}|null>(null);
  const effectiveSize=fitSize(game,size);
  const [view,setView]=useState<GameView|null>(null), [session,setSession]=useState<Session|null>(null), [isPractice,setIsPractice]=useState(false);
  const [busy,setBusy]=useState(false), [error,setError]=useState(""), [connection,setConnection]=useState(""), [guide,setGuide]=useState(false), [leaving,setLeaving]=useState(false);
  const [toast,setToast]=useState(""), [copyText,setCopyText]=useState(""), [now,setNow]=useState(0);
  const offset=useRef(0), revision=useRef(-1), tokenRef=useRef(""), local=useRef<WallRoom|null>(null), locked=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const accept=useCallback((packet:Packet,token:string)=>{
    if(tokenRef.current!==token || !packet.room || packet.revision<revision.current)return;
    offset.current=packet.now-Date.now();setNow(packet.now);
    if(packet.revision!==revision.current){
      revision.current=packet.revision;setView(packet.room);setGame(packet.room.game);setUpcoming(null);
      if(typeof location!=="undefined"&&!packet.room.solo){
        const q=new URLSearchParams(location.search);
        if(q.get("room")===packet.room.code&&q.get("game")!==packet.room.game){
          q.set("game",packet.room.game);
          history.replaceState(history.state,"",location.pathname+"?"+q);
        }
      }
    }
    setConnection("");
  },[]);
  const reset=useCallback(()=>{
    setSession(null);setView(null);setIsPractice(false);setError("");setConnection("");setInvited("");setLeaving(false);setUpcoming(null);setGuide(false);setToast("");
    tokenRef.current="";revision.current=-1;local.current=null;
  },[]);
  const publishLocal=useCallback((r:WallRoom)=>{
    local.current=r;setUpcoming(null);setIsPractice(true);setError("");
    if(r.wall){
      const v=wallView(r,r.seats[r.wall.actor].id);
      setView({...v,until:0});setGame(v.game);
      setSharedMatch({game:v.game,size:v.size});
      save("shared-wall",JSON.stringify(r),true);
    }else{
      setView({...visible(r,r.seats[0].id),game:"heavy13",solo:false});setGame("heavy13");
      save("practice",JSON.stringify(r),true);
    }
  },[]);
  const fromUrl=useCallback(()=>{
    reset();setNickname(saved("nickname"));setResumeCode(saved("last"));const query=new URLSearchParams(location.search);
    const requested=query.get("game")??history.state?.lobbyGame??saved("game");
    const preferred=requested==="equation-sum" ? "equation-tower" : requested;
    if(query.get("game")==="equation-sum") {
      query.set("game","equation-tower");
      history.replaceState(history.state,"",location.pathname+"?"+query+location.hash);
    }
    if(isGame(preferred))setGame(preferred);
    else if(isUpcoming(preferred))setUpcoming(preferred);
    else setGame("heavy13");
    if(!location.search && !history.state?.lobbyGame) {
      history.replaceState({...history.state,lobbyGame:isGame(preferred)||isUpcoming(preferred)?preferred:"heavy13"},"");
    }
    const choice=saved("fence-mode"), mode=choice==="course"?choice:Number(choice);if(isFenceMode(mode))setFenceMode(mode);
    const lsRaw=saved("link-shape");if(lsRaw&&lsRaw!=="random"){const lsNum=Number(lsRaw);if(isLinkShape(lsNum))setLinkShape(lsNum);}else setLinkShape("random");
    const n=Number(saved("size"));if(n===2||isSize(n))setSize(n);
    try {
      const r=JSON.parse(saved("shared-wall",true)) as WallRoom;
      if(r.wall && isWallGame(r.game)){
        setSharedMatch({game:r.game,size:r.size});
        if(query.get("table")==="shared" && preferred===r.game){publishLocal(r);return;}
      }
    }catch{/* No saved shared board in this tab. */}
    if(query.get("practice")==="1"){
      try{const r=JSON.parse(saved("practice",true)) as WallRoom;if(r.seats.length){publishLocal(r);return;}}catch{/* No active practice in this tab. */}
    }
    const code=(query.get("room")??"").toUpperCase().slice(0,6);setInvited(code);
    if(code){const token=saved("seat:"+code);if(token){tokenRef.current=token;setSession({code,token});}}
  },[reset,publishLocal]);
  useEffect(()=>{fromUrl();window.addEventListener("popstate",fromUrl);return()=>window.removeEventListener("popstate",fromUrl);},[fromUrl]);
  useEffect(()=>{
    const name=gameCopy(upcoming ?? game, lang).name;
    document.title = view ? name+" · play" : "play";
  },[game,upcoming,view,lang]);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
  useEffect(()=>{
    if(!session)return;
    const {code,token}=session;let stopped=false;let task:ReturnType<typeof setTimeout>;let controller:AbortController|null=null;
    async function poll(){
      controller?.abort();
      const current=new AbortController();
      controller=current;
      try{const data=await call(token,{op:"status",code},current.signal);if(!stopped&&!current.signal.aborted)accept(data,token);}
      catch(e){
        if(stopped || current.signal.aborted || tokenRef.current!==token || (e instanceof Error && e.name==="AbortError"))return;
        if(e instanceof ApiError && (e.status===403||e.status===404)){
          save("seat:"+code,"");if(saved("last")===code){save("last","");setResumeCode("");}
          tokenRef.current="";setSession(null);setView(null);setError(message(e));
        }else setConnection(message(e));
      }finally{if(!stopped)task=setTimeout(poll,document.hidden?4000:1400);}
    }
    void poll();return()=>{stopped=true;clearTimeout(task);controller?.abort();};
  },[session,accept]);
  useEffect(()=>{
    if(!view?.until||isPractice)return;
    const id=setInterval(()=>setNow(Date.now()+offset.current),400);
    return()=>clearInterval(id);
  },[view?.until,isPractice]);
  const notify=(s:string)=>{setToast(s);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(""),2500);};
  useEffect(()=>{
    let active=true;
    const sp=new URLSearchParams(location.search);
    const ae=sp.get("auth_error");
    if(ae){
      notify(authErrorMessage(ae,lang));
      sp.delete("auth_error");
      const qs=sp.toString();
      history.replaceState(history.state,"",location.pathname+(qs?"?"+qs:"")+location.hash);
    }
    void fetchAuthMe().then(res=>{
      if(!active||!res.user)return;
      setAuthUser(res.user);
      setNickname(res.user.nickname);
      save("nickname",res.user.nickname);
    });
    return()=>{active=false;};
  },[lang]);
  const visit=(query:string)=>{const url=new URL(location.href);url.search=query;url.hash="";history.pushState(null,"",url.pathname+url.search);window.scrollTo({top:0});};
  const home=()=>{reset();visit("");save("game",game);history.replaceState({lobbyGame:game},"");setResumeCode(saved("last"));};
  function selectLobby(id:LobbyGameId, showNotice=true) {
    if(locked.current)return;
    if(isGame(id)){setGame(id);setUpcoming(null);setToast("");}
    else {
      setUpcoming(id);
      if(showNotice)notify(t.upcomingToast(gameCopy(id,lang).name));
      else setToast("");
    }
    setError("");setConnection("");setGuide(false);save("game",id);
    if(location.search||history.state?.lobbyGame!==id)
      history.replaceState({lobbyGame:id},"",location.pathname);
  }
  async function enter(entry:Entry) {
    if(locked.current || (upcoming && entry.mode!=="join"))return;
    locked.current=true;setBusy(true);setError("");setConnection("");
    const code=entry.code.toUpperCase().trim();
    const pendingKey=entry.mode==="join"?"joining:"+code:[entry.mode,entry.game,entry.game==="loop-fence"?entry.fenceMode:"",entry.game==="color-link"?(entry.linkShape??""):"",entry.size,entry.towerGoal??"",entry.name.trim()].join(":");
    const token=(entry.mode==="join"&&saved("seat:"+code))||saved(pendingKey,true)||secret();
    save(pendingKey,token,true);
    try{
      const packet=await call(token,{op:entry.mode,code,name:entry.name.trim(),size:entry.size,game:entry.game,towerGoal:entry.towerGoal,fenceMode:entry.game==="loop-fence"?entry.fenceMode:undefined,linkShape:entry.game==="color-link"&&typeof entry.linkShape==="number"?entry.linkShape:undefined});
      const room=packet.room;
      if(entry.mode!=="practice"){save("nickname",entry.name.trim());setNickname(entry.name.trim());}
      recordRecent(room.game);
      save("seat:"+room.code,token);save(pendingKey,"",true);
      if(!room.solo){save("last",room.code);setResumeCode(room.code);}
      tokenRef.current=token;revision.current=-1;setIsPractice(false);setInvited(room.code);
      accept(packet,token);setSession({code:room.code,token});visit("?room="+room.code+"&game="+room.game);
    }catch(e){setError(message(e));if(e instanceof ApiError&&e.status<500)save(pendingKey,"",true);}
    finally{locked.current=false;setBusy(false);}
  }
  function startPractice(name:string) {
    if(upcoming)return;
    const clean=name.trim();
    if(clean){save("nickname",clean);setNickname(clean);}
    recordRecent(game);
    if(isWallGame(game)){
      try{
        const me=newSeat(name.trim()||"플레이어 1","shared-0");
        const r:WallRoom={...makeRoom("SHARED",effectiveSize,me),game};
        for(let i=1;i<effectiveSize;i++){
          const label="플레이어 "+(i+1);
          addSeat(r,newSeat(label===me.name?label+"번":label,"shared-"+i));
        }
        startWallTable(r,Date.now());reset();publishLocal(r);visit("?table=shared&game="+game);
      }catch(e){setError(message(e));}
      return;
    }
    if(game!=="heavy13"){
      void enter({mode:"practice",game,size:effectiveSize,fenceMode,linkShape:game==="color-link"&&typeof linkShape==="number"?linkShape:undefined,name:name.trim()||"나",code:""});
      return;
    }
    try{
      const me=newSeat(name.trim()||"나","practice"),r=makeRoom("PRACTICE",effectiveSize,me);
      const names=["루비 봇","제이드 봇","코발트 봇","앰버 봇","오닉스 봇","쿼츠 봇"].filter(x=>x!==me.name);
      for(let i=0;i<effectiveSize-1;i++)addSeat(r,newSeat(names[i],"bot"+i));
      startMatch(r,Date.now());reset();publishLocal(r);visit("?practice=1");
    }catch(e){setError(message(e));}
  }
  async function act(op:Intent,move?:Move|PuzzleMove|WallAction|VersusMove|SpecialMove) {
    if(!view||locked.current)return;
    if(isPractice && local.current){
      const r=local.current,t=Date.now();
      try{
        if(r.wall){
          if(op==="play"&&move&&"kind" in move)playWallTable(r,r.seats[r.wall.actor],move as WallAction,t);
          else if(op==="ready"&&r.phase==="finished")startWallTable(r,t);
        }else if(op==="play"&&move&&"card" in move){
          for(const bot of r.seats.slice(1))submit(r,bot,practiceMove(visible(r,bot.id)),t);
          submit(r,r.seats[0],move,t);
        }else if(op==="ready"){for(const s of r.seats)acknowledge(r,s.id,t);}
        publishLocal(r);
      }catch(e){setError(message(e));}
      return;
    }
    if(!session)return;
    locked.current=true;setBusy(true);setError("");
    try{accept(await call(session.token,{op,code:session.code,move,round:view.round,matchId:view.matchId,phase:view.phase}),session.token);}
    catch(e){setError(message(e));}
    finally{locked.current=false;setBusy(false);}
  }
  async function leave(){
    if(locked.current)return;
    if(!isPractice&&session&&view?.phase==="lobby"){
      locked.current=true;setBusy(true);
      try{const result=await call(session.token,{op:"leave",code:session.code});
        if("room" in result){accept(result,session.token);setLeaving(false);setError("게임이 시작됐어요. 나가려면 다시 로비로 눌러 주세요.");return;}
        save("seat:"+session.code,"");if(saved("last")===session.code)save("last","");
      }catch(e){setLeaving(false);setError(message(e));return;}
      finally{locked.current=false;setBusy(false);}
    }
    if(isPractice&&!view?.wall)save("practice","",true);
    if(view?.solo)save("seat:"+view.code,"");
    home();
  }
  async function copy(what:"code"|"link"|"share"){
    if(!view)return;
    const inviteUrl=new URL("?room="+view.code+"&game="+view.game,location.href).href;
    if(what==="share"&&typeof navigator!=="undefined"&&typeof navigator.share==="function"){
      try{
        await navigator.share({title:gameCopy(view.game,lang).name+" · play",text:t.shareText(view.code),url:inviteUrl});
        return;
      }catch(e){
        if(e instanceof Error&&e.name==="AbortError")return;
      }
    }
    const value=what==="code"?view.code:inviteUrl;
    try{await navigator.clipboard.writeText(value);notify(what==="code"?t.codeCopied:t.linkCopied);}catch{setCopyText(value);}
  }
  async function switchGame(nextGame:GameId){
    if(!session||!view||locked.current)return;
    locked.current=true;setBusy(true);setError("");
    try{
      const packet=await call(session.token,{
        op:"switch",
        code:session.code,
        game:nextGame,
        fenceMode:nextGame==="loop-fence"?fenceMode:undefined,
        towerGoal:nextGame==="equation-tower"?10:undefined,
        linkShape:nextGame==="color-link"&&typeof linkShape==="number"?linkShape:undefined,
      });
      accept(packet,session.token);
      notify(t.switchedTo(gameCopy(nextGame,lang).name));
    }catch(e){setError(message(e));}
    finally{locked.current=false;setBusy(false);}
  }
  const askLeave=()=>{if(view)setLeaving(true);else home();};
  return <><Header inRoom={!!view} guide={view||!upcoming?()=>setGuide(true):undefined} leave={askLeave} authUser={authUser} onAuthUserChange={u=>{setAuthUser(u);setNickname(u.nickname);save("nickname",u.nickname);}} onLogout={()=>{setAuthUser(null);notify(t.logoutOk);}}/>
    {view?<Table key={view.code+"-"+view.matchId+"-"+view.round} view={view} practice={isPractice} busy={busy} error={error||connection} clockOffset={offset.current} seconds={Math.max(0,Math.ceil((view.until-now)/1000))} run={act} exit={askLeave} copy={copy} guide={()=>setGuide(true)} switchGame={!isPractice&&!view.solo&&view.host===view.me.id?switchGame:undefined}/>
    :session&&!connection?<main className="wrap restoring"><LoaderCircle className="spin"/>{t.restoring}</main>
    :<Lobby game={game} upcoming={upcoming} fenceMode={fenceMode} setFenceMode={mode=>{setFenceMode(mode);save("fence-mode",String(mode));setError("");}} linkShape={linkShape} setLinkShape={shape=>{setLinkShape(shape);save("link-shape",String(shape));}} select={selectLobby} size={effectiveSize} setSize={n=>{setSize(n);save("size",String(n));}} clear={()=>setError("")} invited={invited} nickname={nickname} busy={busy} error={error||connection} onSubmit={enter} onGuide={()=>setGuide(true)} practice={startPractice} sharedResume={sharedMatch?.game===game?GAMES[game].name+" "+sharedMatch.size+"인":""} resumeShared={()=>{if(sharedMatch){visit("?table=shared&game="+sharedMatch.game);fromUrl();}}} resumeCode={resumeCode} resume={()=>{visit("?room="+resumeCode);fromUrl();}}/>}
    {guide&&<Rulebook game={view?.game??game} fenceMode={view?.fenceMode??fenceMode} slots={view?.puzzle?.problem.kind==="secret-code"?view.puzzle.problem.slots??4:5} legacyCode={view?.puzzle?.problem.kind==="secret-code"&&view.puzzle.problem.cards.length!==CODE_ROUNDS[view.round-1]?.cards} classicHeavy={!!view&&view.phase!=="lobby"&&view.riskLane==null} close={()=>setGuide(false)}/>}
    {leaving&&<Dialog title={t.leaveTitle} close={()=>setLeaving(false)}><p className="confirm-text">{isPractice&&view?.wall?t.leaveSharedDesc:isPractice||view?.solo?t.leaveSoloDesc:view?.phase==="lobby"?t.leaveLobbyDesc:t.leaveActiveDesc}</p><div className="dialog-actions"><button className="secondary" onClick={()=>setLeaving(false)}>{t.stayHere}</button><button className="primary" disabled={busy} onClick={leave}>{t.backToLobby}</button></div></Dialog>}
    {copyText&&<Dialog title={t.shareTitle} close={()=>setCopyText("")}><p className="confirm-text">{t.shareHint}</p><input className="copy-value" readOnly value={copyText} onFocus={e=>e.target.select()} onClick={e=>e.currentTarget.select()} autoFocus/></Dialog>}
    {toast&&<div role="status" className="toast">{upcoming?<Clock3 size={15}/>:<Check size={15}/>}{toast}</div>}
  </>;
}
