export const arrows = {U:"↑", R:"→", D:"↓", L:"←"};
const directions="URDL", current={"^":"U",">":"R",v:"D","<":"L",o:"R"};
const rotate=(d,k)=>directions[(directions.indexOf(d)+k)%4];
export const coord=(b,p)=>String.fromCharCode(65+p%b.rows[0].length)+(1+Math.floor(p/b.rows[0].length));
export const cell=(b,p)=>b.rows[Math.floor(p/b.rows[0].length)]?.[p%b.rows[0].length];
export function near(b,p,t){
 const w=b.rows[0].length;
 return Math.abs(p%w-t%w)+Math.abs(Math.floor(p/w)-Math.floor(t/w))===1;
}
export const tasks={
 trade:"비대칭 교환",extend:"화살표 추가",trim:"첫 화살표 제거",copy:"화살표 복제",wide:"대형 부두에서 기본 한도 넘기기",release:"검역소 탈출",long:"3개 이상 교환",
 push:"배 밀기",tow:"다른 배 예인",current:"해류로 이동",transfer:"화물 환적",turn:"회두장 이용",h:"갑문 통과",
 g:"압력판 수문 통과",m:"남쪽 수문 통과",pilot:"도선사 교대",booked:"예약 교환 발동",observe:"부표로 역류 조건 확인",
 flip:"반전 해류 타기",spin:"반전 회두장 이용",barge:"부선 이동"
};
export const names={extend:"조선소",trim:"폐선장",trade:"무역항",transfer:"환적",pilot:"도선사 교대",level:"갑문 수위 조절",tow:"예인 출항",flip:"해류 반전",spin:"회두장 반전",reserve:"도선 예약"};
export function name(b,a){
 if(a.type==="trade")return b.ships[a.ship].name+"선 "+a.give+"개 ⇄ "+b.ships[a.other].name+"선 "+a.take+"개 · 출항";
 if(a.type==="extend")return b.ships[a.ship].name+"선 · "+arrows[a.dir]+" 추가";
 if(a.type==="trim")return b.ships[a.ship].name+"선 · 첫 화살표 제거";
 const pair=b.ships[a.ship].name+"선"+(["pilot","reserve"].includes(a.type)?" · "+b.ships[a.other].name+"선 ":" ");
 if(a.type==="transfer")return b.ships[a.ship].name+" → "+b.ships[a.other].name+" 환적";
 if(a.type==="tow")return b.ships[a.ship].name+"선이 "+b.ships[a.other].name+"선 예인";
 return pair+(a.type?names[a.type]+(a.type==="reserve"?" "+a.k+"개":""):a.k?"앞 "+a.k+"개 교환 후 출항":"일반 출항");
}
export const pressed=(b,s)=>s.pos.some(p=>cell(b,p)==="p");
export const passable=(b,s,ch)=>!!ch&&ch!=="#"&&(ch!=="g"||pressed(b,s))&&(ch!=="h"||s.high)&&(ch!=="m"||s.south)&&(ch!=="n"||!s.south);
// Only new charts opt in. Archived replays and in-progress rooms keep their original rules.
export const routeRanges={normal:[4,7],tug:[3,5],tow:[5,8],liner:[8,9],barge:[0,0]};
export const MIN_ROUTE=2,MAX_ROUTE=10;
export const baseLimit=(a,b)=>Math.max(0,Math.min(a-1,b-1,Math.floor((a+b)/4)));
function pairTiles(b,s,i,j){
 if(!s.q[i]||!s.q[j]||!Number.isInteger(i)||!Number.isInteger(j)||!near(b,s.pos[i],s.pos[j]))return "";
 return cell(b,s.pos[i])+cell(b,s.pos[j]);
}
export function exchangeLimit(b,s,i,j){
 const tiles=pairTiles(b,s,i,j);
 if(!tiles)return 0;
 if(b.rules!==3)return 2;
 if(tiles.includes("Q"))return 0;
 const a=s.q[i].length,c=s.q[j].length;
 return tiles.includes("W")?Math.min(a,c):baseLimit(a,c);
}
export function trades(b,s,i,j){
 if(b.rules!==3)return [];
 const tiles=pairTiles(b,s,i,j);
 if(!tiles.includes("T")||tiles.includes("Q"))return [];
 const a=s.q[i].length,c=s.q[j].length,out=[];
 for(let give=1;give<=Math.min(3,a);give++)for(let take=1;take<=Math.min(3,c);take++){
  const x=a-give+take,y=c-take+give;
  if(give!==take&&Math.min(x,y)>=MIN_ROUTE&&Math.max(x,y)<=MAX_ROUTE)
   out.push({type:"trade",ship:i,other:j,give,take});
 }
 return out;
}
function swap(q,i,j,k,take=k){
 const a=q[i],d=q[j];
 q[i]=d.slice(0,take)+a.slice(k);
 q[j]=a.slice(0,k)+d.slice(take);
}
// Each operation is atomic. Never consume an arrow on a failed attempt.
export function step(b,old,a,rev=false){
 if(!a||typeof a!=="object")return;
 const {ship:i,other:j,k,type}=a;
 if(!Number.isInteger(i)||!b.ships[i])return;
 const s={...old,pos:[...old.pos],q:[...old.q]}, trace=[],events=[], result={state:s,trace,events};
 const at=n=>cell(b,s.pos[n]),adjacent=Number.isInteger(j)&&!!b.ships[j]&&near(b,s.pos[i],s.pos[j]);
 const mark=(id,msg)=>{if(b.task===id)s.met=true;if(msg)events.push(msg)};
 const w=b.rows[0].length;
 function go(p,d){
  const t=p+({U:-w,R:1,D:w,L:-1}[d]??Infinity);
  return near(b,p,t)&&passable(b,s,cell(b,t))?t:-1;
 }
 if(type==="transfer"){
  if(!adjacent||s.cargo!==i||!(at(i)==="t"||at(j)==="t"))return;
  s.cargo=j; mark("transfer","화물 인수 · "+b.ships[j].name+"선");return result;
 }
 if(!s.q[i])return;
 if(type==="extend"||type==="trim"){
  if(b.rules!==3)return;
  if(type==="extend"){
   if(at(i)!=="Y"||s.q[i].length>=MAX_ROUTE||typeof a.dir!=="string"||!/^[URDL]$/.test(a.dir))return;
   s.q[i]+=a.dir;mark("extend","조선소 · "+arrows[a.dir]+" 추가");
  }else{
   if(at(i)!=="S"||s.q[i].length<=MIN_ROUTE)return;
   mark("trim","폐선장 · "+arrows[s.q[i][0]]+" 제거");s.q[i]=s.q[i].slice(1);
  }
  return result;
 }
 if(type==="level"){
  if(!b.rows.join("").split("").some((ch,p)=>ch==="h"&&near(b,p,s.pos[i])))return;
  s.high=!s.high;events.push(s.high?"수위 상승 · 갑문 열림":"수위 하강 · 갑문 닫힘");return result;
 }
 if(type==="flip"||type==="spin"){
  if(b.card!==type||s[type])return;
  s[type]=true;events.push(names[type]+" 적용");return result;
 }
 if(type==="pilot"){
  if(!Number.isInteger(j)||i===j||!s.q[j]||at(i)!=="d"||at(j)!=="d"||s.q[i]===s.q[j])return;
  [s.q[i],s.q[j]]=[s.q[j],s.q[i]];mark("pilot","두 선박의 전체 항로 교환");return result;
 }
 if(type==="reserve"){
  if(!b.booking||s.booking||!Number.isInteger(k)||k<1||k>exchangeLimit(b,s,i,j))return;
  s.booking=[i,j,k];events.push("도선 예약 · "+k+"개");return result;
 }
 const tow=type==="tow",from=s.pos[i];
 if(tow){
  if(b.ships[i].type!=="tow"||!adjacent)return;
 }else if(type==="trade"){
  if(!trades(b,s,i,j).some(t=>t.give===a.give&&t.take===a.take))return;
  swap(s.q,i,j,a.give,a.take);
  mark("trade","무역항 · "+a.give+" ⇄ "+a.take);
 }else{
  if(type!==undefined||!Number.isInteger(k)||k<0)return;
  if(k){
   if(k>exchangeLimit(b,s,i,j)||s.q[i].slice(0,k)===s.q[j].slice(0,k))return;
   if(k>=3)mark("long");
   if(b.rules===3&&k>baseLimit(s.q[i].length,s.q[j].length))mark("wide","대형 부두 · "+k+"개 교환");
   swap(s.q,i,j,k);
  }
 }
 const d=s.q[i][0],to=go(from,d);
 if(to<0||tow&&s.pos[j]!==2*from-to)return;
 const blocked=s.pos.indexOf(to),pushed=go(to,d);
 if(blocked>=0&&(b.ships[i].type!=="tug"||pushed<0||s.pos.includes(pushed)))return;
 const gate=pressed(b,s);
 const flow=(rev===true||rev==="flow")!==!!s.flip,spin=(rev==="turn")!==!!s.spin;
 function effects(n){
  const f=s.pos[n],dir=current[at(n)],who=b.ships[n].name+"선 ";
  if(dir){
   let backward=flow;
   if(at(n)==="o"){
    const cargo=n===s.cargo,tug=b.ships[n].type==="tug";
    backward=backward!==(b.law==="cargo"?cargo:tug);
    if(cargo!==tug){
     s.observed=b.law;mark("observe",(b.law==="cargo"?"화물 보유선":"밀배")+"만 역류");
    }else events.push("두 가설이 같아 판별 불가");
   }
   const t=go(f,backward?rotate(dir,2):dir);
   if(t>=0&&!s.pos.includes(t)){
    s.pos[n]=t; trace.push({ship:n,from:f,to:t,kind:"current"});mark("current");if(flow)mark("flip");
   }else events.push(who+"해류 막힘");
  }
  const c=at(n);
  if(b.rules===3&&c==="C"&&n===i&&s.q[i].length<MAX_ROUTE){
   s.q[i]+=d;mark("copy","복제 부표 · "+arrows[d]+" 추가");
  }
  if(s.q[n]&&(c==="r"||c==="l")){
   const right=(c==="r")!==spin,oldDir=s.q[n][0],newDir=rotate(oldDir,right?1:3);
   s.q[n]=newDir+s.q[n].slice(1);mark("turn",who+(right?"우회두 ":"좌회두 ")+arrows[oldDir]+" → "+arrows[newDir]);if(spin)mark("spin");
  }
  if(c==="s"){s.south=!s.south;events.push((s.south?"남":"북")+"쪽 수문 열림")}
  if(["g","h","n","m"].includes(c))mark(c,who+(c==="h"?"갑문":"수문")+" 통과");
  if(b.ships[n].type==="barge")mark("barge");
 }
 if(at(i)==="Q")mark("release","검역 해제");
 s.pos[i]=to;s.q[i]=s.q[i].slice(1)+d;
 if(blocked>=0){
  s.pos[blocked]=pushed;trace.push({ship:blocked,from:to,to:pushed,kind:"push"});mark("push");effects(blocked);
 }
 if(tow){s.pos[j]=from;trace.push({ship:j,from:old.pos[j],to:from,kind:"tow"});mark("tow");effects(j)}
 trace.push({ship:i,from,to,kind:"sail"});effects(i);
 if(pressed(b,s)!==gate)events.push("연동 수문 "+(gate?"닫힘":"열림"));
 if(s.booking){
  const [x,y,count]=s.booking;
  if(!near(b,s.pos[x],s.pos[y])){
   delete s.booking;
   if(count>Math.min(s.q[x].length,s.q[y].length)||at(x)==="Q"||at(y)==="Q"){
    events.push("예약 취소 · 검역 또는 길이 부족");return result;
   }
   const changed=s.q[x].slice(0,count)!==s.q[y].slice(0,count);
   swap(s.q,x,y,count);
   if(changed)mark("booked","예약 교환 · 앞 "+count+"개");else events.push("같은 화살표 · 예약 종료");
  }
 }
 return result;
}
export function choices(b,s,rev=false){
 const out=[];
 function add(action){const r=step(b,s,action,rev);if(r)out.push({action,...r})}
 b.ships.forEach((boat,ship)=>{
  const p=s.pos[ship],ch=cell(b,p);
  if(s.q[ship]){
   add({ship,k:0});
   if(ch==="Y")for(const dir of directions)add({ship,type:"extend",dir});
   if(ch==="S")add({ship,type:"trim"});
   if(b.rows.some(l=>l.includes("h")))add({ship,type:"level"});
   if(b.card&&!s[b.card]&&ship===0)add({ship,type:b.card});
  }
  b.ships.forEach((_,other)=>{
   if(other===ship)return;
   if(ship<other&&ch==="d")add({ship,other,type:"pilot"});
   if(!near(b,p,s.pos[other]))return;
   if(ship===s.cargo)add({type:"transfer",ship,other});
   if(boat.type==="tow")add({type:"tow",ship,other});
   for(const trade of trades(b,s,ship,other))add(trade);
   const max=exchangeLimit(b,s,ship,other);
   for(let k=1;k<=max;k++){
    add({ship,k,other});
    if(b.booking&&ship<other&&!s.booking)add({ship,other,k,type:"reserve"});
   }
  });
 });
 return out;
}
export function replay(b,ms,rev=false,start=b.start){
 let state=start,trace=[],last=null;
 for(const a of ms){last=step(b,state,a,rev);if(!last)return;state=last.state;trace.push(...last.trace)}
 return {state,trace,last};
}
export const arrived=(b,s)=>s.pos[s.cargo]===b.goal&&(!b.task||!!s.met)&&(!b.moor||s.pos[b.moor[0]]===b.moor[1]);
