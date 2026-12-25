"use client";
import { useEffect, useRef, useState } from "react";
import type { ReactNode, CSSProperties } from "react";
import { ArrowUpRight, BookOpen, Compass, Eye, LogIn, LogOut, Play, CircleDot, Gauge, Layers, LayoutGrid, Smartphone, SquareStack, Trophy, UsersRound, X, VolumeX, Volume2, FileText, Settings } from "lucide-react";
import { profile, SIZES } from "@/lib/heavy13";
import { ORIGINAL_GAMES } from "@/lib/original-catalog";
import { googleLoginHref, logoutAuth, saveAuthNickname } from "@/lib/auth-client";
import type { ClientAuthUser } from "@/lib/auth-client";

export function Brand() {
  return <span className="brand"><span className="brand-mark" aria-hidden="true"><Play size={15} fill="currentColor" strokeWidth={1.3}/></span><span>play</span></span>;
}
export function Header({
  inRoom,
  guide,
  leave,
  authUser,
  onAuthUserChange,
  onLogout,
}: {
  inRoom: boolean;
  guide?: () => void;
  leave: () => void;
  authUser?: ClientAuthUser | null;
  onAuthUserChange?: (user: ClientAuthUser) => void;
  onLogout?: () => void;
}) {
  const [sound,toggle]=useState(false);
  const [haptic,setHaptic]=useState(false);
  const [highContrast,setHighContrast]=useState(false);
  const [settings,setSettings]=useState(false);
  const [originalsOpen,setOriginalsOpen]=useState(false);
  const [accountOpen,setAccountOpen]=useState(false);
  const [nickInput,setNickInput]=useState("");
  const [nickBusy,setNickBusy]=useState(false);
  const [nickErr,setNickErr]=useState("");
  const [nickMsg,setNickMsg]=useState("");
  const promptedRef=useRef(false);
  const ctx=useRef<AudioContext|null>(null);
  useEffect(()=>{
    if(authUser){
      setNickInput(authUser.nickname);
      if(!authUser.nicknameSet&&!promptedRef.current){
        promptedRef.current=true;
        setNickErr("");setNickMsg("");
        setAccountOpen(true);
      }
    }
  },[authUser]);
  async function handleSaveNick(e:React.FormEvent){
    e.preventDefault();
    if(nickBusy||!authUser)return;
    setNickBusy(true);setNickErr("");setNickMsg("");
    try{
      const updated=await saveAuthNickname(nickInput);
      onAuthUserChange?.(updated);
      setNickMsg("닉네임을 저장했어요.");
    }catch(err){
      setNickErr(err instanceof Error?err.message:"닉네임을 저장하지 못했어요.");
    }finally{setNickBusy(false);}
  }
  async function handleLogout(){
    if(nickBusy)return;
    setNickBusy(true);setNickErr("");
    try{
      await logoutAuth();
      setAccountOpen(false);
      onLogout?.();
    }catch(err){
      setNickErr(err instanceof Error?err.message:"로그아웃하지 못했어요.");
    }finally{setNickBusy(false);}
  }
  useEffect(()=>{
    try{
      toggle(localStorage.getItem("play-audio")==="1");
      setHaptic(localStorage.getItem("play-haptic")==="1");
      setHighContrast(localStorage.getItem("play-contrast")==="1");
    }catch{}
  },[]);
  useEffect(()=>{
    if(!haptic)return;
    function buzz(e:Event){
      const target=(e.target as Element)?.closest("button,label,[role=button],.wg-cell");
      if(!target||target.hasAttribute("disabled"))return;
      try{navigator.vibrate?.(12);}catch{}
    }
    document.addEventListener("click",buzz,true);return()=>document.removeEventListener("click",buzz,true);
  },[haptic]);
  useEffect(()=>{
    document.documentElement.dataset.contrast = highContrast ? "high" : "";
  },[highContrast]);
  useEffect(()=>{
    if(!sound)return;
    function play(e:Event){
      const target=(e.target as Element)?.closest("button,label,[role=button],.wg-cell");
      if(!target||target.hasAttribute("disabled"))return;
      try{
        const engine=ctx.current??=new AudioContext();
        const t=engine.currentTime, note=engine.createOscillator(),v=engine.createGain();
        const pitch=target.matches(".primary")?660:target.matches(".deck-card")?360:270;
        note.frequency.value=pitch;note.frequency.exponentialRampToValueAtTime(pitch*.46,t+.11);
        v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.07,t+.005);v.gain.exponentialRampToValueAtTime(.001,t+.14);
        note.connect(v);v.connect(engine.destination);note.start();note.stop(t+.15);
      }catch{}
    }
    document.addEventListener("click",play,true);return()=>document.removeEventListener("click",play,true);
  },[sound]);
  return <header className="topbar"><div className="wrap nav"><button type="button" className="brand-button" onClick={leave} aria-label="play 로비"><Brand/></button>
    {inRoom&&<button className="nav-here" onClick={leave} aria-label="로비로 돌아가기"><LayoutGrid size={18}/></button>}
    <span style={{flex:1}}/>
    <button type="button" className="nav-guide nav-pill nav-harbor" aria-haspopup="dialog" onClick={()=>setOriginalsOpen(true)}><Compass size={17}/><span>PLAY original</span></button>
    <a href="/PLAY-Rulebook.pdf" target="_blank" rel="noreferrer" className="nav-guide nav-pill"><FileText size={17}/><span>PDF</span></a>
    {authUser?<button type="button" className="nav-guide nav-pill nav-account" aria-haspopup="dialog" aria-label={`내 계정 (${authUser.nickname})`} onClick={()=>{setNickInput(authUser.nickname);setNickErr("");setNickMsg("");setAccountOpen(true);}}>
      {authUser.avatarUrl?<img className="nav-avatar" src={authUser.avatarUrl} alt="" referrerPolicy="no-referrer"/>:<span className="nav-avatar nav-avatar-fallback" aria-hidden="true">{authUser.nickname.slice(0,1)}</span>}
      <span>{authUser.nickname}</span>
    </button>:<a href={googleLoginHref()} className="nav-guide nav-pill nav-auth" aria-label="Google 로그인"><LogIn size={16}/><span>로그인</span></a>}
    {inRoom&&guide&&<button type="button" className="nav-guide" aria-label="게임 방법" title="게임 방법" onClick={guide}><BookOpen size={20}/></button>}
    <button type="button" aria-label="설정" aria-haspopup="dialog" className="nav-guide gear" onClick={()=>setSettings(true)}><Settings size={21}/></button>
    {accountOpen&&authUser&&<Dialog title={authUser.nicknameSet?"내 계정":"닉네임 설정"} close={()=>setAccountOpen(false)}>
      <div className="account-panel">
        <div className="account-head">
          {authUser.avatarUrl?<img className="account-avatar" src={authUser.avatarUrl} alt="" referrerPolicy="no-referrer"/>:<span className="account-avatar nav-avatar-fallback" aria-hidden="true">{authUser.nickname.slice(0,1)}</span>}
          <div><strong>{authUser.nickname}</strong><small>{authUser.email}</small></div>
        </div>
        {!authUser.nicknameSet&&<p className="confirm-text">PLAY와 항로에서 함께 사용할 닉네임을 설정해 주세요.</p>}
        <form className="account-form" onSubmit={handleSaveNick}>
          <label className="field" htmlFor="account-nick">닉네임 (1~12자)</label>
          <div className="input-wrap"><input id="account-nick" value={nickInput} maxLength={12} required autoComplete="nickname" onChange={e=>{setNickInput(e.target.value);if(nickErr)setNickErr("");if(nickMsg)setNickMsg("");}}/></div>
          <Alert>{nickErr}</Alert>
          {nickMsg&&<p className="account-ok" role="status">{nickMsg}</p>}
          <button type="submit" className="primary full" disabled={nickBusy}>{nickBusy?"저장 중…":"닉네임 저장"}</button>
        </form>
        <button type="button" className="secondary full account-logout" disabled={nickBusy} onClick={handleLogout}><LogOut size={16}/>로그아웃</button>
      </div>
    </Dialog>}
    {originalsOpen&&<Dialog title="PLAY original" close={()=>setOriginalsOpen(false)}>
      <div className="originals-modal">
        <div className="originals-list">
          {ORIGINAL_GAMES.map(item=><a key={item.id} className="original-card" href={item.href}>
            <div className="original-art"><img src={item.image} alt=""/></div>
            <div className="original-copy">
              <strong>{item.name}</strong>
              <p>{item.summary}</p>
              <div className="original-modes">{item.modes.map(mode=><span key={mode}>{mode}</span>)}</div>
              <span className="original-cta">플레이하기<ArrowUpRight size={15}/></span>
            </div>
          </a>)}
        </div>
      </div>
    </Dialog>}
    {settings&&<Dialog title="설정" close={()=>setSettings(false)}>
      <div className="preferences">
        <button type="button" aria-label="소리" aria-pressed={sound} onClick={()=>{toggle(!sound);try{localStorage.setItem("play-audio",sound?"0":"1")}catch{}}}>
          {sound?<Volume2 size={20}/>:<VolumeX size={20}/>}<span>소리</span><span className="switch-state">{sound?"켜짐":"꺼짐"}</span><span className="sound-switch" aria-hidden="true"/>
        </button>
        <button type="button" aria-label="진동 피드백" aria-pressed={haptic} onClick={()=>{const next=!haptic;setHaptic(next);try{localStorage.setItem("play-haptic",next?"1":"0")}catch{}}}>
          <Smartphone size={20}/><span>진동 피드백</span><span className="switch-state">{haptic?"켜짐":"꺼짐"}</span><span className="sound-switch" aria-hidden="true"/>
        </button>
        <button type="button" aria-label="고대비 화면" aria-pressed={highContrast} onClick={()=>{const next=!highContrast;setHighContrast(next);try{localStorage.setItem("play-contrast",next?"1":"0")}catch{}}}>
          <Eye size={20}/><span>고대비 화면</span><span className="switch-state">{highContrast?"켜짐":"꺼짐"}</span><span className="sound-switch" aria-hidden="true"/>
        </button>
        <a href="/PLAY-Rulebook.pdf" target="_blank" rel="noreferrer"><FileText size={20}/>PDF 규칙서</a>
        <a href={ORIGINAL_GAMES[0].href}><Compass size={20}/><span>항로</span></a>
      </div>
    </Dialog>}
    </div></header>;
}
export function PanelTitle({ icon, children, end }: { icon: ReactNode; children: ReactNode; end?: ReactNode }) {
  return <div className="panel-title"><div className="title-with-icon"><span className="title-icon">{icon}</span><h2>{children}</h2></div>{end}</div>;
}
export function Alert({ children }: { children: ReactNode }) {
  return children ? <p className="alert" role="alert">{children}</p> : null;
}
export type GameCover={image:string;origin?:DOMRect};
export function Dialog({ title, close, children, cover, aside }: { cover?:GameCover; aside?:ReactNode; title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closingRef = useRef(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    const overflow = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      dialog?.close(); document.body.style.overflow = overflow; previous?.focus();
    };
  }, []);
  function requestClose() {
    if (closingRef.current) return;
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!cover || reduced) { close(); return; }
    closingRef.current = true;
    setClosing(true);
    closeTimer.current = setTimeout(() => { close(); }, 190);
  }
  const origin=cover?.origin;
  const entry=origin&&typeof window!=="undefined"?{
    "--cx":origin.x+"px",
    "--cy":origin.y+"px",
    "--cw":origin.width+"px",
    "--ch":origin.height+"px",
    "--dx":Math.max(-180,Math.min(180,origin.x+origin.width/2-window.innerWidth/2))+"px",
    "--dy":Math.max(-120,Math.min(120,origin.y+origin.height/2-window.innerHeight/2))+"px"
  } as CSSProperties:origin?{
    "--cx":origin.x+"px","--cy":origin.y+"px","--cw":origin.width+"px","--ch":origin.height+"px"
  } as CSSProperties:undefined;
  const classes = [cover ? "dialog game-cover" : "dialog", closing ? "closing" : ""].filter(Boolean).join(" ");
  return <dialog ref={ref} style={entry} className={classes} aria-label={title} onCancel={event => { event.preventDefault(); requestClose(); }} onClick={e => { if (e.target === e.currentTarget) requestClose(); }}>
    {cover&&<div className="card-world" aria-hidden="true"><img alt="" draggable={false} src={cover.image}/></div>}
    <div className="dialog-inner"><header><h2>{title}</h2>{aside}<button className="icon-btn" aria-label="닫기" onClick={requestClose}><X size={20}/></button></header>{children}</div>
  </dialog>;
}
export function HeavyRulebook({ close,classic=false }: { close: () => void; classic?:boolean }) {
  const [tab, setTab] = useState<"rules" | "modes">("rules");
  return <Dialog title="무거운 13 규칙서" close={close}><div className="duo-tabs rule-tabs"><button className={tab === "rules" ? "selected" : ""} onClick={()=>setTab("rules")}>게임 방법</button><button className={tab === "modes" ? "selected" : ""} onClick={()=>setTab("modes")}>인원별 구성</button></div>
  {tab === "rules" ? <div className="rule-text">
    <h3><SquareStack/>비공개로 한 수씩</h3><p>매 라운드 60초 안에 손에 남은 바위를 받침대에 끌어 놓고 배치를 확정하세요. 바위를 누른 뒤 받침대를 눌러도 됩니다. 모두 제출하면 선택을 함께 공개합니다. 쓴 카드는 이번 게임에서 사라집니다.</p>
    {!classic&&<><h3><Gauge/>위험 받침대</h3><p>A에는 무게 2와 3, B에는 3과 4가 미리 놓입니다. 5~6인에서는 C에 4와 5도 놓입니다. 매 라운드 위험 받침대 한 곳에 표시가 뜹니다. 그곳에서 13에 닿거나 넘으면 기본 벌점에 1점을 더 받습니다. 첫 위험 위치는 무작위이며 이후 A → B → C(있을 때) → A 순서로 이동합니다.</p></>}
    <h3><Layers/>바위가 놓이는 순서</h3><p>레인보우 칩을 쓴 사람, 일반 배치, 패스 칩을 쓴 사람 순으로 놓습니다. 레인보우와 일반 그룹 안에서는 큰 숫자가 먼저, 패스 그룹에서는 작은 숫자가 먼저입니다. 같은 그룹에서 숫자까지 같으면 그 라운드의 선부터 자리 순서를 따릅니다.</p>
    <h3><Gauge/>13 이상이 되면</h3><p>이미 놓인 바위 개수가 내 벌점입니다. 그 바위들을 비운 뒤 내가 낸 바위 하나만 남깁니다. 0도 바위 한 개로 셉니다.</p>
    <div className="rule-example"><span className="example-pile">2</span><span className="example-pile">4</span><span className="example-pile">3</span><span>+</span><span className="example-pile picked">4</span><strong>= 13</strong></div>
    <p>합계 9인 바위 세 개에 4를 놓으면 새 받침대의 무게는 4입니다. {classic?"벌점은 3점입니다.":"일반 받침대에서 받는 벌점은 3점, 위험 받침대에서는 4점입니다."}</p>
    <h3><Trophy/>최종 순위</h3><p>모든 카드를 쓴 뒤 벌점이 가장 적은 사람이 우승합니다. 같은 벌점은 공동 순위예요. 중간 탈락 없이 끝까지 함께 플레이합니다.</p>
    <details><summary>시간 초과와 재접속</summary><p>60초가 지나면 가장 작은 카드가 가장 가벼운 받침대에 자동으로 놓입니다. 받침대가 동률이면 A부터 선택하며 특수 칩은 아낍니다. 결과는 모두 확인하거나 24초가 지나면 넘어갑니다. 같은 브라우저에서 초대 링크를 다시 열면 자기 자리로 돌아옵니다.</p></details>
  </div> : <div className="rule-text"><h3><UsersRound/>모든 자리의 조건을 같게</h3><p>인원이 늘면 받침대와 카드 수가 달라집니다. 한 방에서는 모두 같은 카드와 특수 칩을 받습니다. 첫 선은 무작위이고 이후 한 자리씩 돌아가서 누구나 정확히 두 번 선이 됩니다.</p>
  <div className="table-scroll"><table><thead><tr><th>인원</th><th>받침대</th><th>카드 / 라운드</th><th>특수 칩</th></tr></thead><tbody>{SIZES.map(n=><tr key={n}><th>{n}인</th><td>{profile(n).lanes}개</td><td>{n*2}장 / {n*2}R</td><td>각 {profile(n).chips}개</td></tr>)}</tbody></table></div>
  <details open><summary>인원별 숫자 카드</summary><div className="hands-guide">{SIZES.map(n=><div key={n}><b>{n}인</b><span>{profile(n).hand.join(" · ")}</span></div>)}</div></details>
  <h3><CircleDot/>카드와 받침대 구성</h3><p>모든 인원 구성의 카드는 평균 무게가 3이라 바위 네 장이 평균 12로 한계 무게 13 바로 아래에 놓입니다. 일반 받침대를 자유롭게 고르고, 레인보우·패스 칩은 선택을 공개하기 전에 씁니다. 5~6인에서는 받침대를 하나 더 열어 선택이 한곳에 몰리는 상황을 줄였습니다.</p>
  </div>}</Dialog>;
}
export function Footer() {
  return null;
}
