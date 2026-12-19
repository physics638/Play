import assert from "node:assert/strict";
import { test } from "node:test";
import { beginTrace, clueEdges, edgeEnds, nearestEdge, paintFor, painted, traceTo } from "../lib/fence-drawing.ts";

test("a single fast stroke reaches each edge, turns and closes the loop", () => {
  for (const n of [3,4,5,10,15]) {
    const trace=beginTrace(n,{x:0,y:0});
    for(const [x,y] of [[n,0],[n,n],[0,n],[0,0]])traceTo(n,trace,{x,y});
    assert.equal(trace.edges.size,4*n);
    assert.deepEqual(trace.peg,{x:0,y:0});
    for(const id of trace.edges){
      const [a,b]=edgeEnds(n,id);
      assert.ok((a.x===b.x&&(a.x===0||a.x===n))||(a.y===b.y&&(a.y===0||a.y===n)));
    }
  }
});
test("reversals paint a segment once, diagonals do not create hidden corners",()=>{
  const trace=beginTrace(3,{x:0,y:0});
  traceTo(3,trace,{x:1,y:1});
  assert.equal(trace.edges.size,0);
  const straight=beginTrace(3,{x:0,y:0});
  traceTo(3,straight,{x:2.05,y:.06});traceTo(3,straight,{x:.04,y:.06});
  assert.deepEqual([...straight.edges],[0,1]);
  assert.deepEqual(straight.peg,{x:0,y:0});
});
test("both midpoint directions and tap targets use the same numbered edges",()=>{
  for(const n of [3,4,5,10,15]){
    for(let id=0;id<2*n*(n+1);id++){
      const [a,b]=edgeEnds(n,id),center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      assert.equal(nearestEdge(n,center),id);
      for(const end of [a,b]){
        const trace=beginTrace(n,center);traceTo(n,trace,end);
        assert.deepEqual([...trace.edges],[id]);
      }
    }
    assert.deepEqual(clueEdges(n,n*n-1),[n*n-1,n*(n+1)-1,2*n*(n+1)-2,2*n*(n+1)-1]);
  }
});
test("a stroke is one immutable draft and crosses, lines and eraser stay consistent",()=>{
  const before={values:[0,2],marks:[1,8]};
  assert.equal(paintFor("line",before,0),"remove-line");
  const line=painted(before,[1,3],paintFor("line",before,1));
  assert.deepEqual(line,{values:[0,1,2,3],marks:[8]});
  assert.deepEqual(painted(line,[2,4],paintFor("mark",line,2)),{values:[0,1,3],marks:[2,4,8]});
  assert.deepEqual(painted(line,[1,8],"erase"),{values:[0,2,3],marks:[]});
  assert.deepEqual(before,{values:[0,2],marks:[1,8]});
});

test("the visible outer half of a corner peg starts a stroke",()=>{
  const trace=beginTrace(3,{x:-0.08,y:-0.08});
  traceTo(3,trace,{x:3.02,y:-0.04});
  assert.deepEqual([...trace.edges],[0,1,2]);
});
