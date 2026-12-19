import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";
const vite = await createServer({configFile: false, logLevel: "silent", cacheDir: "node_modules/.vite-wall-tests",
  optimizeDeps: {noDiscovery: true, include: []}, server: {middlewareMode: true, hmr: false, watch: null}});
let rules, engine, roomTools, catalog;
try {
  [rules, engine, roomTools, catalog] = await Promise.all(
    ["/lib/wall-go.ts", "/lib/table-engine.ts", "/lib/heavy13.ts", "/lib/game-catalog.ts"].map(path => vite.ssrLoadModule(path)));
} finally { await vite.close(); }
const {newWallBoard, applyWallAction, automaticWallAction, routesFor, territories, edgeBetween, neighbors} = rules;

test("both games deal equal sets and reverse the second placement pass for all three table sizes", () => {
  for (const game of rules.WALL_GAMES) for (const size of rules.WALL_SIZES) {
    const lead = size - 1, board = newWallBoard(game, size, lead);
    const order = Array.from({length: size}, (_, i) => (lead + i) % size);
    for (const owner of [...order, ...order.slice().reverse()]) {
      assert.equal(board.actor, owner);
      applyWallAction(board, owner, automaticWallAction(board));
    }
    assert.equal(board.actor, lead);
    assert.equal(board.phase, "moving");
    for (const owner of order) {
      const own = board.pawns.filter(p => p.owner === owner);
      assert.equal(own.length, size === 2 ? 4 : 2);
      assert.equal(own.filter(p => p.shape === "square").length, game === "wall-go-1" ? 0 : own.length / 2);
      assert.equal(board.breakers[owner], size === 2 ? 0 : 1);
    }
  }
});
function boardWith(game, pawns) {
  return {...newWallBoard(game, 3, 0), phase: "moving", pawns, actor: 0};
}
test("pieces obey distinct shapes, cannot cross occupied cells, and must take a legal path to return", () => {
  for (const [game, shape, destinations] of [
    ["wall-go-1","round",[10,16,17,18,22,23,24,25,26,30,31,32,38]],
    ["wall-go-2","round",[16,17,18,23,25,30,31,32]],
    ["wall-go-2","square",[10,17,22,23,25,26,31,38]]
  ]) {
    const board = boardWith(game, [{owner:0,shape,cell:24}]);
    assert.deepEqual(routesFor(board,24).map(r=>r.to).sort((a,b)=>a-b),destinations);
    board.pawns.push({owner:1,shape:"round",cell:25});
    assert.ok(!routesFor(board,24).some(r=>r.to===25 || r.to===26));
    board.breakers[0]=0; board.walls=neighbors(7,24).map(n=>edgeBetween(n,24));
    assert.equal(routesFor(board,24).length,0);
  }
});
test("breaking a wall validates the route and the build together and charges exactly once", () => {
  const board = boardWith("wall-go-2", [{owner:0,shape:"round",cell:24},{owner:1,shape:"square",cell:40}]);
  const west=edgeBetween(23,24), north=edgeBetween(17,24), build=edgeBetween(16,17);
  board.walls=[west,north];
  const alternatives=routesFor(board,24).filter(r=>r.to===16);
  assert.deepEqual(alternatives.map(r=>r.broken).sort(),[north,west].sort());
  const move={kind:"build",from:24,to:16,broken:north,edge:build}, before=structuredClone(board);
  assert.throws(()=>applyWallAction(board,1,move));
  assert.throws(()=>applyWallAction(board,0,{...move,edge:west}));
  assert.throws(()=>applyWallAction(board,0,{...move,broken:null}));
  assert.deepEqual(board,before);
  applyWallAction(board,0,move);
  assert.equal(board.breakers[0],0); assert.deepEqual(board.walls.sort(),[west,build].sort());
});
test("territory scores include every enclosed cell once and leave empty regions neutral", () => {
  const board=boardWith("wall-go-1",[{owner:0,shape:"round",cell:0},{owner:0,shape:"round",cell:7},
    {owner:1,shape:"round",cell:6},{owner:2,shape:"round",cell:48}]);
  for(let row=0;row<7;row++) board.walls.push(edgeBetween(row*7+1,row*7+2),edgeBetween(row*7+4,row*7+5));
  for(let col=5;col<7;col++) board.walls.push(edgeBetween(14+col,21+col));
  assert.deepEqual(territories(board).scores,[14,6,8]); assert.equal(territories(board).mixed,0);
});
test("all six variants finish with legal turns and bounded, shared territory scores", () => {
  for(const game of rules.WALL_GAMES) for(const size of rules.WALL_SIZES) for(let run=0;run<3;run++) {
    const board=newWallBoard(game,size);
    const limit=2*board.side*(board.side-1)+3*size;
    while(board.phase!=="finished"){
      assert.ok(board.turn<=limit);
      applyWallAction(board,board.actor,automaticWallAction(board));
      assert.equal(new Set(board.walls).size,board.walls.length);
      assert.equal(new Set(board.pawns.map(p=>p.cell)).size,board.pawns.length);
    }
    const {scores}=territories(board);
    assert.ok(scores.reduce((a,b)=>a+b)<=board.side**2);
    for(const owner of rules.rankedOwners(board))assert.ok(owner.score>=owner.largest);
  }
});

test("online tables validate size, enforce turns, recover on timeout, preserve scores and rotate the rematch lead", () => {
  for (const game of rules.WALL_GAMES) for (const size of rules.WALL_SIZES) {
    const now = 1000;
    assert.ok(catalog.supportsSize(game,size));
    assert.ok(!catalog.supportsSize(game,5));
    const host=roomTools.newSeat("A","a"), room={...roomTools.makeRoom("RT23GH",size,host),game};
    assert.throws(()=>engine.startTable(room,now));
    for(let i=1;i<size;i++) roomTools.addSeat(room,roomTools.newSeat("P"+i,"key"+i));
    engine.startTable(room,now);
    const lead=room.wall.lead, match=room.matchId;
    const wrong=room.seats[(lead+1)%size], move=automaticWallAction(room.wall);
    assert.throws(()=>engine.playTable(room,wrong,move,now));
    assert.equal(room.round,1);
    assert.equal(engine.tickTable(room,now+89999),false);
    assert.equal(engine.tickTable(room,now+90000),true);
    assert.equal(room.wall.last.automatic,true);
    const restored=JSON.parse(JSON.stringify(room));
    assert.deepEqual(engine.tableView(restored,host.id).wall,room.wall);
    while(restored.phase!=="finished"){
      engine.playTable(restored,restored.seats[restored.wall.actor],automaticWallAction(restored.wall),now);
    }
    assert.deepEqual(restored.seats.map(s=>s.score),territories(restored.wall).scores);
    for(const seat of restored.seats)engine.readyTable(restored,seat.id,now);
    assert.notEqual(restored.matchId,match);
    assert.equal(restored.wall.lead,(lead+1)%size);
    assert.ok(restored.seats.every(s=>s.score===0));
  }
  for(const game of ["heavy13","secret-code","loop-fence"])assert.equal(catalog.supportsSize(game,2),false);
});
