import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {test} from "node:test";
import {baseLimit,exchangeLimit,routeRanges,trades,choices, arrived, step, command, match, implies, label, localSeat, visible, reversal, replay} from "../lib/atlas/engine.mjs";

const load = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const puzzles = load("../public/puzzles.json");
const boards = load("../public/multi.json");
const paths = load("./crew-paths.json");

function validState(board,state) {
  assert.equal(new Set(state.pos).size,board.ships.length);
  state.pos.forEach((pos,i)=>{
    const tile=board.rows.join("")[pos];
    assert.ok(tile && tile!=="#");
    const n=state.q[i].length;
    assert.ok(board.ships[i].type==="barge"?n===0:n>=2&&n<=10);
    if(state===board.start){
      const [min,max]=routeRanges[board.ships[i].type];
      assert.ok(n>=min&&n<=max,board.id+" ship "+i);
    }
  });
}

// Exhaust all shallower depths first. No puzzle solution is sent with a board.
function minDepth(board) {
  const seen=new Set();
  let layer=[board.start];
  for(let depth=0;depth<=board.par;depth++){
    if(layer.some(s=>arrived(board,s)))return depth;
    const next=[];
    for(const s of layer){
      validState(board,s);
      const before=JSON.stringify(s);
      for(const x of choices(board,s)){
        const k=JSON.stringify(x.state);
        if(!seen.has(k)){seen.add(k);next.push(x.state)}
      }
      assert.equal(JSON.stringify(s),before);
    }
    layer=next;
  }
  return Infinity;
}

test("53 solo boards have the advertised shortest length",()=>{
  assert.equal(puzzles.daily.length,32);
  assert.equal(puzzles.practice.length,21);
  for(const board of [...puzzles.daily,...puzzles.practice]){
    assert.ok(!board.solution);
    assert.equal(minDepth(board),board.par,board.id);
  }
});

function start(board,n,variant){
  const m=match(board,n,Array.from({length:n},(_,i)=>String(i+1)),variant);
  for(let i=0;i<n;i++){
    const legal=board.candidates.filter(g=>!m.publicGoals.some(k=>implies(k,g)));
    const first=legal[i%legal.length];
    const second=legal.find(g=>!implies(g,first)&&!implies(first,g));
    command(m,i,{type:"seal",words:[first,second].map(g=>label(board,g))});
    const view=visible(m,(i+1)%n);
    assert.ok(!view.goals&&!view.raw&&!view.guesses);
  }
  return m;
}
test("Every crew variant has a joint route to all public goals and its special mission",()=>{
  for(const [j,board] of boards.entries())for(let v=0;v<5;v++)for(const n of [2,3,4]){
    const m=start(board,n,v);
    const path=paths[j*5+v];
    let pos=0;
    while(m.phase!=="finish"){
      const seat=localSeat(m);
      if(m.phase==="guess"){command(m,seat,{type:"guess",skip:true});continue}
      if(pos<path.length)command(m,seat,{type:"move",action:path[pos++]});
      validState(board,m.state);
      command(m,seat,{type:"end"});
    }
    assert.equal(m.publicDone.length,Math.max(3,n),board.name);
    assert.equal(m.log.filter(x=>x.bonus).length,1,board.name);
    assert.equal(m.log.length,n*6);
    assert.ok(visible(m,0).final);
  }
});
test("Tide and turn cards expire after the owner's next turn",()=>{
  for(const effect of ["turn","flow"]){
    const m=start(boards[1],2,0);
    m.cards[0]=true;command(m,0,{type:"end",reverse:effect});
    assert.equal(reversal(m),effect);
    command(m,1,{type:"end"});
    assert.equal(reversal(m),effect);
    assert.ok(m.log.at(-1).reset);
    command(m,0,{type:"end"});
    assert.equal(reversal(m),false);
  }
  const b={rows:[".>..",".r.."],ships:[{type:"normal"}],start:{q:["RULRDU"],pos:[0],cargo:0}};
  assert.equal(step(b,b.start,{ship:0,k:0},"flow").state.pos[0],0);
  assert.equal(step(b,b.start,{ship:0,k:0},"turn").state.pos[0],2);
  const s={...b.start,pos:[4]};
  assert.equal(step(b,s,{ship:0,k:0},"turn").state.q[0][0],"L");
  assert.equal(step(b,s,{ship:0,k:0},"flow").state.q[0][0],"R");
});
test("Barges do not self-propel and blocked attempts are atomic",()=>{
  const b=puzzles.practice[6];
  assert.equal(step(b,b.start,{k:0,ship:1}),undefined);
  const s=structuredClone(b.start);
  assert.equal(step(b,s,{ship:0,k:1,other:1}),undefined);
  assert.deepEqual(s,b.start);
  const r=replay(b,[{ship:0,k:0}]);
  assert.equal(r.trace[0].kind,"push");
  assert.ok(r.last.events.includes("연동 수문 열림"));
});

const pair=(tiles="..",q=["ULRL","DURURLUL"])=>({
  rules:3,booking:true,rows:["....","."+tiles+".","...."],
  ships:[{type:"normal",name:"A"},{type:"liner",name:"B"}],start:{q,pos:[5,6],cargo:0}
});
const change=(k)=>({ship:0,other:1,k});
test("Both lengths set the current limit in either order, including after a refit",()=>{
  for(let a=2;a<=10;a++)for(let b=2;b<=10;b++){
    const cap=baseLimit(a,b);
    assert.equal(cap,baseLimit(b,a));
    assert.ok(cap>=1&&cap<Math.min(a,b));
    assert.equal(cap,Math.min(Math.floor((a+b)/4),a-1,b-1));
  }
  for(const [a,b,n] of [[4,4,2],[4,8,3],[3,9,2],[2,10,1],[10,10,5]])assert.equal(baseLimit(a,b),n);
  const b=pair("Y.",["ULRL","DURURLU"]);
  assert.equal(exchangeLimit(b,b.start,0,1),2);
  assert.ok(!step(b,b.start,change(3)));
  const s=step(b,b.start,{type:"extend",ship:0,dir:"R"}).state;
  assert.deepEqual(s.pos,b.start.pos);
  assert.equal(s.q[0],"ULRLR");
  assert.equal(exchangeLimit(b,s,1,0),3);
  assert.ok(step(b,s,change(3)));
  assert.ok(!step(b,s,change(4)));
  assert.ok(!step(b,s,{type:"extend",ship:0,dir:"RDL"}));
  assert.ok(!step(b,{...s,q:["U".repeat(10),"DD"]},{type:"extend",ship:0,dir:"R"}));
  const yard=pair("S.",["RLU","DD"]);
  const short=step(yard,yard.start,{type:"trim",ship:0}).state;
  assert.equal(short.q[0],"LU");
  assert.ok(!step(yard,short,{type:"trim",ship:0}));
});
test("Trading is directional, atomic, bounded and limited to trade ports",()=>{
  const b=pair(".T",["ULRL","DURURL"]),a={type:"trade",ship:0,other:1,give:1,take:3};
  const s=structuredClone(b.start);
  assert.equal(trades(b,s,0,1).length,6);
  const r=step(b,s,a);
  assert.deepEqual(r.state.q,["URLRLD","UURL"]);
  assert.deepEqual(r.state.pos,[9,6]);
  for(const [give,take] of [[0,2],[2,2],[1,4],[3,-1],[1.2,2]])assert.ok(!step(b,s,{...a,give,take}));
  for(const tiles of ["..","TQ","QT","W."])assert.ok(!step(pair(tiles),s,a));
  assert.ok(!step(b,{...s,q:["ULRL","DUR"]},a));
  assert.ok(!step(b,{...s,q:["U".repeat(9),"DURURL"]},a));
  assert.ok(!step(b,{...s,q:["ULRL",""]},a));
  const blocked={...b,rows:["....","..T.",".#.."]};
  assert.ok(!step(blocked,s,a));
  assert.deepEqual(s,b.start);
});
test("Wide docks, quarantine, separation reservations, copies and archived rules",()=>{
  const b=pair("W.");
  assert.equal(exchangeLimit(b,b.start,0,1),4);
  assert.ok(step(b,b.start,change(4)));
  assert.ok(!step(b,b.start,change(5)));
  assert.equal(exchangeLimit(pair("WQ"),b.start,0,1),0);
  assert.ok(!step(pair("Q."),b.start,change(1)));
  const booked=step(b,b.start,{...change(4),type:"reserve"}).state;
  assert.ok(!booked.met);
  const next=step(b,booked,{ship:0,k:0}).state;
  assert.deepEqual(next.q,["DURU","LRLURLUL"]);
  assert.ok(!next.booking);
  const q=step({...b,rows:[".Q..",...b.rows.slice(1)]},booked,{ship:0,k:0}).state;
  assert.ok(!q.booking);assert.equal(q.q[0],"LRLU");
  const c={...b,rows:[".C..",...b.rows.slice(1)]};
  assert.equal(step(c,b.start,{ship:0,k:0}).state.q[0],"LRLUU");
  const full={...b.start,q:["U".repeat(10),"DL"]};
  assert.equal(step(c,full,{ship:0,k:0}).state.q[0].length,10);
  const old={...pair("..",["ULRLUD","DURURL"]),rules:undefined};
  assert.equal(exchangeLimit(old,old.start,0,1),2);
  assert.ok(!step(old,old.start,change(3)));
  assert.ok(step(old,old.start,change(2)));
  for(const chart of boards)validState(chart,chart.start);
});

test("All 9 multiplayer charts use current 3–5 operation secret objectives",async()=>{
  const {distances}=await import("../scripts/chart-lab.mjs");
  assert.equal(boards.length,9);
  for(const b of boards){
    const {result}=distances(b);
    const candidateKeys=[...result].filter(([,n])=>n>=3&&n<=5).map(([key])=>key);
    assert.deepEqual(new Set(candidateKeys),new Set(b.candidates.map(g=>g.join())),b.name);
  }
});
test("The tutorial examples match the shared rulebook",()=>{
  const [long,trade,extend,trim,wide,copy,release]=puzzles.practice.slice(14);
  assert.equal(exchangeLimit(long,long.start,0,1),3);
  assert.ok(step(long,long.start,change(3)).state.met);
  const s=step(trade,trade.start,{type:"trade",ship:0,other:1,give:1,take:3}).state;
  assert.deepEqual(s.q,["RULULR","DLU"]);
  assert.deepEqual(s.pos,[12,16]);
  assert.ok(step(extend,extend.start,{type:"extend",ship:0,dir:"R"}).state.met);
  assert.ok(step(trim,trim.start,{type:"trim",ship:0}).state.met);
  assert.ok(step(wide,wide.start,change(4)).state.met);
  assert.ok(step(copy,copy.start,{ship:0,k:0}).state.met);
  assert.equal(exchangeLimit(release,release.start,0,1),0);
  assert.ok(step(release,release.start,{ship:0,k:0}).state.met);
});
