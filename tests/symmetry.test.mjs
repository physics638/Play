import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

const vite=await createServer({configFile:false,logLevel:"silent",cacheDir:"node_modules/.vite-symmetry-tests",
  optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false,watch:null}});
let rules, generate, engine, roomTools;
try {
  [rules,{symmetryProblem:generate},engine,roomTools]=await Promise.all(
    ["/lib/puzzles/symmetry.ts","/lib/puzzles/symmetry-generator.ts","/lib/table-engine.ts","/lib/heavy13.ts"]
      .map(path=>vite.ssrLoadModule(path)));
} finally { await vite.close(); }

test("every generated puzzle has connected pieces and an attainable symmetric assembly",()=>{
  for(const round of [1,2,3]){
    const seen=new Set();
    for(let i=0;i<90;i++){
      const {solution,problem}=generate(round);seen.add(JSON.stringify(problem.pieces));
      assert.equal(problem.pieces.length,round+2);
      assert.ok(rules.isSymmetricAnswer(problem,solution));
      for(const piece of problem.pieces){
        assert.ok(piece.length>=2);
        const used=new Set([piece[0]]),queue=[piece[0]];
        for(const [x,y] of queue)for(const c of piece)if(!used.has(c)&&Math.abs(c[0]-x)+Math.abs(c[1]-y)===1){queue.push(c);used.add(c);}
        assert.equal(used.size,piece.length);
      }
    }
    assert.ok(seen.size>10);
  }
});
test("reflection accepts diagonal symmetry, rejects rotation-only shapes, overlaps and corner contact",()=>{
  const problem={kind:"symmetry",pieces:[[[0,0],[1,0]],[[0,0]]]};
  assert.ok(rules.isSymmetricAnswer(problem,[rules.pack(0,0,0),rules.pack(1,0,8)]));
  for(const poses of [[0,256],[7,256+8],[0,256+10],[0,1],[0],[0,1024]])assert.ok(!rules.isSymmetricAnswer(problem,poses));
  assert.ok(!rules.symmetryAxis(new Map([1,2,8,9].map(n=>[n,0]))));
});
test("2–6 players share each deal; alternate valid assemblies score; each room can rematch",()=>{
  for(const n of [2,3,4,5,6]){
    const host=roomTools.newSeat("host","h");
    const room={...roomTools.makeRoom("TEST23",n,host),game:"symmetry"};
    for(let i=1;i<n;i++)roomTools.addSeat(room,roomTools.newSeat("P"+i,String(i)));
    engine.startTable(room,100);
    const match=room.matchId;
    for(const round of [1,2,3]){
      const original=room.puzzle.solution;
      // The reference has a free row above it. Translate up one row to give a different answer.
      const moved=original.map(v=>v-8);
      assert.ok(rules.isSymmetricAnswer(room.puzzle.problem,moved));
      for(const seat of room.seats){
        const view=engine.tableView(room,seat.id);
        assert.deepEqual(view.puzzle.problem,room.puzzle.problem);
        assert.equal(view.puzzle.solution,undefined);
        engine.playTable(room,seat,{attempt:1,values:moved},200);
      }
      assert.equal(room.phase,round===3?"finished":"reveal");
      assert.ok(room.seats.every(s=>s.score===round*3));
      for(const s of room.seats)engine.readyTable(room,s.id,300);
    }
    assert.notEqual(room.matchId,match);
  }
});
