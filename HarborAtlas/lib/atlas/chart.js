(() => {
  'use strict';
  const ink='#274e4d', red='#ad4b33', paper='#f6e9c6', unit=82;
  let chartId=0;
  const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const n=v=>Number(v.toFixed(2));
  function random(seed) {
    let s=seed>>>0;
    return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
  }
  function outline(points) {
    const mid=(a,b)=>a.map((v,i)=>n((v+b[i])/2)).join(' ');
    return 'M'+mid(points.at(-1),points[0])+points.map((p,i)=>'Q'+p.map(n).join(' ')+' '+mid(p,points[(i+1)%points.length])).join('')+'Z';
  }
  function pine(x,y,s) {
    return `<g transform="translate(${x} ${y}) scale(${s})" stroke="#486249" stroke-linejoin="round"><path d="M0 2v-12"/><path d="M0-17l-4 6 2-.4-4 5 3-.6-4 5.2Q-4 .6 0-.4q3.2 1.7 6.8-1.1l-4.2-4.8 2.5.5-3.6-5 2 .5Z" fill="#839760"/><path d="m-.5-13-2.1 3m2.1-.2-3.4 4.6m3.6-1.2-4.6 4.6" stroke="#c4c68d" fill="none" stroke-width=".85"/></g>`;
  }
  function island(seed) {
    const rand=random(seed*103+715);
    const points=Array.from({length:31},(_,i)=>{const a=i*2*Math.PI/31,r=.82+.23*rand()+.09*Math.sin(3*a+.7);return [34*r*Math.cos(a),29*r*Math.sin(a)+3*Math.cos(2*a)];});
    const d=outline(points);
    const hydro=[1.95,1.73,1.53,1.32,1.15].map((s,i)=>`<path d="${d}" transform="scale(${s})" stroke="#519392" opacity="${.27+i*.075}" stroke-width=".65" fill="none"/>`).join('');
    const trees=[[1,-10,.65],[-9,-6,.79],[10,-4,.68],[-16,-1,.65],[-3,2,.84],[15,5,.7],[5,8,.65]].map(([x,y,s])=>pine(x+rand()*4-2,y+rand()*5-2,s)).join('');
    const stones=[[-17,13],[18,10],[-22,5],[5,17],[15,-14]].map(([x,y])=>`<path transform="translate(${x} ${y})" d="m-3 .5 2-3.5 2-1 3 4Z" fill="#a8a785" stroke="#6f785b" stroke-width=".7"/>`).join('');
    return {hydro,land:`<path d="${d}" transform="translate(0,2)" fill="#759b91"/><path d="${d}" fill="#f2e6bd" stroke="#687e62" stroke-width="1.45"/><path d="${d}" transform="scale(.82 .8)" fill="#c9ce99" stroke="#9cae79"/><path d="${d}" transform="translate(-1 -2) scale(.67 .64)" fill="#aebc86" stroke="#98a87a" stroke-width=".7"/>${stones}${trees}`};
  }
  function compass(x,y,s) {
    return `<g transform="translate(${x} ${y}) scale(${s})" stroke="${ink}" fill="none"><circle r="12" stroke-width=".8"/><circle r="10.5" stroke-width=".45"/><path d="m-12-12 24 24m0-24-24 24" stroke-width=".55"/><path d="M0-19 3.6-3.6 17 0 3.6 3.6 0 18-3.6 3.6-17 0-3.6-3.6Z" fill="#eadeb8" stroke-width="1"/><path d="M0-19V0l3.6-3.6ZM17 0H0l3.6 3.6ZM0 18V0l-3.6 3.6ZM-17 0H0l-3.6-3.6Z" fill="${ink}" stroke="none"/><text y="-23" text-anchor="middle" stroke="none" fill="${ink}" font-family="Georgia,serif" font-size="9" font-weight="bold">N</text></g>`;
  }
  const cw={'^':0,'>':90,'v':180,'<':270};
  const legends={p:"압력판",g:"연동 수문",s:"전환 부표",h:"갑문",n:"북쪽 수문",m:"남쪽 수문",o:"관측 부표",d:"교대 부두",t:"환적 부두",r:"우회두장",l:"좌회두장"};
  function tile(ch,flow,spin,open){
    const green="#236855",rust="#a34730",color=open?green:rust;
    if(ch==="p")return '<g stroke="'+(open?green:"#875937")+'" stroke-width="2.5" fill="'+(open?"#b2dcaa":"#f4dfa8")+'"><path d="M-22 7 0 19 22 7v5L0 24l-22-12z"/><path d="M-22 6 0-6 22 6 0 18Z"/><path d="M0-23v20M-7-11l7 8 7-8" fill="none"/></g>';
    if(["h","n","m","g"].includes(ch))return '<g stroke="'+color+'" stroke-width="2.4" stroke-linejoin="round" fill="none"><path d="M-22 16v-27h6v27zm38 0v-27h6v27z" fill="#fbf1cf"/><path d="'+(open?"M-16 6l8-10m24 10L8-10M0-4V13M-5 8l5 5 5-5":"M-16-4h32v15h-32zM-8-4v15M0-4v15M8-4v15")+'"/><text font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle" y="-12" stroke="none" fill="'+color+'">'+({n:"북",m:"남",h:"갑",g:"문"})[ch]+'</text></g>';
    if(ch==="d")return '<g stroke="#70517a" fill="#f7ecda" stroke-width="2.3"><circle r="19"/><path d="M-11-5h21L4-11m7 16h-21l6 6" fill="none"/><path d="M-23 17h46M-23 22h46"/></g>';
    if(ch==="o"||ch==="s")return '<g stroke="#724730" stroke-width="2" fill="#fae5b0"><path d="M-16 10L-8 3l2-15H6L8 3l8 7-5 6h-22z"/><circle cy="-17" r="4" fill="#b84830"/><path d="M-21 18q6-5 12 0t12 0t12 0l5-1" fill="none"/><text y="9" stroke="none" fill="#82321f" font-family="Arial" font-weight="bold" text-anchor="middle" font-size="18">'+(ch==="o"?"?":"↕")+'</text></g>';
    if(spin&&"rl".includes(ch))ch=ch==="r"?"l":"r";

    if(ch in cw) return `<g transform="rotate(${cw[ch]+(flow?180:0)})" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-14 19c9-13 0-24 6-34m17 33c7-10 2-19 5-27" stroke="#75a9a4" stroke-width="1.2"/><path d="M-1 18c6-13-2-23 2-34m-7 6 8-9 5 11" stroke="#347b7a" stroke-width="2.8"/></g>`;
    if(ch==='t') return '<g fill="none" stroke="#806e4a"><rect x="-18" y="-14" width="36" height="28" rx="2" stroke-dasharray="2 2"/><path d="M-12-4H9l-4-4m7 13H-9l4 4" stroke-width="2.8"/></g>';
    return `<g transform="scale(${ch==='r'?1:-1} 1)" fill="none" stroke="#82663f" stroke-width="2.4" stroke-linecap="round"><circle r="19" stroke-width=".8" stroke-dasharray="2 3"/><path d="M-9 8a12 12 0 1 1 20-6m-3-5 2.8 6.8 5.5-4.7"/></g>`;
  }
  function light() {
    return `<g stroke-linejoin="round" stroke-linecap="round"><path d="M-26 21q6-4 14-1t13 0 14-1 12 0m-44 4q5-2 11 0t13-1 12 0" fill="none" stroke="#568b82" stroke-width="1.15"/><path d="M-24 17l6-4 7 .4 5-5 12 .8 5 3 7-.5 6 5.1Z" fill="#a6af86" stroke="#5f7866"/><path d="M-9 11l3.6-23h8.2L6.6 11Z" fill="${paper}" stroke="${ink}" stroke-width="1.45"/><path d="m-6.8-4 .9-6.4h8.9l1.2 6.4Zm-1.9 12 1.1-6.7h12L5.6 8Z" fill="${red}"/><path d="M-6-12h9v-7h-9Z" fill="#e9c17f" stroke="${ink}" stroke-width="1.2"/><path d="M-8.8-19l7.2-5.7 7.3 5.7Zm-.7 7h15" fill="${red}" stroke="${ink}" stroke-width="1.2"/><path d="M-1.5-24.7v-3.5M-3.2-18v5m3-5v5" fill="none" stroke="${ink}"/><path d="m-8.8-18.5-11.3-2m11.3 4.8-12 .3m25.7-3 11.2-2.4m-11.2 4.8 11.5.4" stroke="#aa7a45" stroke-width=".8"/><path d="M-1 11V6.8a1.6 1.6 0 0 1 3.2 0V11Z" fill="${ink}"/></g>`;
  }
  const palettes=[['#ad4831','#e3a979'],['#235a74','#8cb2c1'],['#6c6644','#c2b879'],['#55496a','#a99abc']];
  function hull(type,i) {
    const [col,accent]=palettes[i%4];
    if(type==='tow')return '<g transform="rotate(-12)" stroke="#294b44" stroke-linejoin="round" stroke-width="1.5"><path d="M-24 2H24L15 13H-15Z" fill="'+col+'"/><path d="M-7 2v-11h18V2M-5-9v-6h9v6" fill="#faedcd"/><path d="M-17 2v-15l-10 5v7q-4 0-3-4M-4-4h4m3 0h5" fill="none"/><circle cx="-12" cy="6" r="4" fill="#e6c182"/><circle cx="12" cy="6" r="4" fill="#e6c182"/></g>';
    if(type==='barge')return `<g transform="rotate(-20)" stroke="${ink}" stroke-linejoin="round"><path d="M-21-7l5-4h32l5 4v12l-5 5h-32l-5-4Z" fill="${col}" stroke-width="1.5"/><rect x="-16" y="-7" width="30" height="12" rx="1.5" fill="#e6c895"/><path d="M-6-7V5M4-7V5m-19-5h29" stroke="#907651" fill="none"/></g>`;
    if(type==='tug')return `<g transform="rotate(-15)" stroke="${ink}" stroke-linejoin="round"><path d="M-25 4l47-1q-2 9-17 12l-24-2Z" fill="${col}" stroke-width="1.6"/><path d="M-22 5l40.5-.6" stroke="${paper}" stroke-width="1.7"/><path d="m-13 3 1-9H9l5 9Z" fill="${paper}" stroke-width="1.4"/><path d="m-8-5 1-8H4l1 8Z" fill="${accent}"/><path d="M-6-12h9v3h-9Z" fill="${ink}"/><path d="M-13-6H10m-15 2v3m4-3v3m4-3v3" stroke-width="1.4"/><circle cx="-15" cy="7" r="2" fill="none" stroke="${paper}"/></g>`;
    return `<g transform="rotate(-12)" stroke="${ink}" stroke-linejoin="round"><path d="M-23 7q19 3 46-2-4 9-15 12l-23-1Z" fill="${col}" stroke-width="1.6"/><path d="M-19 9q17 2 36-1" fill="none" stroke="${paper}" stroke-width="1.35"/><path d="M-.5 7v-32" stroke-width="1.8"/><path d="M-3-23Q-11-11-18 1q7 2 15 1Z" fill="${paper}" stroke-width="1.2"/><path d="m2-18 16 19Q9 0 2 2Z" fill="${accent}" stroke-width="1.2"/><path d="m-4.8-15-6.7 12m15-10L12-2" stroke="#8e8e72" stroke-width=".7" fill="none"/><path d="M0-26l8.5 2-8.5 3Z" fill="${col}" stroke-width=".75"/></g>`;
  }
  function vessel(ship,i,selected,cargo,interactive){
    const color=palettes[i%4][0],name=esc(ship.name);
    return `<g data-vessel="${i}" ${interactive?'tabindex="0" role="button" aria-pressed="'+selected+'"':'role="img"'} aria-label="${name}호${cargo?' 화물선':''}${selected?' 선택됨':''}" style="cursor:${interactive?'pointer':'default'}"><title>${name}호${cargo?' · 화물 적재':''}</title><rect x="-38" y="-38" width="76" height="76" rx="4" fill="#fff" fill-opacity="0" pointer-events="all"/>${selected?`<rect x="-35.5" y="-35.5" width="71" height="71" rx="5" fill="#fbf6dd" fill-opacity=".26" stroke="${color}" stroke-width="1.8"/><path d="M-35-24v-11h11m48 0h11v11m0 48v11H24m-48 0h-11V24" fill="none" stroke="${color}" stroke-width="3"/>`:''}<g transform="translate(4,-2)">${hull(ship.type,i)}</g><rect x="-28" y="15" width="${cargo?34:21}" height="17" rx="8.5" fill="${color}" stroke="${paper}" stroke-width="1.3"/><text x="-17.5" y="27.8" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="12" fill="#fff9e7">${name}</text>${cargo?'<path d="m-2.8 17.6 1.4 3.3 3.4.3-2.7 2.2.9 3.4-3-1.8-3 1.8.8-3.4-2.6-2.2 3.4-.3Z" fill="#ffd780"/>':''}</g>`;
  }
  function contour(x,y,direction){
    return `<g transform="translate(${x} ${y}) scale(${direction} 1)" stroke="#528d88" fill="none" opacity=".5">${Array.from({length:6},(_,i)=>`<path d="M${-54+i*2} ${26+i*6} Q-26 ${32+i*6} -9 ${18+i*6}T${25+i*3} ${-9+i*4}t${40+i*3} -18" stroke-width="${i%2?.55:.95}"/>`).join('')}</g>`;
  }
  function texture(id){
    return `<defs><pattern id="${id}p" width="46" height="32" patternUnits="userSpaceOnUse"><path d="M4 17q3-1.5 6-.4m21 9q1.8-.8 4.2-.5m-16-19 1.25-.4" fill="none" stroke="#5d9790" stroke-width=".8" opacity=".34"/><circle cx="38" cy="6" r=".65" fill="#66928b" opacity=".46"/><circle cx="16" cy="28" r=".45" fill="#568a82" opacity=".38"/></pattern><linearGradient id="${id}w" x2="85%" y2="100%"><stop stop-color="#c6ddd1"/><stop offset=".45" stop-color="#a9d2ca"/><stop offset="1" stop-color="#87bdb8"/></linearGradient></defs>`;
  }
  function draw(mount,options={}){
    if(!mount||!options.board||!options.state)return;
    const {board,state,goal,trace=[],selectedShip,selectShip,reverse,title}=options;
    const rows=board.rows,cols=rows[0].length,lines=rows.length,small=cols<=3&&lines<=3;
    const left=small?49:40,top=small?37:34,gw=cols*unit,gh=lines*unit,w=left+gw+(small?43:30),h=top+gh+(small?38:29),id='harbor'+ ++chartId;
    const gates={g:state.pos.some(i=>rows.join("")[i]==="p"),n:!state.south,m:!!state.south,h:!!state.high};
    gates.p=gates.g;
    const flow=(reverse===true||reverse==="flow")!==!!state.flip,spin=(reverse==="turn")!==!!state.spin;
    const targets=Array.isArray(goal)?goal:[goal];
    const valid=i=>Number.isInteger(i)&&i>=0&&i<cols*lines;
    const xy=i=>[left+(i%cols+.5)*unit,top+(Math.floor(i/cols)+.5)*unit];
    let hydro='',land='',tiles='',icons='',grid='',axes='',ticks='',routes='',ships='';
    for(let r=0;r<lines;r++)for(let c=0;c<cols;c++){
      const i=r*cols+c,ch=rows[r][c],[x,y]=xy(i),tr=`transform="translate(${x} ${y})"`,coord=String.fromCharCode(65+c)+(r+1);
      if(ch==='#'){const art=island(i+lines*cols);hydro+=`<g ${tr}>${art.hydro}</g>`;land+=`<g ${tr} role="img" aria-label="${coord} 섬"><title>${coord} · 섬</title>${art.land}</g>`;continue;}
      const special=ch in cw || ch in legends, target=targets.includes(i),label=Array.isArray(goal)&&target?board.ships[targets.indexOf(i)].name:board.moor?.[1]===i?board.ships[board.moor[0]].name:null;
      const desc=coord+" "+(legends[spin&&ch==="l"?"r":spin&&ch==="r"?"l":ch]||"해류")+(ch==="p"?(gates.p?" 눌림":" 해제"):ch in gates?(gates[ch]?" 열림":" 닫힘"):"");
      if(special||target){const col=target?'#f6e6bc':ch in cw?'#85bbb6':ch in gates?(gates[ch]?'#b3d69b':'#ebbd9f'):'#e4d9af';tiles+='<rect x="'+(x-unit/2+1)+'" y="'+(y-unit/2+1)+'" width="'+(unit-2)+'" height="'+(unit-2)+'" fill="'+col+'" opacity="'+(target?.82:ch in cw?.44:.58)+'"/>';}
      if(special)icons+='<g '+tr+' role="img" aria-label="'+desc+'"><title>'+desc+'</title><g transform="'+(state.pos.includes(i)||target?'translate(23 -24) scale(.56)':'scale(.95)')+'">'+tile(ch,flow,spin,gates[ch])+'</g></g>';
      if(target)icons+='<g '+tr+' role="img" aria-label="'+coord+' 목적 부두"><title>'+coord+' · 목적 부두</title><g transform="'+(state.pos.includes(i)?'translate(19 19) scale(.53)':'scale(.96)')+'">'+light()+'</g></g>';
      if(label)icons+='<g '+tr+' role="img" aria-label="'+label+'선 '+coord+' 정박장"><rect x="-35" y="-35" width="21" height="21" rx="4" fill="#f9e5a9" stroke="#765336"/><text x="-24.5" y="-19" font-family="Georgia" font-weight="bold" font-size="15" text-anchor="middle" fill="#654720">'+label+'</text></g>';
    }
    for(let c=0;c<=cols;c++){const x=left+c*unit;grid+=`<path d="M${x} ${top}v${gh}"/>`;if(c<cols)axes+=`<text x="${x+unit/2}" y="${top-10}">${String.fromCharCode(65+c)}</text>`;}
    for(let r=0;r<=lines;r++){const y=top+r*unit;grid+=`<path d="M${left} ${y}h${gw}"/>`;if(r<lines)axes+=`<text x="${left-12}" y="${y+unit/2+4}">${r+1}</text>`;}
    for(let i=0;i<=cols*4;i++){const x=left+i*unit/4,s=i%4===0?5:2.5;ticks+=`<path d="M${x} ${top-1}v-${s}m0 ${gh+s+2}v${s}"/>`;}
    for(let i=0;i<=lines*4;i++){const y=top+i*unit/4,s=i%4===0?5:2.5;ticks+=`<path d="M${left-1} ${y}h-${s}m${gw+s+2} 0h${s}"/>`;}
    trace.forEach((seg,i)=>{
      if(!valid(seg.from)||!valid(seg.to)||seg.to===seg.from)return;
      const [x,y]=xy(seg.from),[u,v]=xy(seg.to),dx=u-x,dy=v-y,len=Math.hypot(dx,dy),off=(i%3-1)*2.5,ox=-dy/len*off,oy=dx/len*off,flow=seg.kind==='current',col=flow?'#246e77':seg.kind==='push'?'#775c3c':red;
      const path=`M${x+ox} ${y+oy}L${u+ox} ${v+oy}`;
      routes+=`<path d="${path}" stroke="#f1eacb" opacity=".85" stroke-width="5.5"/><path d="${path}" stroke="${col}" stroke-width="3.2" ${flow?'stroke-dasharray="4 5"':''}/><path d="m-3-3 5 3-5 3" transform="translate(${(x+u)/2+ox} ${(y+v)/2+oy}) rotate(${Math.atan2(dy,dx)*180/Math.PI})" stroke="${col}" stroke-width="2.5"/>`;
    });
    board.ships.forEach((s,i)=>{if(!valid(state.pos[i]))return;const [x,y]=xy(state.pos[i]);ships+=`<g transform="translate(${x} ${y})">${vessel(s,i,selectedShip===i,state.cargo===i,typeof selectShip==='function')}</g>`;});
    mount.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" role="group" aria-labelledby="${id}title" style="display:block;height:auto;max-width:100%"><title id="${id}title">${esc(title||'항로 해도')} · ${cols}열 ${lines}행</title>${texture(id)}<rect width="${w}" height="${h}" fill="url(#${id}w)"/><rect width="${w}" height="${h}" fill="url(#${id}p)"/>${contour(5,gh*.52,1)}${contour(w-8,gh*.42,-1)}${contour(w*.66,h-5,-1)}${hydro}${tiles}<g stroke="#648e87" stroke-width="1.14" opacity=".76">${grid}</g><rect x="${left}" y="${top}" width="${gw}" height="${gh}" fill="none" stroke="#496f69" stroke-width="1.4"/>${land}${icons}<g fill="none" stroke-linejoin="round" stroke-linecap="round">${routes}</g>${ships}<g fill="none" stroke="#577c72" stroke-width=".8">${ticks}</g><g fill="#315e59" text-anchor="middle" font-weight="600" font-family="ui-monospace,monospace" font-size="12">${axes}</g>${compass(w-15,14,.39)}<rect x="5" y="5" width="${w-10}" height="${h-10}" rx=".5" fill="none" stroke="#658c7b" stroke-width=".65" opacity=".7"/><g transform="translate(${left} ${h-14})" stroke="#476e62" stroke-width=".9" fill="#476e62"><path d="M0 0h42m-42-2v4m14-4v4m14-4v4m14-4v4"/><rect width="14" height="2"/><rect x="28" width="14" height="2"/></g></svg>`;
    if(typeof selectShip==='function')mount.querySelectorAll('[data-vessel]').forEach(el=>{
      const act=()=>selectShip(Number(el.getAttribute('data-vessel')));
      el.addEventListener('click',act);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act();}});
    });
  }
  function seaLines(){
    const rng=random(186);let paths='';
    for(let y=88;y<=119;y+=4.3){let x=6+Math.abs(y-99)*2+rng()*4;const end=242-(y-87)*1.3;while(x<end){const len=Math.min(8+rng()*30,end-x);if(len>3)paths+=`<path d="M${n(x)} ${n(y+rng()*1.3)}q${n(len*.27)} -1.6 ${n(len/2)} -.3t${n(len/2)} -.3"/>`;x+=len+3+rng()*8;}}
    return `<g stroke="#47706b" stroke-width=".9" opacity=".88" fill="none">${paths}</g>`;
  }
  function mastheadLight(){
    let hatches='';for(let i=0;i<13;i++)hatches+=`<path d="m${76+i*2.9} ${83+(i%3)*.6} -3 4.2m2 .5-6.3 4.6"/>`;for(let i=0;i<21;i++)hatches+=`<path d="m${133+i*3} ${85+i*.23} -4.5 4.2"/>`;
    return `${seaLines()}<g fill="none" stroke="#426761"><path d="M14 65c12-1 18-5 24-8l16 2 12-7 12 2m77-1 13 2 9-3 15 4 20-1 20 6" opacity=".46" stroke-width=".8"/><path d="M30 39q4-2 7 1 1-4 5-5m130-16q4-1 7 2 3-4 7-4m5 10q3-1 5 1 1-3 5-4" stroke-width="1.3"/></g><path d="M33 89l20-4 13-3 12-1 5-5 11-2 10-4 14-1 6 2 21 1 8 4 21 1 13 7 19 4 12 4-24 1-19-3-21 2-12-3-25 4-13-1-21 4-12-3-20 1Z" fill="#ded8b4" stroke="#365749" stroke-width="1.1"/><path d="m63 85 12-3 14-3 5-4 11-.4 8-4 11 2.8 15-1.1 11 4.4 15 1.7 12 5.4 14 2.7 10 4-25-4.4-24-.8-16-3.4-18 2-8-3-17 1-9 2.8Z" fill="#9da98b" stroke="#6b8066" stroke-width=".7"/><g stroke="#597366" stroke-width=".75" fill="none">${hatches}</g>${pine(90,77,.76)}${pine(98,76,1.05)}${pine(106,75,.85)}${pine(164,79,.72)}${pine(171,80,.63)}<g stroke="#304d45"><path d="m108 73 6.8-49 11.7-.2 8.5 49.1-7.1 2.4-10.1-.3Z" fill="#f3ebce" stroke-width="1.4"/><path d="m110.7 54.3 1.6-10.8q6.1 2.8 16.8-.1l1.9 10.8q-12.1 3.7-20.3.1Zm3.1-20.8.9-7.4 12.2-.1 1.3 7.6q-8.5 2.2-14.4-.1Z" fill="#b65e44" stroke-width=".8"/><path d="M112.2 25h16.5l1.4-2.8h-19.4Z" fill="#c8c7a8" stroke-width="1.1"/><path d="M113.7 21.8V12h13.6v10.1Z" fill="#ead3a0" stroke-width="1.2"/><path d="M110.8 12.1l9.6-6.1 10.3 6.1Z" fill="#ae5b44" stroke-width="1.25"/><path d="M120.5 6V3m-4.1 10v8m4.1-8v8m4-8v8m-14 1V18h20v4" fill="none" stroke-width=".8"/><path d="m115.4 70 .8-8.5q2.1-3.6 4.2 0l.3 9.8Z" fill="#586657"/><path d="m122.7 39-.1-3 2 .1.2 2.8zm-1.9 19 .1-3.1h2.4l.3 3Z" fill="#53665b" stroke-width=".7"/><path d="m125.5 27 7 45.3m-5.6-24.7-1.5 1.2m-9.8-11 1.8-.8m11.4 27.5-2.2 1m2-3.6-3.4 1.2" fill="none" stroke-width=".65"/></g><path d="m128 74 6-9.3 10.7-.8 6.4 7.1v4.2Z" fill="#d4c9a1" stroke="#536657"/><path d="m132.1 66.9 4-4.2 9.6-.5 6.3 7.1-10.8.3-4.6-5.5Z" fill="#ab634a" stroke="#536657" stroke-width=".85"/>`;
  }
  function mastheadShip(){
    return `${seaLines()}<g stroke="#36594f" stroke-width="1.4"><path d="M52 78q48 9 127-2-13 14-35 20l-62-1q-22-8-30-17Z" fill="#b16a4d"/><path d="M63 83q55 6 105-1" fill="none" stroke="#f0e6c8" stroke-width="2"/><path d="M117 80V11m-35 69V38m67 40V36" fill="none" stroke-width="2"/><path d="m114 19-43 52q18 4 42 0Z" fill="#ece3bf"/><path d="m120 22 21 45q-10-3-20 .8Z" fill="#d6c9a4"/><path d="m80 43-25 31q9 2 25-.5Zm72-3 22 32q-10-3-22-.2Z" fill="#e5d4ad"/><path d="m117 12 17 3-17 4Z" fill="#a95137"/><g fill="none" stroke-width=".68"><path d="m113 25-24 43m29-51 57 60m-57-62L56 79m97-34 11 23m-84-22-14 25"/></g></g><g fill="none" stroke="#4a6c63" stroke-width="1.2"><path d="M38 42q4-1 7 2 2-4 7-4m144 4q4-2 8 0 2-4 6-4"/></g>`;
  }
  function motif(name='lighthouse'){
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 248 132" width="248" height="132" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" style="max-width:100%;height:auto"><g stroke-linecap="round" stroke-linejoin="round">${['ship','fleet','multi'].includes(name)?mastheadShip():mastheadLight()}</g></svg>`;
  }
  window.HarborChart={draw,motif};
})();
