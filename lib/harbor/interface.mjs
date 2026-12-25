import {exchangeLimit,trades,MIN_ROUTE,MAX_ROUTE,arrows,coord,name,step,replay,arrived,match,command,localSeat,visible,label,implies,hidden,parse,near,cell,choices,pressed,tasks,names,reversal} from "./engine.mjs";
import {design} from "./design.mjs";
const E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=id=>document.getElementById(id);
const btn=(id,text,cls="",attrs="")=>'<button type="button" class="'+cls+'" data-do="'+id+'" '+attrs+'>'+text+'</button>';
const read=(k,d=null)=>{try{return JSON.parse(localStorage.getItem("harbor5:"+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem("harbor5:"+k,JSON.stringify(v))}catch{}};
const dateNow=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const symbols={wheel:"☸",flag:"⚑",anchor:"⚓",book:"▤",compass:"✥",crew:"♧"};
const icon=s=>'<span class="icon" aria-hidden="true">'+symbols[s]+'</span>';
const dateText=d=>new Intl.DateTimeFormat("ko-KR",{dateStyle:"full",timeZone:"Asia/Seoul"}).format(new Date(d+"T03:00:00Z"));
const shiptype={liner:"대형선",normal:"일반선",tug:"밀배",barge:"부선",tow:"예인선"};
let pack,charts,studies,route,b,day,ms=[],ship=0,k=0,other=1,oldPack,secondPack,version=3,previous,second,redos=[],pin=null,theme="routes",frame=0,modal=null,index=0,spoiler=false,shared=null;
let channel=null,local=null,room=null,gate="",mode="local",size=2,busy=false,poll=false,error="",example=0,tt;
let authUser=null,oauthConfigured=false,authError="",authBusy=false,nickPrompted=false;
const authErrorMsg=c=>({oauth_unconfigured:"Google 로그인 설정(CLIENT_ID / SECRET)이 아직 등록되지 않았어요.",cancelled:"Google 로그인을 취소했어요.",invalid_state:"로그인 요청이 만료되었거나 올바르지 않아요.",token_failed:"Google 인증 확인에 실패했어요.",db_unavailable:"계정 저장소에 연결할 수 없어요.",oauth_failed:"로그인 처리 중 문제가 발생했어요."}[c]||(c?"로그인을 완료하지 못했어요.":""));
const loginHref=()=>"/api/auth/google?returnTo="+encodeURIComponent(location.pathname+location.hash);
const vkey=()=>route+"/"+day+"/"+b.id;
function mview(){return channel==="online"?room?.m:local?visible(local,Math.max(0,localSeat(local))):null}
function notify(t){const d=$("notice");if(!d)return;d.textContent=t;d.hidden=false;clearTimeout(tt);tt=setTimeout(()=>d.hidden=true,5200)}
const resetPick=(s=0)=>{ship=s;k=0;units=1;direction="U";deal="1:2";other=s===0?1:0};
function routing(){
 const [r,query]=location.hash.slice(1).split("?"),q=new URLSearchParams(query);
 route=r==="study"?"design":["crew",...pack.practice.map((_,i)=>"practice"+(i+1))].includes(r)?r:"daily";pin=null;redos=[];modal=null;shared=null;resetPick();
 if(route==="crew"){pin=null;channel=read("channel");local=read("local");room=read("room");gate="";error="";}
 else if(route!=="design"){
  day=q.get("day")||dateNow();if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day)))day=dateNow();
  const offset=Math.round((Date.parse(day)-Date.UTC(2026,11,8))/86400000),n=pack.daily.length;
  const select=deck=>route==="daily"?deck.daily[((offset%n)+n)%n]:deck.practice[Number(route.slice(8))-1];
  previous=select(oldPack);second=select(secondPack);
  version=previous&&(q.get("v")==="1"||q.has("path")&&!q.has("v"))?1:second&&q.get("v")==="2"?2:3;
  b=version===1?previous:version===2?second:select(pack);
  ms=read("moves:"+vkey(),[]);if(!Array.isArray(ms)||!replay(b,ms))ms=[];
  if(q.has("path"))try{const path=JSON.parse(atob(q.get("path")));if(Array.isArray(path)&&path.length<=500&&arrived(b,replay(b,path).state)){shared=path;modal="replay";index=path.length;spoiler=true;}}catch{}
 }
 draw();window.scrollTo(0,0);if(route==="crew")sync();
}
const paths={
 book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 undo:'M9 5L3 11L9 17M3 11H14Q21 11 21 20',
 redo:'M15 5L21 11L15 17M21 11H10Q3 11 3 20',
 reset:'M4 10A8.5 8.5 0 1 1 6 18M4 4V10H10',
 sound:'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
 mute:'M3 9H7L12 4V20L7 15H3ZM16 10L22 16M22 10L16 16',
 history:'M6 3H20V21H6ZM3 7H8M3 12H8M3 17H8M11 8H16M11 12H16',
 anchor:'M12 9V21M6 11H18M3 14Q4 21 12 21T21 14M2 16L3 13L6 15M18 15L21 13L22 16M12 3a3 3 0 1 1-.01 0',
 sail:'M11 3V14H3ZM14 6L21 14H14ZM2 17H22L18 21H6Z',
 people:'M9 4a3 3 0 1 0 .01 0M16 5a3 3 0 1 1 0 6M2 20v-2a7 5 0 0 1 14 0v2ZM18 14q4 1 4 6',
 swap:'M4 8H20L16 4M20 16H4L8 20',
 flag:'M5 22V3M5 5Q9 2 13 5T21 5V15Q17 18 13 15T5 15',
 compass:'M12 2a10 10 0 1 1-.01 0M16 8L14 14L8 16L10 10Z',
 back:'M15 18L9 12L15 6',
 user:'M12 12a4 4 0 1 0-.01 0M4 21v-1a7 7 0 0 1 16 0v1'};
function glyph(t){return '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="'+paths[t]+'"/></svg>'}
function tool(t,l,g=t,off=false){return btn(t,glyph(g),"round",'aria-label="'+l+'" title="'+l+'" '+(off?'disabled':''))}
let sound=read("audio",false),ctx;
function ring(freq=420,len=.2,delay=0){
 if(!sound)return;
 try{ctx??=new AudioContext();const t=ctx.currentTime+delay,v=ctx.createGain(),o=ctx.createOscillator();o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*.91,t+len);v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.065,t+.012);v.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(v);v.connect(ctx.destination);o.start(t);o.stop(t+len)}catch{}
}
function nav(){
 const link=(r,t,g,a)=>'<a href="#'+r+'" class="'+(a?"current":"")+'" '+(a?'aria-current="page"':'')+'>'+glyph(g)+t+'</a>';
 const hub='<a class="round hub" href="/" aria-label="PLAY 로비로 돌아가기" title="PLAY 로비">'+glyph("back")+'<span>PLAY</span></a>';
 const avatar=authUser?.avatarUrl?'<img class="auth-avatar" src="'+E(authUser.avatarUrl)+'" alt="" referrerpolicy="no-referrer">':'<i class="auth-initial">'+E((authUser?.nickname||"P").slice(0,1))+'</i>';
 const account=authUser?btn("account",avatar+'<span>'+E(authUser.nickname)+'</span>',"round auth-pill auth-user",'aria-label="내 계정 · '+E(authUser.nickname)+'" title="내 계정 · 닉네임 수정"'):'<a class="round auth-pill" href="'+loginHref()+'" aria-label="Google 로그인" title="Google 로그인">'+glyph("user")+'<span>로그인</span></a>';
 return '<nav class="sky"><div class="sky-left">'+hub+'<a class="crest" aria-label="항로" href="#daily">'+glyph("anchor")+' 항로</a></div><div class="route">'+link("daily","오늘의 항로","sail",route!=="crew")+link("crew","모두의 항로","people",route==="crew")+'</div><div class="sky-tools">'+account+tool("sound","소리 "+(sound?"끄기":"켜기"),sound?"sound":"mute")+tool("rules","게임 방법","book")+'</div></nav>';
}
function mast(){return ""}
function chartBox(board,foot=""){return '<div id="chart"></div><div class="mapTools">'+tool("tiles","기호 설명","compass")+'</div>'+foot}
const tileInfo={
 T:["무역항","두 자력선 중 한 척이 이곳에 있으면 서로 다른 개수로 교환할 수 있어요. 왼쪽 숫자는 고른 배가 줄 개수, 오른쪽 숫자는 받을 개수예요. 각 1~3개이며 교환 뒤 양쪽 모두 2~10개여야 해요. 고른 배는 즉시 출항해요."],
 W:["대형 부두","한 척이 대형 부두에 있으면 짧은 항로 길이까지 같은 수로 교환할 수 있어요."],
 Q:["검역소","머무는 동안 새 교환과 예약은 잠겨요. 예약이 발동할 때 어느 한쪽이 검역 중이면 취소돼요. 일반 출항은 가능해요."],
 Y:["조선소","이 칸의 자력선은 원하는 화살표 하나를 맨 뒤에 붙일 수 있어요. 1조작, 최대 10개."],
 S:["폐선장","이 칸의 자력선은 맨 앞 화살표 하나를 버릴 수 있어요. 1조작, 최소 2개."],
 C:["복제 부표","스스로 출항해 이 칸에 도착하면 방금 쓴 화살표를 맨 뒤에 한 번 더 붙여요. 밀리거나 끌려온 배와 길이 10인 배는 제외해요."],
 p:["압력판","배 한 척이 올라가 있는 동안 연동 수문이 열려요. 부선도 누를 수 있어요."],
 g:["연동 수문","압력판이 눌린 동안 진입할 수 있어요."],
 h:["갑문","옆 칸의 자력선으로 수위를 조절해요. 높은 수위에서만 들어갈 수 있어요."],
 s:["전환 부표","배가 들어올 때마다 북쪽과 남쪽 수문의 개폐 상태가 맞바뀌어요."],
 n:["북쪽 수문","전환 부표로 여닫아요. 처음에는 열려 있어요."],
 m:["남쪽 수문","전환 부표로 여닫아요. 처음에는 닫혀 있어요."],
 d:["교대 부두","두 교대 부두에 자력선이 한 척씩 있을 때 두 배의 항로 전체를 맞바꿔요."],
 o:["관측 부표","기본 해류는 동쪽이에요. 화물 보유선 또는 밀배 중 한 종류만 역류해요. 둘 중 한 조건만 맞는 배로 들어가면 규칙을 확인해요."],
 t:["환적 부두","화물을 가진 배와 옆 배 중 한 척이 이곳에 있으면 화물을 옮길 수 있어요."],
 r:["우회두장","들어온 배의 다음 화살표를 오른쪽으로 90° 돌려요."],
 l:["좌회두장","들어온 배의 다음 화살표를 왼쪽으로 90° 돌려요."],
 flow:["해류","화살표 방향으로 한 칸 더 이동해요. 길이 막히면 멈추고 다른 해류로 이어지지 않아요."],
 booking:["도선 예약","붙어 있는 두 자력선의 현재 교환 한도 안에서 같은 수의 교환을 예약해요. 조작이 끝나 두 배가 떨어지면 그때의 앞부분을 맞바꿔요. 같은 내용이거나 길이가 부족하면 예약만 끝나요."],
 flip:["해류 반전","한 번 쓰면 남은 항해에서 모든 해류 방향이 뒤집혀요."],
 spin:["회두장 반전","한 번 쓰면 남은 항해에서 좌우 회두장이 서로 바뀌어요."]
};
const taskHelp={trade:"T",wide:"W",release:"Q",extend:"Y",trim:"S",copy:"C",turn:"r",current:"flow",g:"p",m:"s",pilot:"d",observe:"o",transfer:"t",h:"h",booked:"booking",spin:"spin",flip:"flip"};
const explain=board=>({tow:"예인선 바로 뒤에 배가 있을 때 예인 출항으로 함께 이동해요.",barge:"부선은 다른 배로 밀거나 끌어야 움직여요.",push:"밀배가 앞배를 빈 칸으로 밀면서 따라가요."}[board.task]||tileInfo[taskHelp[board.task]]?.[1]||"옆 배와 앞 화살표를 교환하고 바로 이동할 수 있어요.");
const tileCode=ch=>"^>v<".includes(ch)?"flow":ch;
function chartStatus(board,s,rev){
 const area=board.rows.join(""),parts=[];
 if(area.includes("g"))parts.push(pressed(board,s)?"수문 열림":"수문 닫힘");
 if(area.includes("h"))parts.push(s.high?"만조 · 갑문 열림":"간조 · 갑문 닫힘");
 if(area.includes("s"))parts.push((s.south?"남":"북")+"쪽 열림");
 if(area.includes("o"))parts.push(s.observed?(s.observed==="tug"?"밀배":"화물 보유선")+"만 역류":"역류 조건 미확인");
 if(s.booking)parts.push(s.booking.slice(0,2).map(n=>board.ships[n].name).join("·")+" 예약 "+s.booking[2]+"개");
 if(s.spin||rev==="turn")parts.push("회두장 반전 중");
 if(s.flip||rev==="flow")parts.push("해류 반전 중");
 return parts.map(s=>'<b>'+s+'</b>').join("");
}
function feedback(board,s,r,rev){
 const status=chartStatus(board,s,rev);
 return '<div class="signal" role="status">'+status+'</div>';
}
let units=1,deal="1:2",direction="U";
function action(board,s){
 if(k===0)return {ship,k:0};
 if(k==="swap")return {ship,other,k:units};
 if(k==="reserve")return {ship,other,type:k,k:units};
 if(k==="trade"){const [give,take]=deal.split(":").map(Number);return {ship,other,type:k,give,take}}
 if(k==="extend")return {ship,type:k,dir:direction};
 if(["level","flip","spin","trim"].includes(k))return {ship,type:k};
 return {ship,other,type:k};
}
function arrow(d){
 const deg={U:0,R:90,D:180,L:270}[d];
 return '<svg viewBox="0 0 20 20" role="img" aria-label="'+arrows[d]+'"><path transform="rotate('+deg+' 10 10)" d="M10 17V3m-6 6 6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function fleet(board,s,readonly=false){
 return '<div class="fleet">'+board.ships.map((x,i)=>{
  const n=s.q[i].length,from=i===ship,paired=from||i===other;
  const prefix=readonly?0:k==="trim"&&from?1:!paired?0:k==="trade"?Number(deal.split(":")[from?0:1]):k==="swap"||k==="reserve"?units:k==="pilot"?n:0;
  const body='<i class="token t'+i+'">'+x.name+'</i><span class="shipname">'+shiptype[x.type]+(s.cargo===i?" ★":"")+'</span><span class="queue">'+(n?[...s.q[i]].map((d,j)=>'<i class="'+(j<prefix?"swap":!j?"first":"")+'">'+arrow(d)+'</i>').join(""):'<small>무동력</small>')+'</span>'+(n?'<b class="qlen">'+n+'</b>':'');
  const css="shiprow"+(n>=7?" longq":"");
  return readonly?'<div class="'+css+'">'+body+'</div>':btn("ship",body,css+(from?" selected":""),'aria-label="'+x.name+'선 '+shiptype[x.type]+(s.cargo===i?" 화물":"")+' · '+coord(board,s.pos[i])+' · 항로 '+n+'개 '+[...s.q[i]].map(d=>arrows[d]).join(" ")+'" title="'+x.name+' · '+shiptype[x.type]+' · '+coord(board,s.pos[i])+'" data-val="'+i+'" aria-pressed="'+from+'"');
 }).join("")+'</div>';
}
function controls(board,s,rev,locked,below){
 if(!board.ships[ship])resetPick();
 const boat=board.ships[ship], powered=!!s.q[ship], area=board.rows.join(""),what=cell(board,s.pos[ship]);
 const adjacent=board.ships.map((_,i)=>i).filter(i=>near(board,s.pos[i],s.pos[ship]));
 const limit=i=>exchangeLimit(board,s,ship,i),partners=adjacent.filter(limit),market=partners.filter(i=>trades(board,s,ship,i).length);
 const docks=board.ships.map((_,i)=>i).filter(i=>i!==ship&&s.q[i]&&cell(board,s.pos[i])==="d");
 const opts=[];
 if(powered){
  opts.push([0,"일반 출항"]);
  if(partners.length)opts.push(["swap","항로 교환",partners]);
  if(market.length)opts.push(["trade","비대칭 교환",market]);
  if(boat.type==="tow"&&adjacent.length)opts.push(["tow","예인 출항",adjacent]);
  if(board.booking&&!s.booking&&partners.length)opts.push(["reserve","도선 예약",partners]);
  if(what==="d"&&docks.length)opts.push(["pilot","도선사 교대",docks]);
  if(area.includes("h")&&near(board,s.pos[ship],area.indexOf("h")))opts.push(["level",s.high?"수위 내리기":"수위 올리기"]);
  if(board.card&&!s[board.card])opts.push([board.card,names[board.card]]);
  if(what==="Y")opts.push(["extend","항로 추가",null,s.q[ship].length>=MAX_ROUTE]);
  if(what==="S")opts.push(["trim","첫 화살표 제거",null,s.q[ship].length<=MIN_ROUTE]);
 }
 const receivers=adjacent.filter(i=>what==="t"||cell(board,s.pos[i])==="t");
 if(receivers.length&&ship===s.cargo)opts.push(["transfer","환적",receivers]);
 const selected=opts.find(op=>op[0]===k&&!op[3])||opts[0];
 k=selected?.[0]??0;
 const list=selected?.[2];
 if(list&&!list.includes(other))other=list[0];
 const toggle=(t,v,content,label,active,off=false)=>btn(t,content,active?"on":"",'data-val="'+v+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+active+'" '+(off?"disabled":""));
 const target=list?'<div class="partner">'+list.map(i=>toggle("other",i,board.ships[i].name+'선',"상대 "+board.ships[i].name+"선",i===other)).join("")+'</div>':"";
 let picker="",same=false;
 if(k==="swap"||k==="reserve"){
  const cap=limit(other);
  units=Math.min(units,cap);
  const equal=n=>s.q[ship].slice(0,n)===s.q[other].slice(0,n);
  const counts=Array.from({length:cap},(_,j)=>j+1);
  if(k==="swap"&&equal(units))units=counts.find(n=>!equal(n))||units;
  same=k==="swap"&&equal(units);
  picker=counts.map(n=>toggle("units",n,n,"앞 "+n+"개 "+(k==="swap"?"교환":"예약"),units===n,k==="swap"&&equal(n))).join("");
 }else if(k==="trade"){
  const pairs=trades(board,s,ship,other);
  if(!pairs.some(a=>deal===a.give+":"+a.take))deal=pairs[0].give+":"+pairs[0].take;
  picker=pairs.map(({give,take})=>toggle("deal",give+":"+take,give+"⇄"+take,give+"개 주고 "+take+"개 받기",deal===give+":"+take)).join("");
 }else if(k==="extend"){
  picker=[..."URDL"].map(d=>toggle("direction",d,arrow(d),arrows[d]+" 추가",d===direction)).join("");
 }
 const isMove=k===0||k==="swap"||k==="trade"||k==="tow",label=isMove?boat.name+"선 출항":selected?.[1]+" 실행";
 const optLabel=op=>op[0]===0?glyph("sail"):op[0]==="swap"?glyph("swap")+(partners.length===1?limit(partners[0]):""):({trade:"무역",reserve:"예약",tow:"예인",pilot:"교대",extend:"＋",trim:"−"})[op[0]]||op[1];
 const stalled=!locked&&!choices(board,s,rev).length;
 const message=stalled?(route==="crew"?"전원 통과 시 출발 배치로 돌아가요.":"한 수 취소해 보세요."):same?"앞부분이 같아요.":!powered&&!selected?"밀기 · 예인":what==="Q"?"검역 중":"";
 return '<section class="panel controls">'+fleet(board,s,locked)+
 '<div class="actions">'+(!locked&&opts.length?'<div class="chips">'+opts.map(op=>toggle("option",op[0],optLabel(op),op[1],k===op[0],!!op[3])).join("")+'</div>'+target+(picker?'<div class="picker '+k+'">'+picker+'</div>':""):"")+
 (!locked&&message?'<p class="grounded">'+message+'</p>':"")+
 (selected&&!locked?btn("act",glyph("anchor")+'<b>'+(isMove?"출항":"실행")+'</b>',"launch",'aria-label="'+label+'" '+(same?"disabled":"")):"")+below+'</div></section>';
}

function map(board,s,g,trace,rev,can){
 HarborChart.draw($("chart"),{board,state:s,goal:g,trace,reverse:rev,selectedShip:can?ship:-1,title:board.name,selectShip:can?i=>{resetPick(i);draw()}:undefined});
}
function journal(board,history){
 let s=board.start;
 return history.length?'<ol class="log">'+history.map((a,i)=>{
  const r=step(board,s,a);s=r.state;
  return '<li><small>'+String(i+1).padStart(2,"0")+'</small><div>'+E(name(board,a))+'<div class="entry">'+[...r.trace.map(t=>board.ships[t.ship].name+" "+coord(board,t.from)+"→"+coord(board,t.to)),...r.events].join(" · ")+'</div></div></li>';
 }).join("")+'</ol>':'<p class="hint">출항하면 여기에 조작을 기록해요.</p>';
}
function daily(){
 const r=replay(b,ms),s=r.state,done=arrived(b,s),practice=route!=="daily",num=Number(route.slice(8));
 const best=read("best:"+vkey()),padded=i=>String(i).padStart(2,"0");
 const goal='<div class="mission"><b>'+glyph("flag")+coord(b,b.goal)+(s.pos[s.cargo]===b.goal?" ✓":"")+'</b>'+(b.task?'<span class="task">'+(s.met?"✓ ":"")+tasks[b.task]+(b.moor?' · '+b.ships[b.moor[0]].name+' '+coord(b,b.moor[1]):"")+'</span>':"")+'<b class="counter" title="현재 / 최단">'+ms.length+' <small>/ '+b.par+'</small></b></div>';
 const foot='<div class="under">'+tool("undo","한 수 취소","undo",!ms.length)+tool("redo","다시 실행","redo",!redos.length)+tool("reset","처음부터","reset",!ms.length)+tool("history","전체 기록")+'</div>';
 const panel=done?'<section class="panel"><h2>'+icon("anchor")+(ms.length===b.par?"최단 항로 달성":"정박 완료")+'</h2><p>'+ms.length+'조작 · '+score(ms)+'점</p>'+btn("result","항해 기록 · 공유","primary wide")+foot+(practice&&num<pack.practice.length?'<a class="nextPractice" href="#practice'+(num+1)+'">다음 연습 · '+pack.practice[num].name+' →</a>':"")+'</section>':controls(b,s,false,false,foot);
 const oldValue=v=>route+"?day="+day+"&v="+v;
 const options=[["daily",version!==3||practice?"오늘의 문제":b.name],...pack.practice.map((p,i)=>{
  const n="practice"+(i+1),best=read("practice:"+p.id);
  return [n,(best?(best===p.par?"★ ":"✓ "):"")+"연습 "+padded(i+1)+" · "+p.name];
 })];
 for(const [v,prior] of [[2,second],[1,previous]])if(prior&&(v===version||read("moves:"+route+"/"+day+"/"+prior.id,[]).length))options.push([oldValue(v),"이전 v"+v+" · "+prior.name]);
 return '<div class="bar"><select aria-label="항해 선택" id="mode">'+options.map(([v,t])=>'<option value="'+v+'" '+((version!==3?oldValue(version):route)===v?"selected":"")+'>'+t+'</option>').join("")+'</select></div><div class="gamegrid"><div class="mapcol">'+chartBox(b,feedback(b,s,r.last,false))+'</div>'+goal+'<div class="console">'+panel+'</div></div>';
}
const score=path=>Math.max(1,100-(path.length-b.par)*5);
function appHTML(h){$("atlas").className=(route==="crew"?"crew":route==="design"?"study":"solo")+(h.includes('id="chart"')?" playing":"");$("atlas").innerHTML=nav()+'<main>'+h+'</main><dialog id="dialog"></dialog><div id="notice" role="status" hidden></div>';}
function draw(){
 const retainedCard=route==="crew"?$("tide")?.value:null;
 if(route==="design")appHTML(design(studies,theme,frame));
 else if(route==="crew"){appHTML(crew());const m=mview();if($("chart")&&m){const g=m.publicGoals[focusGoal(m)];map(m.board,m.state,g??null,m.trace,reversal(m),m.phase==="play"&&m.turn===m.seat&&m.moves.length<2);if($("sealform"))readback();}}
 else {appHTML(daily());const r=replay(b,ms);map(b,r.state,b.goal,r.last?.trace||[],false,!arrived(b,r.state));}
 if(retainedCard&&$("tide"))$("tide").value=retainedCard;
 if(modal)dialog();
 if($("atlas").classList.contains("playing") && !$("atlas").querySelector(".controls")&&route!=="crew")$("atlas").classList.add("won");
 if(!document.querySelector(".spray")){
 const foam=document.createElement("div");foam.className="spray";foam.setAttribute("aria-hidden","true");
 foam.innerHTML=Array.from({length:44},(_,i)=>'<i style="left:'+((i*47)%99)+'%;top:'+((i*31.5)%99)+'%;animation-delay:-'+(i*.3)+'s"></i>').join("");document.body.prepend(foam)
 }
}
async function api(body){const res=await fetch("/api/harbor",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});let r;try{r=await res.json()}catch{throw Error("방에 연결할 수 없어요.")}if(!res.ok)throw Error(r.error||"연결을 확인하세요.");return r;}
async function sync(){if(route!=="crew"||channel!=="online"||!room||busy||poll)return;poll=true;const {id,token}=room;try{const r=await api({op:"read",id,token});if(route==="crew"&&room?.id===id&&channel==="online"&&r.v>=room.v){const update=r.v!==room.v||error;room={...r,token};error="";save("room",room);if(update)draw();}}catch(err){if(route==="crew"&&channel==="online"&&room?.id===id&&!error){error=err.message;draw();}}finally{poll=false;}}
async function send(c){
 if(busy)return;try{if(channel==="local"){const copy=structuredClone(local);command(copy,localSeat(copy),c);local=copy;save("local",local);}else{busy=true;const {id,token,v}=room,r=await api({op:"play",id,token,v,c});room={...r,token};save("room",room);}
 if(c.type!=="move")pin=null;resetPick(c.action?.ship??0);modal=null;draw();}catch(err){notify(err.message);}finally{busy=false;}
}
function setup(){
 const modes=[["local","한 기기 교대"],["create","온라인 방 만들기"],["join","코드로 참가"]];
 const myName=E(authUser?.nickname||"");
 return '<div class="landing"><section class="intro"><div>'+HarborChart.motif("ship")+'</div><small class="kicker">CREW VOYAGE</small><h2>모두의 항로</h2><p>같은 배를 움직여 공개 목표를 완수하세요. 그 사이에 내 비밀 목표를 이루고, 상대가 어느 부두를 노리는지 추리하세요.</p><b>2~4명　·　6라운드</b></section><section class="panel"><h2>'+icon("crew")+'승선 준비</h2><div class="chips">'+modes.map(([v,t])=>btn("setup",t,mode===v?"on":"","data-val="+v)).join("")+'</div><form id="setupform">'+(mode==="join"?'<label>초대 코드<input name="code" placeholder="여섯 자리 코드" maxlength="6" required></label>':'<label>참가 인원<select id="size">'+[2,3,4].map(n=>'<option value="'+n+'" '+(size===n?"selected":"")+'>'+n+'명</option>').join("")+'</select></label>')+(mode==="join"?"":'<label>해도<select name="chart"><option value="-1">무작위 해도</option>'+charts.map((x,i)=>'<option value="'+i+'">'+E(x.name)+'</option>').join("")+'</select></label>')+(mode==="local"?Array.from({length:size},(_,i)=>'<label>항해사 '+(i+1)+'<input name="p'+i+'" value="'+E(i===0&&authUser?.nickname?authUser.nickname:"항해사 "+(i+1))+'" required maxlength="16"></label>').join(""):'<label>내 이름<input name="name" value="'+myName+'" maxlength="16" required></label>')+'<p class="hint">'+(mode==="local"?"차례마다 화면을 가리고 기기를 넘겨요.":"각 참가자가 이 사이트에 접근할 수 있어야 해요.")+'</p><button class="primary">'+(mode==="join"?"참가하기":mode==="create"?"초대 방 만들기":"승선하기")+'</button></form>'+(read("local")?btn("resume","교대 항해 이어하기","link","data-val=local"):"")+(read("room")?btn("resume","온라인 방 이어하기","link","data-val=online"):"")+'</section></div>';
}
async function submitSetup(f){
 if(busy)return;const d=new FormData(f),chart=Number(d.get("chart"));pin=null;error="";
 if(mode==="local"){const names=Array.from({length:size},(_,i)=>String(d.get("p"+i)).trim()||"항해사 "+(i+1));local=match(charts[chart]||charts[Math.floor(Math.random()*charts.length)],size,names,Math.floor(Math.random()*5));local.id=crypto.randomUUID();save("local",local);channel="local";}
 else{busy=true;f.querySelector("button").disabled=true;try{room=await api({op:mode,chart,n:size,id:d.get("code"),name:d.get("name")});save("room",room);channel="online";}catch(err){notify(err.message);return;}finally{busy=false;f.querySelector("button").disabled=false;}}
 gate="";save("channel",channel);draw();
}
const stamp=m=>[m.phase,m.round,m.seat].join(".");
const draft=m=>"words:"+(channel==="online"?room.id:local.id)+":"+m.seat;
function words(m){const possible=m.board.candidates.filter(g=>!m.publicGoals.some(p=>implies(p,g))),a=possible[(example+m.seat*7)%possible.length],others=possible.filter(g=>!implies(a,g)&&!implies(g,a));return [a,others[(example+m.seat)%others.length]].map(g=>label(m.board,g));}
function writing(m){if(m.ready[m.seat])return '<h2>봉인 완료</h2><p>다른 항해사를 기다리고 있어요. '+m.ready.filter(Boolean).length+' / '+m.n+'명 준비</p>';
 const eg=words(m),ds=read(draft(m),["",""]);return '<h2>나의 비밀 목표</h2><p>한 배의 정박 또는 두 배의 동시 정박을 문장으로 적으세요. 출발점에서 3~5조작 거리여야 해요.</p><form id="sealform">'+[0,1].map(j=>'<label>'+["첫 번째","두 번째"][j]+' 목표<input name="g'+j+'" placeholder="'+E(eg[j])+'" maxlength="100" required value="'+E(ds[j])+'"></label>').join("")+'<div id="readback" aria-live="polite"></div>'+btn("adopt","예시로 채우기","outline")+btn("example","다른 예시","link")+'<button class="primary">두 목표 봉인</button></form>';}
function readback(){const f=$("sealform");if(!f)return;const m=mview(),ds=[f.g0.value,f.g1.value];save(draft(m),ds);let msg=ds.map(t=>{try{return t.trim()?label(m.board,parse(m.board,t)):""}catch(err){return err.message}}).filter(Boolean);if(ds.every(x=>x.trim()))try{hidden(m.board,m.publicGoals,ds);msg.push("두 목표를 봉인할 수 있어요.");}catch(err){msg.push(err.message);} $("readback").textContent=msg.join("\n");}
function guessing(m){if(m.guessed)return "<h2>추리 접수 완료</h2><p>나머지 항해사의 제출을 기다리고 있어요.</p>";return '<h2>'+m.round+'라운드 추리</h2><p>상대의 비밀 목표 하나를 적으세요. 정답 +3점, 오답 −2점이에요.</p><form id="guessform"><label>상대 항해사<select name="target">'+m.names.map((n,i)=>i===m.seat?"":'<option value="'+i+'">'+E(n)+'</option>').join("")+'</select></label><label>추리한 목표<input name="text" required maxlength="100" placeholder="A선 B2 정박"></label><button class="primary">추리 봉인</button></form>'+btn("skip","추리 건너뛰기","link");}
function finalView(m){const f=m.final;return '<h2>항해 종료</h2><p>'+(f.winners.length?f.winners.map(i=>E(m.names[i])).join(", ")+(f.winners.length>1?" 공동 우승":" 우승"):"우승 조건 미달 · 공개 목표 "+m.publicDone.length+"/"+m.publicGoals.length+" 달성")+'</p>'+m.names.map((n,i)=>'<details><summary>'+E(n)+' · '+f.scores[i]+'점 · 비밀 '+f.hits[i].length+'/2</summary>'+f.goals[i].map((g,j)=>'<p>'+(f.hits[i].includes(j)?"✓ ":"○ ")+E(g)+'</p>').join("")+f.guesses[i].map(q=>'<p>추리 '+(q.hit?"+3":"−2")+' · '+E(m.names[q.target])+' · '+label(m.board,q.g)+'</p>').join("")+'</details>').join("")+btn("menu","새 항해","primary");}
function crew(){
 const head=mast("모두의 항로","함께 공개 목표를 이루고, 나만의 목적지를 찾아가세요.","ship","다인 항해 / CREW VOYAGE");
 if(!channel||channel==="local"&&!local||channel==="online"&&!room)return head+setup();
 const m=mview(),bar='<div class="bar"><b>'+(channel==="local"?"한 기기 교대":"온라인 · "+E(room.id))+'</b>'+btn("menu","승선 메뉴","link")+'</div>'+(error?'<p role="status">'+E(error)+'</p>':'');
 if(!m)return head+bar+'<section class="panel cover"><h2>승선 대기</h2><p>같은 사이트에 접속한 친구에게 이 코드를 알려주세요.</p><h1>'+E(room.id)+'</h1>'+btn("invite","코드 복사","outline")+'<p>'+room.names.map(E).join(" · ")+' ('+room.names.length+'/'+room.size+'명)</p></section>';
 if(channel==="local"&&m.phase!=="finish"&&gate!==stamp(m))return head+bar+'<section class="panel cover">'+icon("anchor")+'<h2>'+E(m.names[m.seat])+'에게 기기를 넘겨주세요</h2><p>'+(m.phase==="writing"?"비밀 목표 작성":m.phase==="guess"?"상대 목표 추리":m.round+"라운드 · 항해 지시")+'</p>'+btn("reveal","열기","primary")+'</section>';
 const active=m.phase==="play"&&m.turn===m.seat,rev=reversal(m);
 const foot='<div class="end">'+(m.canCard?'<label>반전 카드 <select id="tide"><option value="">보관하기</option>'+(m.board.rows.some(x=>/[<>^vo]/.test(x))?'<option value="flow">해류 반전</option>':"")+(m.board.rows.some(x=>/[lr]/.test(x))?'<option value="turn">회두장 반전</option>':"")+'</select></label>':'')+btn("end",m.moves.length?"차례 마치기":"차례 넘기기","outline wide")+'</div>';
 const panel=active?controls(m.board,m.state,rev,m.moves.length>=2,foot):'<section class="panel">'+(m.phase==="writing"?writing(m):m.phase==="guess"?guessing(m):m.phase==="finish"?finalView(m):'<h2>'+E(m.names[m.turn])+' 항해 중</h2>')+'</section>';
 const personal=m.phase==="play"?'<div class="panel row pocket"><span>'+E(m.names[m.seat])+' · '+m.score+'점 · 반전 카드 '+Number(m.card)+'장</span>'+btn("private","내 목표","outline")+'</div>':'';
 const focused=focusGoal(m);
 const goals='<div class="mission"><small>'+glyph("flag")+m.publicDone.length+'/'+m.publicGoals.length+'</small>'+m.publicGoals.map((g,i)=>btn("pin",(m.publicDone.includes(i)?"✓ ":implies(m.state.pos,g)?"◉ ":"○ ")+label(m.board,g).replaceAll("선 "," ").replaceAll(" 정박",""),"pin"+(focused===i?" picked":""),'data-val="'+i+'" aria-pressed="'+(i===focused)+'"')).join("")+(m.board.task?'<p class="task">'+(m.state.met?"✓ 특수 임무 완료":"최초 달성 +2점")+' · '+tasks[m.board.task]+'</p>':"")+'</div>';
 return head+bar+'<div class="turnbar"><b>'+({play:m.round+"/6라운드 · "+E(m.names[m.turn])+" 차례",writing:"비밀 목표 작성",finish:"최종 기록",guess:"상대 목표 추리"}[m.phase])+'</b><span>'+(rev?(rev==="turn"?"회두장 반전":"해류 반전"):"")+(m.phase==="play"?" · "+m.moves.length+"/2조작":"")+'</span></div><div class="gamegrid"><div class="mapcol">'+chartBox(m.board,feedback(m.board,m.state,m,rev)+personal+btn("crewlog","공개 항해 일지","link"))+'</div>'+goals+'<div class="console">'+(active?"":'<section class="panel spectator"><h2>공용 선박</h2>'+fleet(m.board,m.state,true)+'</section>')+panel+'</div></div>';
}
function focusGoal(m){return pin!==null&&m.publicGoals[pin]?pin:m.publicGoals.findIndex((_,i)=>!m.publicDone.includes(i))}
function legend(board,s,rev){
 const parts={};
 for(const [i,ch] of [...board.rows.join("")].entries()){
  const code=tileCode(ch);
  if(tileInfo[code])(parts[code]??=[]).push(coord(board,i));
 }
 if(board.booking)parts.booking=[];
 if(board.card)parts[board.card]=[];
 return '<div class="signal">'+chartStatus(board,s,rev)+'</div><dl><dt>등대 · 목적 부두</dt><dd>화물을 싣고 정박하세요. 다인전에서는 선택한 공개 목표의 각 부두에 배 이름이 표시돼요.</dd>'+
 Object.entries(parts).map(([id,cells])=>'<dt>'+HarborChart.badge(id)+tileInfo[id][0]+'　'+cells.join(" · ")+'</dt><dd>'+tileInfo[id][1]+'</dd>').join("")+
 '<dt>항로 교환</dt><dd>상하좌우로 붙은 두 자력선의 앞부분을 교환해요. '+(board.rules===3?'두 길이의 합을 4로 나눈 몫까지, 양쪽에 기존 화살표를 최소 하나씩 남겨요.':'이전 해도에서는 1~2개씩 교환해요.')+' 고른 배가 곧바로 출항하며 1조작을 써요.</dd><dt>선박</dt><dd>일반선과 대형선은 첫 화살표로 한 칸 이동해요. 밀배는 앞배를 빈 칸으로 밀고, 예인선은 예인 출항으로 바로 뒤의 배를 끌어요. 부선은 자력으로 출항할 수 없어요. 밀리거나 끌린 배도 복제 부표를 제외한 도착 칸의 효과를 받아요.</dd><dt>닫힌 수문과 섬</dt><dd>진입할 수 없어요. 배가 있는 칸의 문이 닫혀도 나올 수 있어요.</dd></dl>';
}
const newRules='<h3>항로 길이와 교환</h3><p>처음에 밀배는 3~5개, 일반선은 4~7개, 예인선은 5~8개, 대형선은 8~9개예요. 항해 중에는 자력선마다 2~10개를 유지해요. 부선은 항상 0개예요.</p><p>기본 교환은 두 길이의 합을 4로 나눈 몫까지예요. 각 배에 자기 화살표를 하나 이상 남겨야 해요. 4와 4는 최대 2개, 4와 8은 3개, 3과 9는 2개예요. 둘 다 같은 개수를 주고받아요.</p><p>교환을 누르고 상대 배와 수량을 고르세요. 무역항의 1⇄3은 선택한 배가 1개를 주고 3개를 받는다는 뜻이에요. 교환 후 첫 이동이 막히면 교환도 취소돼요.</p><dl>'+['T','W','Y','S','C','Q','booking','d'].map(key=>'<dt>'+HarborChart.badge(key)+tileInfo[key][0]+'</dt><dd>'+tileInfo[key][1]+'</dd>').join('')+'</dl>';
const rules='<h3>오늘의 항로</h3><ol><li>화물을 실은 배를 깃발 부두로 보내세요. 별은 화물, 깃발은 목적지예요. 숫자는 각 배의 현재 항로 길이예요.</li><li>일반 출항은 첫 화살표로 한 칸 이동하고, 쓴 화살표를 뒤로 보내요.</li><li>상하좌우로 붙은 자력선 두 척은 서로 다른 앞부분을 순서대로 교환해요. 선택한 배가 받은 첫 화살표로 즉시 출항해요. 교환과 출항을 합쳐 1조작이에요.</li><li>해류에 들어가면 한 칸 더 이동해요. 순환 항로는 소모하지 않고, 섬이나 배에 막히면 멈춰요.</li></ol><p>어느 배로든 특수 임무를 한 번 달성하고 화물이 부두에 있으면 성공이에요. 정박 조건이 있으면 지정된 배도 해당 칸에 있어야 해요. 나침반에서 현재 장치의 규칙을 볼 수 있어요. 예인 출항, 수위 조절, 예약, 교대, 환적, 1인전 반전은 각 1조작이에요. 한국 시간 자정마다 32개 일일 해도를 순환해요. 연습 15~21에서 길이가 바뀌는 항로와 특수 타일을 익힐 수 있어요. 최단 해법은 100점, 추가 조작마다 5점씩 줄어 최저 1점이에요. 진행과 최고 기록은 이 기기에 저장해요.</p><h3>모두의 항로</h3><ol><li>2~4명이 공용 선박을 운항해요. 공개 목표는 2·3인 3개, 4인 4개예요. 각자 비밀 목표 2개를 직접 적고 판정 문장을 확인해 봉인해요.</li><li>6라운드 동안 각자 한 차례에 0~2조작을 해요. 내 차례 시작 때 성립하지 않았던 목표가 차례 종료 때 성립하면 처음 한 번 달성해요.</li><li>공개·개인 목표마다 3점. 한 목표라도 해당 차례 시작 상태에서 최단으로 달성하면 효율 1점과, 목표 달성 시 반전 카드 1장(보유 한도 1장)을 받아요.</li><li>특수 임무를 처음 달성한 사람은 2점을 받아요. 전원이 연속으로 조작 없이 통과하면 공개 목표 기록을 유지하고 배와 장치가 출발 배치로 돌아가요.</li><li>해류 또는 회두장 반전은 차례 종료 때 선택해 다음 사람부터 내 다음 차례 종료까지 적용해요. 카드 효과는 겹치지 않아요. 기본 규칙 최단 수순 중 깨지는 수순이 있고 내가 실행한 수순은 양쪽에서 성공하면 방어 2점이에요. 이때 효율은 양방향 성공 수순끼리 비교해요. 효율·방어는 각각 차례당 한 번이에요.</li><li>3·5라운드 뒤 상대의 비밀 목표 하나를 주관식으로 추리하거나 건너뛰세요. 정답 +3점, 오답 −2점은 마지막에 공개해요.</li><li>공개 목표를 전부 달성해야 개인 우승자가 나와요. 비밀 목표를 하나 이상 이룬 참가자 중 총점, 비밀 달성 수 순으로 판정해요. 그래도 같으면 공동 우승이에요.</li></ol>';
function openDialog(t){modal=t;if(t==="result"){shared=null;index=ms.length;spoiler=false;}dialog();}
function dialog(){
 const d=$("dialog"),m=route==="crew"?mview():null;let title="",body="";
 if(modal==="rules"){title="게임 방법";body='<a class="manual" href="/harbor/PLAY-Rulebook.pdf" target="_blank">PDF 규칙서</a>'+((m?.board||(route==="crew"?null:b))?.rules===3||route==="crew"&&!m?newRules:'<p>이전 해도에서는 기존 화살표 길이와 앞 1~2개 교환 규칙을 사용해요.</p>')+rules+'<p><a href="#study">UI 시안</a></p>';}
 if(modal==="account"&&authUser){
  const avatar=authUser.avatarUrl?'<img class="account-avatar" src="'+E(authUser.avatarUrl)+'" alt="" referrerpolicy="no-referrer">':'<i class="account-initial">'+E((authUser.nickname||"P").slice(0,1))+'</i>';
  title=authUser.nicknameSet?"내 계정":"닉네임 설정";
  body='<div class="account-box"><div class="account-head">'+avatar+'<div><b>'+E(authUser.nickname)+'</b><small>'+E(authUser.email)+'</small></div></div>'+(!authUser.nicknameSet?'<p class="hint">PLAY와 항로에서 함께 사용할 닉네임을 정해 주세요.</p>':"")+'<form id="nickform"><label>닉네임 (1~12자)<input name="nickname" value="'+E(authUser.nickname)+'" maxlength="12" required autocomplete="nickname"></label>'+(authError?'<p class="account-error" role="alert">'+E(authError)+'</p>':"")+'<button class="primary wide" '+(authBusy?"disabled":"")+'>'+(authBusy?"저장 중…":"닉네임 저장")+'</button></form>'+btn("logout","로그아웃","outline wide",'style="margin-top:10px" '+(authBusy?"disabled":""))+'</div>';
 }
 if(modal==="tiles"){title="해도 기호";body=m?legend(m.board,m.state,reversal(m)):legend(b,replay(b,ms).state,false);}
 if(modal==="history"){title=b.name;body='<p>'+dateText(day)+' · 최고 '+(read("best:"+vkey())||"–")+'수</p>'+journal(b,ms);}
 if(modal==="crewlog"){title="공개 항해 일지";body=m.log.length?m.log.map(l=>'<p><b>'+l.round+'R · '+E(m.names[l.i])+'</b>　'+(l.moves.map(E).join(" / ")||"조작 없이 통과")+(l.bonus?" · 특수 임무 +2":"")+(l.reset?" · 출발 배치 복귀":"")+(l.pub.length?' · 공개 목표 달성':'')+'</p>').join(""):'<p>아직 마친 차례가 없어요.</p>';}
 if(modal==="private"){title="나의 비밀 목표";body=m.myRaw.map((s,i)=>'<p>'+(m.myHits.includes(i)?"✓ ":"○ ")+E(s)+'</p>').join("");}
 if(modal==="reset"){title="출발 배치로 돌아갈까요?";body='<p>현재 조작을 초기화해요. 최고 기록은 보관해요.</p>'+btn("confirmreset","다시 시작","primary");}
 if(modal==="menu"){title="승선 메뉴로 돌아갈까요?";body='<p>진행 중인 항해는 같은 기기에서 이어갈 수 있어요. 같은 방식으로 새 항해를 시작하면 이어하기 기록이 교체돼요.</p>'+btn("confirmmenu","승선 메뉴 열기","primary");}
 if(modal==="result"||modal==="replay"){
  const path=shared||ms;title=shared?"공유받은 항로":"항해 기록";
  body='<div class="result"><span>'+icon("anchor")+'</span><h2>'+E(b.name)+' 정박 완료</h2><p>'+path.length+'조작 · '+score(path)+'점</p></div>'+(!shared?'<div class="chips">'+btn("hide","결과만",!spoiler?"on":"")+btn("show","풀이 공개",spoiler?"on":"")+'</div>':'')+(spoiler?'<div id="recordmap"></div><div class="row">'+btn("prev","이전 수","outline",index===0?"disabled":"")+'<b>'+index+' / '+path.length+'</b>'+btn("next","다음 수","outline",index===path.length?"disabled":"")+'</div><p>'+(index?E(name(b,path[index-1])):"출발 배치")+'</p>':'<p>해도 이름과 조작 수, 점수만 공유해요.</p>')+(!shared?btn("copy","공유 텍스트 복사","primary")+" "+btn("png","그림 저장","outline"):"");
  if(!shared&&route.startsWith("practice")&&Number(route.slice(8))<pack.practice.length){
   const n=Number(route.slice(8));
   body+='<a class="nextPractice" href="#practice'+(n+1)+'">다음 연습 · '+pack.practice[n].name+' →</a>';
  }
 }
 d.innerHTML='<header class="row"><h2>'+title+'</h2>'+btn("close","✕","link",'aria-label="닫기"')+'</header><article>'+body+'</article>';if(!d.open)d.showModal();d.oncancel=()=>{modal=null;};d.onclick=ev=>{if(ev.target===d){modal=null;d.close();}};
 if($("recordmap")){const r=replay(b,(shared||ms).slice(0,index));HarborChart.draw($("recordmap"),{board:b,state:r.state,goal:b.goal,trace:r.trace,selectedShip:-1,title:b.name});}
}
async function copy(text){try{await navigator.clipboard.writeText(text);notify("복사했어요.");}catch{const f=document.createElement("textarea");f.readOnly=true;f.value=text;($("dialog")?.open?$("dialog").querySelector("article"):$("atlas")).append(f);f.focus();f.select();}}
async function png(){
 const c=document.createElement("canvas");c.width=900;c.height=spoiler?1150:410;
 const g=c.getContext("2d");g.fillStyle="#f7f5ea";g.fillRect(0,0,c.width,c.height);g.fillStyle="#224d46";g.font="bold 46px sans-serif";g.fillText(b.name+" · 정박 완료",45,98,805);g.font="28px sans-serif";g.fillText(day+"　"+ms.length+"조작　"+score(ms)+"점",45,170);
 if(spoiler){const temp=document.createElement("div"),r=replay(b,ms);HarborChart.draw(temp,{board:b,state:r.state,goal:b.goal,trace:r.trace,selectedShip:-1,title:b.name});const svg=temp.querySelector("svg");svg.setAttribute("width","810");svg.setAttribute("height","850");const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}));try{const img=new Image();img.src=url;await img.decode();g.drawImage(img,45,200,810,850);}finally{URL.revokeObjectURL(url)}g.fillText("풀이 공개 · 출항은 실선, 해류는 점선",45,1110);}else g.fillText("오늘의 항로  /  PLAY",45,315);
 const a=document.createElement("a");a.href=c.toDataURL("image/png");a.download="항해기록-"+day+".png";a.click();
}
function shareText(){const q=new URLSearchParams({day,v:version});if(spoiler)q.set("path",btoa(JSON.stringify(ms)));return ["항로 · "+day+" · "+b.name,ms.length+"조작 · "+score(ms)+"점",...(spoiler?["[풀이 공개]",...ms.map((a,i)=>(i+1)+". "+name(b,a))]:[]),location.origin+location.pathname+"#"+route+"?"+q].join("\n");}
async function click(ev){
 const el=ev.target.closest("[data-do]");if(!el)return;const t=el.dataset.do,val=el.dataset.val;
 if(t==="sound"){sound=!sound;save("audio",sound);ring();el.innerHTML=glyph(sound?"sound":"mute");el.title="소리 "+(sound?"끄기":"켜기");el.setAttribute("aria-label",el.title);return}
 if(t!=="act")ring(420,.1);
 if(["rules","tiles","history","crewlog","result","private","reset","menu","account"].includes(t)){authError="";openDialog(t);return;}
 if(t==="logout"){if(authBusy)return;authBusy=true;dialog();try{await fetch("/api/auth/logout",{method:"POST",cache:"no-store"});authUser=null;modal=null;$("dialog")?.close();draw();notify("로그아웃했어요.");}catch{authError="로그아웃하지 못했어요.";dialog();}finally{authBusy=false;}return;}
 if(t==="close"){modal=null;$("dialog").close();return;}
 if(t==="confirmmenu"){error="";pin=null;channel=null;save("channel",null);modal=null;draw();return;}
 if(t==="ship"){resetPick(Number(val));draw();return;}
 if(t==="option"){k=val==="0"?0:val;units=1;draw();return;}
 if(t==="other"){other=Number(val);units=1;draw();return;}
 if(t==="units"){units=Number(val);draw();return;}
 if(t==="deal"){deal=val;draw();return;}
 if(t==="direction"){direction=val;draw();return;}
 if(t==="pin"){
  pin=Number(val);
  const form=$("guessform"),text=form?.elements.text.value,target=form?.elements.target.value,card=$("tide")?.value;
  draw();
  if(form&&$("guessform")){$("guessform").elements.text.value=text;$("guessform").elements.target.value=target}
  if(card&&$("tide"))$("tide").value=card;
  return;
 }
 if(t==="adopt"){const f=$("sealform");f.g0.value=f.g0.placeholder;f.g1.value=f.g1.placeholder;readback();return;}
 if(t==="act"||t==="redo"){
  const m=route==="crew"?mview():null,board=m?m.board:b,old=m?m.state:replay(b,ms).state;
  const a=t==="redo"?redos.at(-1):action(board,old);
  const r=step(board,old,a,m?reversal(m):false);
  if(!r){ring(125,.3);$("chart")?.animate([{transform:"translateX(-4px)"},{transform:"translateX(5px)"},{transform:"translateX(0)"}],{duration:170});notify(a?.type==="tow"?"진행 방향 바로 뒤에 있는 배만 예인할 수 있어요.":a?.k&&old.q[a.ship].slice(0,a.k)===old.q[a.other]?.slice(0,a.k)?"선택한 앞부분이 같아서 교환할 수 없어요.":"길이 막혀 있어요. 섬, 해도 경계, 다른 배와 수문을 확인하세요.");return;}
  ring(297,.24);ring(503,.25,.13);
  if(m){await send({type:"move",action:a});return;}
  if(arrived(b,old))return;
  if(t==="redo")redos.pop();else redos=[];
  ms.push(a);save("moves:"+vkey(),ms);resetPick(a.ship);
  if(arrived(b,r.state)){
   save("best:"+vkey(),Math.min(ms.length,read("best:"+vkey(),ms.length)));
   if(route!=="daily")save("practice:"+b.id,Math.min(ms.length,read("practice:"+b.id,ms.length)));
   index=ms.length;spoiler=false;[523,659,784,1047].forEach((f,i)=>ring(f,.45,.4+.11*i));
  }
  draw();
  if(arrived(b,r.state)&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
   const vessel=document.querySelector('#chart [data-vessel="'+r.state.cargo+'"]');
   const panel=document.querySelector('.won .console>.panel');
   if(panel)panel.animate([{opacity:0,translate:"0 18px"},{opacity:1,translate:"0 0"}],{duration:390,delay:320,fill:'backwards',easing:'ease-out'});
   if(vessel){
    for(let i=0;i<20;i++){
     const dot=document.createElementNS('http://www.w3.org/2000/svg','path');
     dot.setAttribute('d','M0 -4 1 -1 3 0 1 1 0 4 -1 1 -3 0 -1 -1Z');
     dot.setAttribute('fill',['#fff','#ffdb5c','#95ffef'][i%3]);
     dot.style.pointerEvents='none';vessel.appendChild(dot);
     const x=Math.sin(i*2.4),y=Math.cos(i*2.4),d=34+i%5*5;
     const anim=dot.animate([{transform:'scale(0)',opacity:0},{transform:'translate('+20*x+'px,'+20*y+'px)',opacity:1,offset:.28},{transform:'translate('+d*x+'px,'+(d*y-14)+'px) rotate(90deg)',opacity:0}],{duration:740,delay:350+i*11,fill:'both',easing:'ease-out'});
     anim.onfinish=()=>dot.remove();
    }
   }
  }
  return;
 }
 if(t==="undo"||t==="confirmreset"){
  if(t==="undo"&&ms.length){redos.push(ms.pop());resetPick(redos.at(-1).ship)}
  else {ms=[];redos=[];resetPick()}
  save("moves:"+vkey(),ms);modal=null;draw();return;
 }
 if(t==="prev"||t==="next"){index+=t==="prev"?-1:1;dialog();return;}
 if(t==="show"||t==="hide"){spoiler=t==="show";dialog();return;}
 if(t==="copy"){await copy(shareText());return;}
 if(t==="png"){try{await png();}catch{notify("그림을 저장하지 못했어요. 공유 텍스트를 복사할 수 있어요.");}return;}
 if(t==="pick"||t==="frame"){if(t==="pick")theme=val;else frame=Number(val);draw();return;}
 if(t==="setup"){mode=val;draw();return;}
 if(t==="resume"){pin=null;error="";channel=val;local=read("local");room=read("room");save("channel",channel);gate="";draw();sync();return;}
 if(t==="reveal"){gate=stamp(mview());draw();return;}
 if(t==="invite"){await copy(room.id);return;}
 if(t==="end"){await send({type:"end",reverse:$("tide")?.value||false});return;}
 if(t==="skip"){await send({type:"guess",skip:true});return;}
 if(t==="example"){example++;const eg=words(mview());const f=$("sealform");f.g0.placeholder=eg[0];f.g1.placeholder=eg[1];}
}
async function saveNickname(f){
 if(authBusy||!authUser)return;
 const val=String(new FormData(f).get("nickname")??"").trim();
 authBusy=true;authError="";dialog();
 try{
  const res=await fetch("/api/auth/me",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:val}),cache:"no-store"});
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data?.user)throw Error(data?.error||"닉네임을 저장하지 못했어요.");
  authUser=data.user;try{localStorage.setItem("pieceroom13:nickname",authUser.nickname);}catch{}
  modal=null;$("dialog")?.close();draw();notify("닉네임을 저장했어요.");
 }catch(err){authError=err instanceof Error?err.message:"닉네임을 저장하지 못했어요.";dialog();}
 finally{authBusy=false;}
}
export async function start(){
 const root=$("atlas");if(root.dataset.started)return;
 const [p,c,st,op,sp,me]=await Promise.all([
  ...["puzzles","multi","designs","legacy","v2"].map(async n=>{const r=await fetch("/harbor/"+n+".json");if(!r.ok)throw Error(n);return r.json()}),
  fetch("/api/auth/me",{cache:"no-store"}).then(r=>r.ok?r.json():null).catch(()=>null),
 ]);
 [pack,charts,studies,oldPack,secondPack]=[p,c,st,op,sp];
 authUser=me?.user??null;oauthConfigured=Boolean(me?.oauthConfigured);
 if(authUser?.nickname){try{localStorage.setItem("pieceroom13:nickname",authUser.nickname);}catch{}}
 root.dataset.started="1";
 root.addEventListener("click",click);root.addEventListener("submit",ev=>{ev.preventDefault();const f=ev.target,d=new FormData(f);if(f.id==="setupform")submitSetup(f);if(f.id==="sealform")send({type:"seal",words:[d.get("g0"),d.get("g1")]});if(f.id==="guessform")send({type:"guess",target:Number(d.get("target")),text:d.get("text")});if(f.id==="nickform")saveNickname(f);});
 root.addEventListener("input",ev=>{if(ev.target.form?.id==="sealform")readback();});
 root.addEventListener("change",ev=>{const t=ev.target;if(t.id==="mode")location.hash=t.value;if(t.id==="size"){size=Number(t.value);draw();}});
 window.addEventListener("hashchange",routing);routing();
 const spUrl=new URLSearchParams(location.search),ae=spUrl.get("auth_error");
 if(ae){notify(authErrorMsg(ae));spUrl.delete("auth_error");const qs=spUrl.toString();history.replaceState(history.state,"",location.pathname+(qs?"?"+qs:"")+location.hash);}
 else if(authUser&&!authUser.nicknameSet&&!nickPrompted){nickPrompted=true;openDialog("account");}
 setInterval(()=>{if(document.hidden)return;if(route==="crew")sync();if(route==="daily"&&!location.hash.includes("day=")&&day!==dateNow())routing();},2500);
}

