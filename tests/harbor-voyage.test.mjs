import { test } from "node:test";
import assert from "node:assert/strict";
import pack from "../public/harbor/puzzles.json" with {type:"json"};
import charts from "../public/harbor/multi.json" with {type:"json"};
import { dailyChart,lessonStep,guide } from "../lib/harbor/guide.mjs";
import { choices,arrived,match,command,visible,implies,label,replay } from "../lib/harbor/engine.mjs";

function shortest(board){
  let layer=[board.start];
  const seen=new Set();
  for(let depth=1;depth<=board.par;depth++){
    const next=[];
    for(const origin of layer){
      for(const {state} of choices(board,origin)){
        if(arrived(board,state))return depth;
        if(depth===board.par)continue;
        const key=JSON.stringify(state);
        if(!seen.has(key)){seen.add(key);next.push(state);}
      }
    }
    layer=next;
  }
  return Infinity;
}
test("every daily and practice chart has exactly the advertised shortest route",()=>{
  for(const b of [...pack.daily,...pack.practice])assert.equal(shortest(b),b.par,b.id);
});
test("the two guided moves win the intro, and daily navigation wraps in both directions",()=>{
  const b=pack.practice[0],moves=[{ship:0,k:0}];
  assert.equal(lessonStep(b,[]),"start");
  assert.equal(lessonStep(b,moves),"swap");
  assert.equal(lessonStep(b,[{ship:1,k:0}]),"retry");
  assert.ok(arrived(b,replay(b,[...moves,{ship:0,other:1,k:1}]).state));
  assert.equal(dailyChart(pack.daily,"2026-12-07"),pack.daily.at(-1));
  assert.equal(dailyChart(pack.daily,"2027-01-09"),pack.daily[0]);
  for(const lang of ["ko","en","ja","zh"])
    for(const key of Object.keys(guide.ko))assert.ok(guide[lang][key]);
});
test("9 crew charts × 2–4 players keep private goals hidden, advance six rounds and enforce qualification",()=>{
  for(const board of charts)for(const size of [2,3,4]){
    const m=match(board,size,Array.from({length:size},(_,i)=>"Seat"+i));
    const legal=board.candidates.filter(g=>!m.publicGoals.some(p=>implies(p,g)));
    const first=legal[0],other=legal.find(g=>!implies(g,first)&&!implies(first,g));
    const words=[first,other].map(g=>label(board,g));
    for(let i=0;i<size;i++)command(m,i,{type:"seal",words});
    for(let round=1;round<=6;round++){
      assert.equal(m.round,round);
      for(let i=0;i<size;i++){
        const view=visible(m,i);
        assert.equal(view.turn,i);
        assert.deepEqual(view.myRaw,words);
        assert.ok(!("raw" in view)&&!("goals" in view)&&!("final" in view));
        command(m,i,{type:"end"});
      }
      if(round===3||round===5)for(let i=0;i<size;i++)command(m,i,{type:"guess",skip:true});
    }
    assert.equal(m.phase,"finish");
    assert.deepEqual(visible(m,0).final.winners,[]);
    m.publicDone=m.publicGoals.map((_,i)=>i);
    m.hits[1]=[0];
    m.scores[0]=99;
    assert.deepEqual(visible(m,0).final.winners,[1]);
  }
});
