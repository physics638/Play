import {coord,name,step,choices,replay} from "./voyage.mjs";
export * from "./voyage.mjs";
export const reversal=m=>m.tide===null?false:m.effect||"flow";
export const implies=(a,b)=>b.every((x,i)=>x<0||a[i]===x);
const same=(a,b)=>a.every((x,i)=>x===b[i]);
export const label=(b,g)=>g.flatMap((p,i)=>p<0?[]:[b.ships[i].name+"선 "+coord(b,p)+" 정박"]).join(" · ");
export function parse(b,input){
 if(typeof input!=="string"||input.length>100)throw Error("목표 문장을 100자 안으로 입력하세요.");
 let line=input.normalize("NFKC").toUpperCase().replace(/\b(?:VESSEL|SHIPS?|DOCKS?|PORT|BOTH|AND|AT|TO)\b/g," ").replace(/\s+/g,"").replace(/정박시키기|정박한다|정박하기|도착하기|정박|도착|이동|동시에|그리고|선박|으로|선|호|배|에는|에|를|을|가|이|은|는|와|과|및|하고|停泊|到着|同時|停靠|同时|船只|船|へ|に|の|を|到|和|[.,:·&/+→-]/g,"");
 const g=b.ships.map(()=>-1);while(line){const m=line.match(/^([ABCD])([A-Z])(\d+)/);if(!m)throw Error("‘A선 B2 정박’처럼 배 이름과 좌표를 적으세요.");const i=m[1].charCodeAt(0)-65,x=m[2].charCodeAt(0)-65,y=Number(m[3])-1;if(!b.ships[i]||g[i]>=0||!b.rows[y]?.[x]||b.rows[y][x]==="#")throw Error("한 배마다 항해할 수 있는 칸 하나를 지정하세요.");g[i]=y*b.rows[0].length+x;line=line.slice(m[0].length);}
 const taken=g.filter(n=>n>=0);if(!taken.length||new Set(taken).size!==taken.length)throw Error("배 한 척 이상과 서로 다른 도착 칸이 필요해요.");return g;
}
export function hidden(b,pub,words){
 if(!Array.isArray(words)||words.length!==2)throw Error("두 목표를 직접 적으세요.");
 const goals=words.map(t=>parse(b,t));
 if(goals.some(g=>!b.candidates.some(a=>same(a,g))))throw Error("출발 배치에서 3~5조작 거리인 목표를 적으세요.");
 if(goals.some(g=>pub.some(p=>implies(p,g))))throw Error("공개 목표만으로 성립하는 비밀 목표예요.");
 if(implies(goals[0],goals[1])||implies(goals[1],goals[0]))throw Error("각각 달성할 수 있는 두 목표를 적으세요.");return goals;
}
export function match(b,n,names,variant=0){
 return {board:b,n,names,publicGoals:b.publics[n][variant%b.publics[n].length],publicDone:[],phase:"writing",turn:0,round:1,state:b.start,origin:b.start,trace:[],moves:[],goals:Array(n).fill(null),raw:Array(n).fill(null),hits:names.map(()=>[]),scores:names.map(()=>0),cards:names.map(()=>false),tide:null,guessed:names.map(()=>false),guesses:names.map(()=>[]),log:[]};
}
export function localSeat(m){return m.phase==="writing"?m.goals.findIndex(v=>!v):m.phase==="guess"?m.guessed.indexOf(false):m.turn;}
const demand=(v,t)=>{if(!v)throw Error(t)};
function plans(b,s,rev){const p=[];for(const r of choices(b,s,rev)){p.push([[r.action],r.state]);for(const t of choices(b,r.state,rev))p.push([[r.action,t.action],t.state]);}return p}
function newly(m,gs,done){return gs.flatMap((g,i)=>!done.includes(i)&&!implies(m.origin.pos,g)&&implies(m.state.pos,g)?[i]:[]);}
export function canCard(m,i){
 if(m.phase!=="play"||m.turn!==i||m.round===6&&i===m.n-1||m.tide!==null&&m.tide!==i)return false;
 return !!(m.cards[i]||newly(m,m.publicGoals,m.publicDone).length||newly(m,m.goals[i],m.hits[i]).length);
}
export function command(m,i,c){
 demand(Number.isInteger(i)&&i>=0&&i<m.n,"참가자를 확인하세요.");
 if(c.type==="seal"){demand(m.phase==="writing"&&!m.goals[i],"이미 봉인했어요.");m.goals[i]=hidden(m.board,m.publicGoals,c.words);m.raw[i]=c.words;if(m.goals.every(Boolean))m.phase="play";return;}
 if(c.type==="guess"){demand(m.phase==="guess"&&!m.guessed[i],"이미 제출했어요.");if(!c.skip){demand(Number.isInteger(c.target)&&c.target!==i&&m.goals[c.target],"상대 항해사를 선택하세요.");const g=parse(m.board,c.text);demand(!m.guesses[i].some(x=>x.target===c.target&&same(x.g,g)),"이미 제출한 추리예요.");const hit=m.goals[c.target].some(x=>same(x,g));m.guesses[i].push({target:c.target,g,hit});m.scores[i]+=hit?3:-2;}m.guessed[i]=true;if(m.guessed.every(Boolean)){m.phase="play";m.round++;m.turn=0;m.origin=m.state;m.moves=[];}return;}
 demand(m.phase==="play"&&m.turn===i,"내 차례를 기다려 주세요.");
 if(c.type==="move"){demand(m.moves.length<2,"두 조작을 모두 사용했어요.");const r=step(m.board,m.state,c.action,reversal(m));demand(r,"현재 배치에서 불가능한 조작이에요.");m.state=r.state;m.trace=r.trace;m.events=r.events;m.moves.push(c.action);return;}
 demand(c.type==="end"&&(!c.reverse||canCard(m,i)),"이번 차례에 사용할 수 없는 지시예요.");
 const pub=newly(m,m.publicGoals,m.publicDone),hid=newly(m,m.goals[i],m.hits[i]);const goals=[...pub.map(j=>m.publicGoals[j]),...hid.map(j=>m.goals[i][j])];
 if(goals.length){
 let eff=false,def=false;const rev=reversal(m),all=plans(m.board,m.origin,rev),normal=rev?plans(m.board,m.origin,false):all;
 const also=(p,g,r)=>{const x=replay(m.board,p,r,m.origin);return !!x&&implies(x.state.pos,g)};
 for(const g of goals){let relevant=all.filter(([,s])=>implies(s.pos,g));const norm=normal.filter(([,s])=>implies(s.pos,g)),min=Math.min(...norm.map(([p])=>p.length));
 if(rev&&also(m.moves,g,false)&&norm.some(([p])=>p.length===min&&!also(p,g,rev))){def=true;relevant=relevant.filter(([p])=>also(p,g,false));}
 if(m.moves.length===Math.min(...relevant.map(([p])=>p.length)))eff=true;}
 m.scores[i]+=3*goals.length+Number(eff)+2*Number(def);m.cards[i]=true;}
 const bonus=!!m.board.task&&!m.origin.met&&m.state.met;
 if(bonus)m.scores[i]+=2;
 m.passes=m.moves.length?0:(m.passes||0)+1;
 const reset=m.passes===m.n;
 if(reset){m.state={...m.board.start,met:m.state.met};m.passes=0;m.trace=[];m.events=["전원 통과 · 출발 배치 복귀"]}
 m.publicDone.push(...pub);m.hits[i].push(...hid);m.log.push({round:m.round,i,bonus,reset,moves:m.moves.map(a=>name(m.board,a)),pub});
 if(m.tide===i)m.tide=null;if(c.reverse){m.cards[i]=false;m.tide=i;m.effect=c.reverse==="turn"?"turn":"flow";}
 if(i===m.n-1){if(m.round===6){m.phase="finish";return;}if([3,5].includes(m.round)){m.phase="guess";m.guessed.fill(false);return;}m.round++;m.turn=0;}else m.turn++;
 m.origin=m.state;m.moves=[];
}
export function visible(m,i){
 const {board,n,names,publicGoals,publicDone,phase,turn,round,state,trace,moves,tide,log}=m;
 const v={events:m.events||[],effect:m.effect,board,n,names,publicGoals,publicDone,phase,turn,round,state,trace,moves,tide,log,seat:i,ready:m.goals.map(Boolean),guessed:m.guessed[i],myGoals:m.goals[i],myRaw:m.raw[i],myHits:m.hits[i],score:m.scores[i]-m.guesses[i].reduce((a,g)=>a+(g.hit?3:-2),0),card:m.cards[i],canCard:canCard(m,i)};
 if(phase==="finish"){const eligible=m.scores.map((_,j)=>j).filter(j=>m.publicGoals.length===m.publicDone.length&&m.hits[j].length).sort((a,b)=>m.scores[b]-m.scores[a]||m.hits[b].length-m.hits[a].length),best=eligible[0];v.final={scores:m.scores,goals:m.raw,hits:m.hits,guesses:m.guesses,winners:eligible.filter(j=>m.scores[j]===m.scores[best]&&m.hits[j].length===m.hits[best].length)};}
 return v;
}
