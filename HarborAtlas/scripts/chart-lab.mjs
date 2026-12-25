import {readFileSync,writeFileSync} from 'node:fs';
import {step,arrived,choices,implies,routeRanges} from '../lib/atlas/engine.mjs';
const load=f=>JSON.parse(readFileSync(f)),save=(f,v)=>writeFileSync(f,JSON.stringify(v,null,1)+'\n');
const old=load("public/v2.json");
let seed=113;
function r(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
const pick=a=>a[r(a.length)];
const tile=(b,p,ch)=>{let w=b.rows[0].length,y=Math.floor(p/w),x=p%w,l=b.rows[y];if(l[x]!=='.')throw Error(b.id+' blocked tile '+p);b.rows[y]=l.slice(0,x)+ch+l.slice(x+1)};
function fit(b,tries=0) {
 b.rules=3;
 b.start.q=b.start.q.map((q,i)=>{
  if(!q)return "";
  const [lo,hi]=routeRanges[b.ships[i].type],n=lo+r(hi-lo+1);
  let t=q;
  while(t.length<n)t+=pick("URDL");
  if(tries>=8){const j=tries>16?r(n):1+r(n-1);t=t.slice(0,j)+pick("URDL")+t.slice(j+1)}
  return t.slice(0,n);
 });
 return b;
}
function solve(b,cap=8){
 const seen=new Set();let layer=[b.start];
 for(let d=0;d<=cap;d++){
  if(layer.some(s=>arrived(b,s)))return d;
  if(d===cap)break;
  let next=[];
  for(const s of layer)for(const x of choices(b,s)){
   const key=JSON.stringify(x.state);
   if(!seen.has(key)){seen.add(key);next.push(x.state)}
   if(next.length>30000)return Infinity;
  }
  layer=next;
 }
 return Infinity;
}
function retune(src,i,practice){
 const template=structuredClone(src);
 template.id="v3-"+(practice?"p":"d")+(i+1);
 if(!practice){
  const item=({1:[12,"W"],2:[6,"Q"],3:[17,"C"],4:[16,"T"],5:[10,"W"],6:[17,"C"],7:[11,"S"],8:[16,"Q"],9:[11,"C"],10:[10,"W"],11:[17,"T"],12:[17,"W"],13:[16,"Y"],14:[10,"S"],15:[5,"Q"],16:[11,"C"],17:[11,"Y"],18:[12,"C"],19:[11,"W"],20:[10,"Q"],21:[17,"S"],22:[15,"S"],23:[11,"C"],24:[10,"Q"],25:[3,"Y"],26:[10,"C"],27:[12,"S"],28:[15,"W"],29:[11,"T"],30:[16,"W"],31:[10,"C"],32:[16,"T"]})[i+1];
  if(item)tile(template,...item);
  if([1,4,7,9,11,12,14,18,22,24,25,27,28,30,32].includes(i+1))template.ships.find(x=>x.type==='normal').type='liner';
 }
 let alt,err=Infinity;
 for(let iter=0;iter<64;iter++){
  const b=fit(structuredClone(template),iter);
  if(new Set(b.start.q.filter(Boolean).map(x=>x.length)).size===1)continue;
  const d=solve(b,practice?6:8);
  if(!Number.isFinite(d))continue;
  if(d<(practice?2:5))continue;
  if(Math.abs(d-src.par)<err){b.par=d;alt=b;err=Math.abs(d-src.par)}
  if(!err||iter>4&&err<2)break;
 }
 if(!alt)throw Error("tune "+template.id);
 console.log(alt.id,alt.par,alt.start.q.map(x=>x.length).join("/"));return alt;
}
function newLesson(name,task,index,pos,queues,types,spot,marker,goal,extra={}){
 const b={name,task,ships:types.map((type,i)=>({type,name:"ABC"[i]})),rows:["#...#",".....",".....",".....","#...#"],start:{pos,q:queues,cargo:0},goal,rules:3,id:"v3-p"+index,...extra};
 if(marker)tile(b,spot,marker);
 b.par=solve(b,7);
 if(!isFinite(b.par)||b.par<2)throw Error('lesson '+name+' '+b.par);
 console.log(b.id,b.par);return b;
}
if(process.argv[2]==='solo'){
 const practice=old.practice.map((b,i)=>retune(b,i,true));
 practice.push(
 newLesson('장거리 교환','long',15,[11,16],["DLUL","RRUDLLDR"],["normal","liner"],null,null,8),
 newLesson('무역항 · 비대칭 교환','trade',16,[11,16],["DLUL","RRULU"],["normal","tug"],16,'T',8),
 newLesson('조선소 · 추가','extend',17,[12,14],["URD","DULULL"],["tug","normal"],12,'Y',13),
 newLesson('폐선장 · 제거','trim',18,[12,10],["DRR","LUDRR"],["tug","normal"],12,'S',14),
 newLesson('대형 부두 · 일괄 교환','wide',19,[11,16],["DUUL","RRUDLL"],["normal","tow"],11,'W',8),
 newLesson('복제 부표','copy',20,[11,16],["RRUL","UULLD"],["normal","tug"],12,'C',8),
 newLesson('검역소 · 교환 잠금','release',21,[11,16],["RULD","RLDUU"],["normal","tug"],11,'Q',7)
 );
 const daily=old.daily.map((b,i)=>retune(b,i,false));
 save('public/puzzles.json',{daily,practice});
}


// Breadth first enumeration of all single and double goals, up to 5 operations.
export function goalsAt(pos){
 return [1,2,4,3,5,6].map(mask=>pos.map((p,i)=>mask>>i&1?p:-1));
}
export function distances(b){
 const result=new Map(),seen=new Set();let layer=[{state:b.start,path:[]}],missions=[];
 for(let d=0;d<=5;d++){
  let next=[];
  for(const node of layer){
   const s=node.state;
   if(s.met&&missions.length<1200)missions.push(node);
   for(const g of goalsAt(s.pos))if(!result.has(g.join()))result.set(g.join(),d);
   if(d===5)continue;
   for(const x of choices(b,s)){
    const key=JSON.stringify(x.state);
    if(!seen.has(key)){seen.add(key);next.push({state:x.state,path:[...node.path,x.action]})}
   }
  }
  layer=next;
 }
 return {result,missions};
}
function crewMap(input,idx){
 for(let trial=0;trial<16;trial++){
  const b=fit(structuredClone(input),trial);
  b.id="v3-m"+(idx+1);
  const {result,missions}=distances(b);
  if(!missions.length)continue;
  b.candidates=[...result.entries()].filter(([_,d])=>d>=3).map(([g])=>g.split(',').map(Number));
  if(b.candidates.length<25)continue;
  b.publics={2:[],3:[],4:[]};const plans=[],keys=new Set();
  for(let attempt=0;attempt<250&&plans.length<5;attempt++){
   let {state,path}=pick(missions);
   let visited=new Set([state.pos.join()]);path=path.slice();
   while(path.length<11){
    const opts=choices(b,state),novel=opts.filter(o=>!visited.has(o.state.pos.join()));
    if(!opts.length)break;
    const option=pick(novel.length?novel:opts);
    state=option.state;visited.add(state.pos.join());path.push(option.action);
   }
   if(path.length<8)continue;
   const targets=[];
   let last=-1;
   state=b.start;
   for(let j=0;j<path.length;j++){
    state=step(b,state,path[j]).state;
    if(j===0||j<=last+1)continue;
    const opt=goalsAt(state.pos).slice(3).filter(g=>(result.get(g.join())??9)>=2&&!targets.some(h=>implies(h,g)));
    if(!opt.length)continue;
    const target=pick(opt);
    targets.push(target);last=j;
   }
   if(targets.length<4)continue;
   const key=targets.slice(0,3).map(g=>g.join()).sort().join('/');
   if(keys.has(key))continue;
   keys.add(key);plans.push(path);
   for(const n of [2,3,4])b.publics[n].push(targets.slice(0,Math.max(n,3)));
  }
  if(plans.length===5)return {b,plans};
 }
 throw Error("No valid crew variants for "+input.name);
}
if(process.argv[2]==='crew'){
 const inputs=load("scripts/crew-seed.json"),multi=[],proofs=[];
 for(const [idx,input] of inputs.entries()){
  const {b,plans}=crewMap(input,idx);
  console.log(b.name,b.start.q,b.candidates.length);
  multi.push(b);proofs.push(...plans);
 }
 save("public/multi.json",multi);save("tests/crew-paths.json",proofs);
}
