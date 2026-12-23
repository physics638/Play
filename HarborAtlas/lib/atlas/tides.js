import miniatures from './miniatures.js';

(()=>{
const colors=['#ff7143','#59ddca','#b88cff','#ed8598'],dirs={'^':0,'>':90,'v':180,'<':270};
const rnd=n=>Math.abs(Math.sin(n*23.55)*931.8)%1;
function island(i){
 let grove='';
 for(const [x,y,k] of [[-12,-12,1],[8,-17,1.14],[16,-6,.8],[-6,2,.7]]){
  grove+=`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 15Q4 8 0 0" stroke="#9e6028" stroke-width="4" fill="none"/>${Array.from({length:7},(_,t)=>`<path transform="rotate(${51*t+i*9})" d="M0 1Q-11-8 -2-18Q3-15 4-10L2-11L5-7Q6-3 0 1" fill="${['#08785a','#24af56','#81da45','#41bc48','#0d9450','#9be545','#29a951'][t]}"/>`).join('')}</g>`
 }
 return `<g transform="rotate(${rnd(i)*50-20})"><ellipse rx="39" ry="33" cy="3" fill="#1dcfb4" opacity=".55"/><path d="M-34 3Q-38-9-21-20T8-23Q27-22 33-7T21 22Q4 32-17 24T-34 3Z" fill="#ffa64a" stroke="#c3fff0" stroke-width="5"/><path d="M-33-1Q-35-29-4-27T31-4Q39 10 19 19T-17 18Q-32 14-33-1" fill="#ffe8a2"/><ellipse rx="26" ry="17" cy="-4" fill="#729833"/>${grove}<path fill="#b59375" d="M8 17l9-9 9 4-2 8-13 2z"/><path d="M8 17l9-9 9 4-11 4z" fill="#fae3b6"/></g>`;
}
function vessel(type,c){
 const src=miniatures[type+colors.indexOf(c)];
 if(src)return `<g class="bob"><ellipse rx="30" ry="9" cy="13" fill="#00253f" opacity=".59"/><ellipse rx="32" ry="10" cy="13" stroke="#c6fffa" opacity=".45" fill="none" stroke-width="1.6" stroke-dasharray="19 8 8 6"/><image x="-36" y="-39" width="72" height="72" href="${src}"/><path d="M-29 15q5-3 10 0t11 0M13 19q4-3 8 0t9-2" stroke="#c6fffa" stroke-width="1.9" stroke-linecap="round" fill="none"/></g>`;
 const top=type==='barge'?`<g fill="#e39536" stroke="#7e4822" stroke-width="1.5"><rect x="-22" y="-13" width="42" height="17" rx="2"/><path d="M-8-13V4M6-13V4M-22-5H20"/></g>`:type==='normal'?`<path d="M-2-30V3" stroke="#492c30" stroke-width="2.5"/><path d="M0-28l14 4-14 4Z" fill="${c}"/><path d="M-5-24Q-10-10-25-2Q-16 2-5-2ZM1-17Q12-12 21-2Q9 1 1-1Z" fill="#fff8d2" stroke="#efc984" stroke-width="1"/><path d="M-5-18l-11 14 11-2Z" fill="${c}"/>`:`<rect x="-13" y="-16" width="24" height="15" rx="3" fill="#fff6cc"/><path d="M-11-11h6v6h-6zm9 0h6v6h-6z" fill="#175070"/><path d="M-17-16H12" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M-10-18v-7h6v7" fill="#173449"/><path d="M-11-24h8" stroke="#ffd34d" stroke-width="2"/>${type==='tug'?'<path d="M26-6v19" stroke="#13293e" stroke-width="6" stroke-linecap="round"/>':'<path d="M-18-2v-15l-11 8v6q0 5-4 1" fill="none" stroke="#182d4c" stroke-width="3"/>'}`;
 return `<g class="bob"><ellipse rx="28" ry="10" cy="11" fill="#003753" opacity=".67"/><path d="M-27 0Q-14-5 26-3L22 10Q18 16-18 14Z" fill="${c}" stroke="#142a41" stroke-width="2.2"/><path d="M-26 0Q-12 3 25-3" fill="none" stroke="#fffbd8" stroke-width="3"/>${top}<path d="M-28 13q5-3 11 0t13 0t14 0t14 0" stroke="#97fff8" stroke-width="2" stroke-linecap="round" fill="none"/></g>`;
}
const harborMarks={
 T:['#ffe26c','M-13-6H12M6-12l6 6-6 6M6 7H-12M-6 1l-6 6 6 6'],
 W:['#9edfff','M-4-8l-9 8 9 8M4-8l9 8-9 8M-18-12v24M18-12v24'],
 Q:['#ff9e83','M-10-2h20v14h-20zM-6-2v-5a6 6 0 0 1 12 0v5M0 4v2'],
 Y:['#7affd3','M0-11v22M-11 0h22'],
 S:['#ff997e','M-11 0h22'],
 C:['#cdb2ff','M-4-4h15v15H-4zM-11 4v-15H4']
};
function medal(ch){
 const [tint,path]=harborMarks[ch];
 return `<ellipse cy="6" rx="24" ry="22" fill="#002847" opacity=".5"/><circle r="23" fill="#073556" stroke="${tint}" stroke-width="3.8"/><path d="M-16-8A18 18 0 0 1 8-16" fill="none" stroke="white" stroke-width="1.5" opacity=".32"/><path d="${path}" stroke="${tint}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
}
function badge(ch){
 return harborMarks[ch]?`<svg class="harbor-badge" width="26" height="26" viewBox="-27 -27 54 58" aria-hidden="true">${medal(ch)}</svg>`:"";
}

function mark(ch,open,flip,turn){
 if(harborMarks[ch])return medal(ch);
 let path='';
 if(ch in dirs)return `<g transform="rotate(${dirs[ch]+(flip?180:0)})"><g class="flow" fill="none" stroke="#91fff7" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M-13 0L0-13L13 0M-13 13L0 0L13 13"/></g></g>`;
 const c=open?'#80ffc0':'#ffaf72';
 if('ghmn'.includes(ch))path=`<path d="M-21 14v-31h6v31zM15 14v-31h6v31z" fill="${c}"/><path d="${open?'M-15 5l8-14M15 5L7-9':'M-14-11H14V9H-14Z M-7-11V9M0-11V9M7-11V9'}" fill="none" stroke="${c}" stroke-width="3"/><text y="26" fill="${c}" font-size="12">${({g:'',h:'갑',n:'북',m:'남'})[ch]}</text>`;
 if(ch==='p')path=`<path d="M-23 9L0-3L23 9V15L0 27L-23 15Z" fill="#a66636"/><path d="M-23 9L0-3L23 9L0 21Z" fill="${open?'#85ffbc':'#ffe770'}"/><path d="M0-23V0M-8-8L0 0L8-8" class="flow" fill="none" stroke="#fff5a1" stroke-width="5" stroke-linecap="round"/>`;
 if('rl'.includes(ch))path=`<path transform="scale(${(ch==='r')!==turn?1:-1} 1)" d="M-9 13A16 16 0 1 1 15 3M6-3L15 5L22-5" fill="none" stroke="#ffedaf" stroke-linecap="round" stroke-width="5"/>`;
 if('otds'.includes(ch))path=`<circle r="19" fill="${ch==='d'?'#9f78ff':'#ed7038'}" stroke="#fff6c7" stroke-width="3"/><text y="8" fill="#fff" font-size="26">${({o:'?',d:'⇆',s:'↕',t:'⇄'})[ch]}</text>${'td'.includes(ch)?'<path d="M-22 22H22" stroke="#ffcc6b" stroke-width="5"/>':''}`;
 return path;
}
let prev;
function draw(mount,{board:b,state:s,goal,trace=[],selectedShip,selectShip,reverse,title}){
 const w=b.rows[0].length,h=b.rows.length,W=w*82+46,H=h*82+46,xy=i=>[64+i%w*82,64+Math.floor(i/w)*82];
 const flat=b.rows.join(''),goals=Array.isArray(goal)?goal:[goal],plate=s.pos.some(p=>flat[p]==='p');
 const opens={g:plate,p:plate,h:s.high,m:s.south,n:!s.south},flow=(reverse==='flow'||reverse===true)!==!!s.flip,spin=(reverse==='turn')!==!!s.spin;
 const last=mount.id==='chart'&&prev?.id===(b.id||b.name)?prev:null;
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 let cells='',pieces='',axes='',wakes='';
 for(let i=0;i<flat.length;i++){
  const [x,y]=xy(i),ch=flat[i],target=goals.includes(i),held=s.pos.includes(i),goalShip=Array.isArray(goal)&&target?goals.indexOf(i):b.moor?.[1]===i?b.moor[0]:-1;
  const tileName=({T:'무역항',W:'대형 부두',Q:'검역소',Y:'조선소',S:'폐선장',C:'복제 부표',p:'압력판',g:'연동 수문',d:'교대 부두',s:'전환 부표',n:'북문',m:'남문',h:'갑문',o:'관측 부표',l:spin?'우회두':'좌회두',r:spin?'좌회두':'우회두',t:'환적 부두','#':'섬'})[ch]||(ch in dirs?'해류':'');
  const desc=String.fromCharCode(65+i%w)+(1+Math.floor(i/w))+' '+tileName+(target?' 목적 부두':'')+(goalShip>=0?' '+b.ships[goalShip].name+'선 정박장':'')+(ch in opens?(opens[ch]?' 활성':' 비활성'):'');
  if(i<w)axes+=`<text x="${x}" y="16">${String.fromCharCode(65+i)}</text>`;
  if(i%w===0)axes+=`<text x="10" y="${y+5}">${1+Math.floor(i/w)}</text>`;
  cells+=`<g transform="translate(${x} ${y})" role="img" aria-label="${desc}"><title>${desc}</title><rect x="-39.7" y="-39.7" width="79.4" height="79.4" rx="12" fill="${target?'#ffe873':'#62ecfa'}" fill-opacity="${target?.26:.048+(i%2)*.045}" stroke="${target?'#ffed90':'#abfff5'}" stroke-opacity="${target?1:.37}" stroke-width="${target?2.4:1}"/>`;
  if(ch==='#')cells+=island(i);
  if(ch!=='.'&&ch!=='#')cells+=`<g transform="${held||target?'translate(25 -26) scale(.56)':'scale(1)'}">${mark(ch,opens[ch],flow,spin)}</g>`;
  if(target)cells+=`<g transform="${held?'translate(23 20) scale(.5)':'scale(1)'}"><circle class="beacon" r="27" fill="none" stroke="#fff498" stroke-width="2"/><ellipse cy="15" rx="20" ry="6" fill="#cd7837"/><path d="M-7 15V-24" stroke="#fff7dd" stroke-width="4"/><path d="M-6-24Q7-28 22-18L15-11L21-4Q4-12-6-6Z" fill="#ffdb4b" stroke="#fff9b4" stroke-width="2"/></g>`;
  if(goalShip>=0)cells+=`<circle cx="-25" cy="-24" r="11" fill="#ffd35b"/><text x="-25" y="-19" font-size="15" fill="#143655">${b.ships[goalShip].name}</text>`;
  cells+='</g>';
 }
 for(const {from,to,kind} of trace){
  const [x,y]=xy(from),[u,v]=xy(to);
  wakes+=`<path d="M${x} ${y}L${u} ${v}" stroke="${kind==='current'?'#88fff1':'#fff7cd'}" stroke-opacity=".7" stroke-width="3" stroke-linecap="round" stroke-dasharray="${kind==='current'?'3 8':'1 6'}"/>`;
 }
 b.ships.forEach(({name,type},i)=>{
  const [x,y]=xy(s.pos[i]),chosen=i===selectedShip,c=colors[i],cargo=i===s.cargo;
  const old=last?.pos[i],moves=trace.filter(t=>t.ship===i),diff=last&&JSON.stringify(s)!==last.key;
  const path=diff&&motion&&old!==undefined?[old,...(moves[0]?.from===old&&moves.at(-1).to===s.pos[i]?moves.map(m=>m.to):[s.pos[i]])]:[];
  const moving=path.length>1&&path.some(e=>e!==s.pos[i]);
  const anim=moving?`<animateTransform attributeName="transform" type="translate" values="${path.map(v=>xy(v).join(" ")).join(";")}" dur="${(path.length-1)*.34}s" calcMode="linear" fill="freeze"/>`:'';
  pieces+=`<g transform="translate(${x} ${y})" data-vessel="${i}" aria-label="${name}호${cargo?' 화물선':''}${chosen?' 선택됨':''}" ${selectShip?'role="button" tabindex="0" aria-pressed="'+chosen+'"':'role="img"'}>${anim}<circle r="39" fill="transparent"/>${chosen?'<circle class="compass" r="35" stroke-dasharray="42 13" fill="none" stroke="#ffe572" stroke-width="3.5"/>':''}${vessel(type,c)}<circle cx="-22" cy="20" r="11" fill="#062745" stroke="${c}" stroke-width="2"/><text x="-22" y="25" font-size="14" fill="white">${name}</text>${cargo?'<path class="cargo" fill="#ffe04b" stroke="#8a5508" stroke-width="1" d="m-20-34 3 7 8 1-6 6 1 8-6-4-7 4 1-8-6-6 8-1Z"/>':''}</g>`;
 });
 if(mount.id==='chart'){
  if(motion && last){
   const queues=document.querySelectorAll('#atlas .shiprow .queue');
   s.q.forEach((arrows,i)=>{
    if(!arrows||arrows===last.q[i]||!queues[i])return;
    const steps=queues[i].querySelectorAll('i');
    steps.forEach((item,j)=>item.animate([
      {translate:j===steps.length-1?'0 -9px':'10px 0',opacity:.35},
      {translate:'0 0',opacity:1}
    ],{duration:215,delay:j*15,easing:'ease-out'}));
   });
   for(let j=0;j<s.pos.length;j++)if(s.pos[j]!==last.pos[j]){
    const [x,y]=xy(s.pos[j]);
    wakes+=`<ellipse cx="${x}" cy="${y+10}" rx="18" ry="7" opacity="0" fill="none" stroke="#cbffff" stroke-width="2"><animate attributeName="rx" from="16" to="44" begin=".25s" dur=".6s"/><animate attributeName="ry" from="7" to="23" begin=".25s" dur=".6s"/><animate attributeName="opacity" values="0;.9;0" begin=".25s" dur=".6s"/></ellipse>`;
   }
  }
  prev={id:b.id||b.name,pos:s.pos,q:s.q,key:JSON.stringify(s)};
 }
 mount.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${title}" font-family="sans-serif" font-weight="bold" text-anchor="middle">${mount.id==='chart'?'':'<rect width="100%" height="100%" fill="#085070"/>'}<g fill="#c1f8ff" font-size="14">${axes}</g>${cells}${wakes}${pieces}</svg>`;
 if(selectShip)mount.querySelectorAll('[data-vessel]').forEach(el=>{
  const tap=()=>selectShip(Number(el.dataset.vessel));el.onclick=tap;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap()}};
 });
}
window.HarborChart={draw,badge,motif:()=>''};
})();

