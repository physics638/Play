import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

const vite=await createServer({configFile:false,logLevel:"silent",cacheDir:"node_modules/.vite-extra-tests",
  optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false,watch:null}});
let catalog, engine, rooms, puzzles, extra, link, bundles, flags, semanticBank, wordCompare, signals, layouts, janggi;
try {
  [catalog,engine,rooms,puzzles,extra,link,bundles,flags,semanticBank,wordCompare,signals,layouts,janggi] = await Promise.all(
    ["/lib/game-catalog.ts","/lib/table-engine.ts","/lib/heavy13.ts","/lib/puzzles/problems.ts","/lib/puzzles/extra.ts","/lib/puzzles/link.ts","/lib/puzzles/bundle-tower.ts","/lib/puzzles/flags.ts","/lib/puzzles/semantic-bank.ts","/lib/puzzles/word-similarity.ts","/lib/puzzles/equation-lights.ts","/lib/link-layouts.ts","/lib/card-janggi.ts"]
      .map(path=>vite.ssrLoadModule(path)));
} finally { await vite.close(); }

const games=["world-flags","hidden-word","equation-tower","color-link"];
test("all four games consistently generate valid three-round answers",()=>{
  for(const game of games){
    assert.deepEqual(catalog.gameSizes(game),game==="color-link"?[2]:[2,3,4,5,6]);
    for(let i=0;i<35;i++){
      const records=[];
      for(const round of [1,2,3]){
        const record=puzzles.makeProblem(game,round,"course",records);
        records.push(record);
        const {problem,solution}=record;
        assert.equal(problem.kind,game);
        const answer=game==="world-flags"?solution.slice(0,5):solution;
        assert.ok(extra.validExtraMove(problem,answer));
        assert.ok(extra.correctExtraMove(problem,answer,solution));
        if(game!=="color-link")assert.ok(!extra.validExtraMove(problem,answer.slice(1)));
        if(game==="equation-tower"){
          assert.equal(problem.stacks.length,4);
          assert.equal(problem.blocks.length,9);
          assert.equal(problem.height,round+4);
          assert.equal(bundles.solvesInTwoLifts(problem),false);
          assert.ok(!extra.correctExtraMove(problem,[],solution));
        }
        if(game==="world-flags"){
          assert.equal(problem.sequence.length,10);
          assert.equal(problem.choices.length,30);
          assert.equal(solution.length,5);
          assert.equal(new Set(problem.choices.map(flag=>flag[0])).size,problem.choices.length);
          assert.equal(problem.pickCount,5);
          assert.ok(extra.correctExtraMove(problem,[...solution].reverse().slice(0,5),solution));
          const wrongIndex=problem.choices.findIndex(flag=>!problem.sequence.some(seen=>flags.flagGroup(seen[0])===flags.flagGroup(flag[0])));
          assert.ok(!extra.correctExtraMove(problem,[wrongIndex,...solution.slice(1,5)],solution));
        }
        if(game==="hidden-word"){
          assert.equal(problem.associations.length,6);
          assert.ok(!("words" in problem));
          assert.ok(!extra.correctExtraMove(problem,[0xac00],solution));
        }
        if(game==="color-link"){
          assert.equal(problem.side,9);
          assert.ok(problem.blocked.length>0);
          assert.equal(problem.pairs.length,round+3);
          assert.equal(problem.minLength,6);
          assert.equal(problem.fullCoverage,false);
          const paths=link.decodeLink(problem,solution);
          assert.ok(paths.every(path=>path.length>=6));
          assert.ok(solution.length<problem.side**2);
          const reversed = link.encodeLink(problem,paths.map(p=>[...p].reverse()));
          assert.ok(extra.correctExtraMove(problem,reversed,solution));
          [paths[0][0],paths[1][0]]=[paths[1][0],paths[0][0]];
          assert.ok(!extra.correctExtraMove(problem,link.encodeLink(problem,paths),solution));
        }
      }
    }
  }
});

test("new games share one puzzle online, keep answers private before reveal, and finish every round",()=>{
  for(const game of ["world-flags"]){
    const host=rooms.newSeat("진행자","host"), guest=rooms.newSeat("친구","guest");
    const room={...rooms.makeRoom("GAMES",2,host),game};
    rooms.addSeat(room,guest);
    engine.startTable(room,1000);
    for(const round of [1,2,3]){
      assert.equal(room.round,round);
      const a=engine.tableView(room,host.id), b=engine.tableView(room,guest.id);
      assert.deepEqual(a.puzzle.problem,b.puzzle.problem);
      assert.ok(!("solution" in a.puzzle));
      const turnTime=game==="world-flags"?a.puzzle.problem.starts+a.puzzle.problem.sequence.length*a.puzzle.problem.speed:1100;
      if(game==="world-flags")assert.throws(()=>engine.playTable(room,host,{attempt:1,values:room.puzzle.solution},turnTime-1));
      const answer=game==="world-flags"?room.puzzle.solution.slice(0,5):room.puzzle.solution;
      engine.playTable(room,host,{attempt:1,values:answer},turnTime);
      assert.equal(room.phase,"choose");
      engine.playTable(room,guest,{attempt:1,values:answer},turnTime+100);
      assert.equal(room.phase,round===3?"finished":"reveal");
      assert.equal(room.seats[0].score,3*round);
      if(round<3)for(const seat of room.seats)engine.readyTable(room,seat.id,1300);
    }
  }
});

test("standard tower honors operator precedence and can reverse a lifted bundle",()=>{
  const blocks=[{value:5,op:0},{value:3,op:1},{value:2,op:3},{value:3,op:4}];
  const problem={kind:"equation-tower",bundle:true,blocks,stacks:[[3,2,1,0],[],[],[]],height:4,target:7};
  assert.equal(bundles.bundleValue(blocks,problem.stacks[0]),7);
  const actions=[bundles.encodeLift(0,{from:0,to:1,count:3,flip:true})];
  assert.deepEqual(bundles.traceBundle(problem,actions),[[3],[0,1,2],[],[]]);
  actions.push(bundles.encodeLift(1,{from:1,to:0,count:3,flip:true}));
  assert.deepEqual(bundles.traceBundle(problem,actions),problem.stacks);
  assert.equal(bundles.traceBundle(problem,[bundles.encodeLift(0,{from:0,to:0,count:3,flip:false})]),null);
});

function startVersus(game){
  const host=rooms.newSeat("진행자","host"), guest=rooms.newSeat("친구","guest");
  const room={...rooms.makeRoom("VERSUS",2,host),game};
  rooms.addSeat(room,guest);
  engine.startTable(room,1000);
  return {room,host,guest};
}

test("tower awards more for a smaller successful challenge, and falls back to the caller after a failed challenge",()=>{
  const {room,host,guest}=startVersus("equation-tower");
  const setup=bundles.createBundle(2);
  room.special.problem=setup.problem;
  const count=setup.solution.length;
  assert.equal(engine.tableView(room,host.id).special.opener,null);
  assert.ok(engine.playTable(room,guest,{kind:"tower-open",count:count+1},1001));
  assert.equal(engine.tableView(room,host.id).special.opener,guest.id);
  assert.ok(!engine.playTable(room,host,{kind:"tower-open",count:count},1002));
  assert.throws(()=>engine.playTable(room,host,{kind:"tower-challenge",count:count+1},1002));
  engine.playTable(room,host,{kind:"tower-challenge",count},1003);
  assert.equal(engine.tableView(room,guest.id).special.solver,host.id);
  assert.ok(!engine.playTable(room,guest,{kind:"tower-proof",moves:setup.solution,role:"caller"},1004));
  engine.playTable(room,host,{kind:"tower-proof",moves:setup.solution,role:"challenger"},1005);
  assert.deepEqual(room.seats.map(seat=>seat.score),[2,-1]);
  engine.readyTable(room,host.id,1100);engine.readyTable(room,guest.id,1100);
  room.special.problem=setup.problem;
  engine.playTable(room,guest,{kind:"tower-open",count:count+1},1101);
  engine.playTable(room,host,{kind:"tower-challenge",count},1102);
  engine.playTable(room,host,{kind:"tower-fold",role:"challenger"},1103);
  assert.equal(engine.tableView(room,guest.id).special.solver,guest.id);
  engine.playTable(room,guest,{kind:"tower-proof",moves:setup.solution,role:"caller"},1104);
  assert.deepEqual(room.seats.map(seat=>seat.score),[2,0]);
  assert.equal(room.phase,"reveal");
});

test("hidden word shows each hint immediately but keeps the answer private and opens another wave after wrong guesses",()=>{
  const {room,host,guest}=startVersus("hidden-word");
  const offered=engine.tableView(room,host.id).versus.words;
  assert.equal(offered.length,5);
  assert.equal(engine.tableView(room,guest.id).versus.words.length,0);
  assert.equal(engine.playTable(room,guest,{kind:"word-pick",choice:0},1100),false);
  engine.playTable(room,host,{kind:"word-pick",choice:0},1200);
  const word=engine.tableView(room,host.id).versus.secret;
  assert.equal(room.wordHands[0].length,4);
  assert.equal(engine.tableView(room,guest.id).versus.secret,null);
  assert.throws(()=>engine.playTable(room,host,{kind:"word-hint",text:word,wave:1},1210));
  engine.playTable(room,host,{kind:"word-hint",text:"모래 놀이터 비행기",wave:1},1300);
  const mid=engine.tableView(room,guest.id).versus;
  assert.equal(mid.hints.length,0);
  assert.equal(mid.trialScores.length,1);
  assert.equal(mid.trialScores[0].text,"모래 놀이터 비행기");
  assert.equal(engine.playTable(room,host,{kind:"word-finish",wave:1},1350),false);
  assert.equal(engine.tableView(room,guest.id).versus.stage,"clues");
  engine.tickTable(room,room.until);
  const current=engine.tableView(room,guest.id).versus;
  assert.equal(current.stage,"guess");
  assert.equal(current.hints[0].text,"모래 놀이터 비행기");
  assert.ok(current.hints.at(-1).proximity>=95);
  assert.equal(current.secret,null);
  engine.playTable(room,guest,{kind:"word-guess",text:"가나다",wave:1},1400);
  const second=engine.tableView(room,guest.id).versus;
  assert.equal(second.wave,2);
  assert.equal(second.stage,"clues");
  assert.equal(second.history[0].answers[guest.id],"가나다");
  assert.equal(second.secret,null);
  assert.equal(engine.playTable(room,host,{kind:"word-hint",text:"관찰",wave:1},1420),false);
  engine.playTable(room,host,{kind:"word-hint",text:"도구",wave:2},1450);
  engine.tickTable(room,room.until);
  engine.playTable(room,guest,{kind:"word-guess",text:word,wave:2},1500);
  assert.equal(room.phase,"reveal");
  assert.equal(engine.tableView(room,guest.id).versus.secret,word);
  assert.deepEqual(room.seats.map(seat=>seat.score),[1,2]);
  engine.readyTable(room,host.id,1700);engine.readyTable(room,guest.id,1700);
  assert.equal(engine.tableView(room,guest.id).versus.setter,guest.id);
  assert.equal(engine.tableView(room,host.id).versus.words.length,0);
});

test("hidden word moves to guessing at the threshold while keeping earlier hints visible",()=>{
  const {room,host,guest}=startVersus("hidden-word");
  engine.playTable(room,host,{kind:"word-pick",choice:0},1200);
  const preset=room.versus.offer[0];
  engine.playTable(room,host,{kind:"word-hint",text:"대상",wave:1},1300);
  const presetHints=semanticBank.SEMANTIC_BANK.flat()[preset];
  engine.playTable(room,host,{kind:"word-hint",text:presetHints.at(-1),wave:1},1400);
  const view=engine.tableView(room,guest.id).versus;
  assert.equal(view.stage,"guess");
  assert.deepEqual(view.hints.map(hint=>hint.text),["대상",presetHints.at(-1)]);
  assert.ok(view.hints[0].proximity<95);
  assert.ok(view.hints[1].proximity>=95);
});

test("solo hidden word exposes one clue and advances on wrong guesses without another player",()=>{
  const seat=rooms.newSeat("나","me");
  const room={...rooms.makeRoom("VERSES",2,seat),game:"hidden-word",solo:true};
  engine.startTable(room,1000);
  let view=engine.tableView(room,seat.id).versus;
  assert.equal(view.hints.length,1);
  assert.ok(view.hints[0].proximity>=95);
  assert.equal(view.secret,null);
  assert.equal(room.until,0);
  engine.playTable(room,seat,{kind:"word-guess",text:"가나다",wave:1},1400);
  view=engine.tableView(room,seat.id).versus;
  assert.equal(view.wave,2);
  assert.equal(view.hints.length,2);
  assert.equal(view.stage,"guess");
  engine.playTable(room,seat,{kind:"word-guess",text:"가나다",wave:2},1500);
  engine.playTable(room,seat,{kind:"word-guess",text:"가나다",wave:3},1600);
  assert.equal(room.phase,"reveal");
  engine.readyTable(room,seat.id,1800);
  assert.equal(room.round,2);
  assert.equal(engine.tableView(room,seat.id).versus.hints.length,1);
});

test("color link opens with one piece, then two different colors and proves unmatched pieces on shaped boards",()=>{
  const {room}=startVersus("color-link");
  const host=room.seats[room.initialLead],guest=room.seats[1-room.initialLead];
  room.versus.layoutIndex=0;
  const initial=engine.tableView(room,host.id).versus;
  assert.equal(initial.layoutName,"십자");
  assert.ok(initial.problem.blocked.includes(0));
  assert.equal(initial.required,1);
  assert.throws(()=>engine.playTable(room,host,{kind:"link-place",turn:0,tokens:[{color:0,cell:36},{color:1,cell:27}]},1100));
  assert.throws(()=>engine.playTable(room,host,{kind:"link-place",turn:0,tokens:[{color:0,cell:0}]},1100));
  engine.playTable(room,host,{kind:"link-place",turn:0,tokens:[{color:0,cell:36}]},1100);
  const received=engine.tableView(room,guest.id).versus;
  assert.equal(received.tokens.length,1);
  assert.equal(received.actor,guest.id);
  assert.equal(received.required,2);
  assert.throws(()=>engine.playTable(room,guest,{kind:"link-place",turn:1,tokens:[{color:1,cell:27},{color:1,cell:45}]},1200));
  engine.playTable(room,guest,{kind:"link-place",turn:1,tokens:[{color:1,cell:27},{color:2,cell:45}]},1200);
  engine.playTable(room,host,{kind:"link-challenge",turn:3},1300);
  const {problem,actor,stage}=engine.tableView(room,guest.id).versus;
  assert.equal(stage,"prove");
  assert.equal(actor,guest.id);
  assert.ok(problem.pairs.every(pair=>pair.to===null));
  assert.throws(()=>engine.playTable(room,guest,{kind:"link-prove",turn:3,values:link.encodeLink(problem,[[36,37,38,39,40,41],[27,28,29,30,31,32]])},1400));
  engine.playTable(room,guest,{kind:"link-prove",turn:3,values:link.encodeLink(problem,[[36,37,38,39,40,41],[27,28,29,30,31,32],[45,46,47,48,49,50]])},1500);
  assert.equal(room.phase,"reveal");
  assert.equal(guest.score,1);
  engine.readyTable(room,host.id,1600);engine.readyTable(room,guest.id,1600);
  const next=engine.tableView(room,guest.id).versus;
  assert.equal(next.actor,guest.id);
  assert.equal(next.layoutName,"계단");
  assert.notDeepEqual(next.problem.blocked,initial.problem.blocked);
  assert.equal(next.required,1);
});

test("word similarity accepts open Hangul input and gives shared meanings higher scores",()=>{
  const compare=wordCompare.compareKoreanWords;
  assert.ok(compare("사과","배").score>compare("사과","자동차").score);
  assert.equal(compare("엘리베이터","승강기").score,97);
  assert.equal(compare("핸드폰","전자기기").score,96);
  assert.equal(compare("전자 기기","휴대폰").score,96);
  assert.equal(compare("스마트폰","전자 제품").score,96);
  assert.ok(compare("핸드폰","전자기기").score>compare("핸드폰","고래").score);
  assert.ok(compare("사과","과일").score>=95);
  for(const [answer,...clues] of semanticBank.SEMANTIC_BANK.flat()){
    assert.ok(clues.filter(clue=>compare(answer,clue).score>=95).length>=3,answer);
  }
  assert.ok(compare("서랍장관리시설","장난감보관소"));
  assert.equal(compare("사과","apple"),null);
});

test("an existing roulette tile round can finish after publishing the new game",()=>{
  const {room,host,guest}=startVersus("russian-roulette");
  room.special={game:"russian-roulette",stage:"pick",tiles:["safe","safe","risk","safe","risk","safe"],
    opened:[],turn:0,peeked:{},last:null};
  const get=id=>engine.tableView(room,id).special;
  assert.equal(get(host.id).tiles.length,6);
  assert.ok(get(host.id).tiles.every(tile=>tile===null));
  assert.equal(engine.playTable(room,guest,{kind:"chance-peek",index:0,turn:0},1001),false);
  assert.ok(engine.playTable(room,host,{kind:"chance-peek",index:0,turn:0},1001));
  const peek=get(host.id).privateTile;
  assert.equal(peek.index,0);
  assert.equal(get(guest.id).privateTile,null);
  assert.equal(get(host.id).tiles[0],null);
  assert.equal(engine.playTable(room,host,{kind:"chance-peek",index:1,turn:0},1002),false);
  assert.ok(engine.playTable(room,host,{kind:"chance-open",index:0,turn:0},1003));
  assert.equal(get(guest.id).tiles[0],peek.kind);
  assert.equal(room.seats[0].score,peek.kind==="safe"?2:-1);
  assert.equal(engine.playTable(room,guest,{kind:"chance-open",index:1,turn:0},1004),false);
  for(let index=1;index<6;index++){
    const active=index%2?guest:host;
    assert.equal(get(host.id).actor,active.id);
    assert.ok(engine.playTable(room,active,{kind:"chance-open",index,turn:index},1010+index));
  }
  assert.equal(room.phase,"reveal");
  assert.equal(get(host.id).risksLeft,0);
  engine.readyTable(room,host.id,1100);
  engine.readyTable(room,guest.id,1100);
  assert.equal(get(host.id).actor,guest.id);
  assert.ok(get(host.id).tiles.every(tile=>tile===null));
  assert.equal(get(host.id).mode,"signal-trail");
});

test("equation signals grade duplicates once and require mathematically true equations",()=>{
  const {createEquation,encodeEquation,lampsFor,validEquation}=signals;
  assert.equal(lampsFor(encodeEquation("1+11=12"),encodeEquation("1+11=11")).at(-1),"absent");
  assert.deepEqual(lampsFor(encodeEquation("1+11=12"),encodeEquation("12=11+1")),
    ["exact","elsewhere","elsewhere","exact","elsewhere","elsewhere","elsewhere"]);
  for(let round=1;round<=3;round++){
    for(let attempt=0;attempt<150;attempt++){
      const {problem,solution}=createEquation(round);
      assert.equal(solution.length,round+6);
      assert.ok(validEquation(problem,solution));
    }
  }
  const valid=text=>validEquation({kind:"equation-traffic",length:text.length},encodeEquation(text));
  assert.ok(valid("2+3×4=14"));
  assert.ok(valid("3÷2=6÷4"));
  assert.ok(valid("2^3^2=512"));
  assert.ok(!valid("2+3×4=20"));
  assert.ok(!valid("3÷0=1÷0"));
  assert.ok(!valid("2+3×4="));
});

test("equation traffic exchanges private player-authored answers and accepts unrestricted probes",()=>{
  const {room,host,guest}=startVersus("equation-traffic");
  const {encodeEquation}=signals;
  const hostAnswer=encodeEquation("4^12=16^6"),guestAnswer=encodeEquation("5×8-13=27");
  const get=id=>engine.tableView(room,id).special;
  assert.equal(get(host.id).stage,"set");
  assert.equal(get(host.id).assigned,guest.id);
  assert.throws(()=>engine.playTable(room,host,{kind:"equation-set",values:encodeEquation("5×8-13=28")},1001));
  assert.ok(engine.playTable(room,host,{kind:"equation-set",values:hostAnswer},1002));
  assert.equal(get(guest.id).own,null);
  assert.equal(get(guest.id).solution,null);
  assert.ok(engine.playTable(room,guest,{kind:"equation-set",values:guestAnswer},1003));
  assert.equal(get(host.id).stage,"guess");
  const probe=encodeEquation("00+^+=000");
  for(let attempt=1;attempt<=5;attempt++){
    assert.ok(engine.playTable(room,host,{kind:"equation-probe",values:probe,attempt},1004+attempt));
    assert.equal(get(host.id).me.rows.length,attempt);
    assert.equal(get(guest.id).me.rows.length,0);
    assert.equal(get(host.id).solution,null);
  }
  assert.ok(engine.playTable(room,host,{kind:"equation-probe",values:guestAnswer,attempt:6},1010));
  assert.equal(get(host.id).me.points,1);
  assert.equal(room.phase,"choose");
  assert.ok(engine.playTable(room,guest,{kind:"equation-probe",values:hostAnswer,attempt:1},1012));
  assert.equal(room.phase,"reveal");
  assert.deepEqual(get(guest.id).solution,hostAnswer);
  assert.deepEqual(room.seats.map(seat=>seat.score),[1,6]);
});

test("signal trail exposes public readings, keeps private readings and credits secret, and shifts known clues",()=>{
  const {room,host,guest}=startVersus("russian-roulette");
  const get=id=>engine.tableView(room,id).special;
  const play=(seat,turn,action,options={})=>engine.playTable(room,seat,{kind:"signal",turn,action,...options},1001+turn);
  room.special.tiles=["clear","alert","clear","alert","clear","clear"];
  assert.equal(get(host.id).credits,8);
  assert.equal(get(host.id).stage,"survey");
  assert.ok(!play(guest,0,"scan-private",{node:0,other:5}));
  assert.throws(()=>play(host,0,"scan-private",{node:0}),/이웃한 두 칸/);
  assert.throws(()=>play(host,0,"scan-private",{node:0,other:2}),/이웃한 두 칸/);
  assert.ok(play(host,0,"scan-private",{node:0,other:5}));
  assert.deepEqual(get(host.id).log[0].readings.map(reading=>reading.node),[0,5]);
  assert.equal(get(guest.id).log[0].kind,"quiet");
  assert.ok(get(guest.id).tiles.every(tile=>tile===null));
  assert.equal(get(host.id).credits,6);
  assert.equal(get(guest.id).credits,8);
  assert.ok(play(guest,1,"scan-public",{node:3,other:4}));
  assert.equal(get(host.id).tiles[3].tile,"alert");
  assert.ok(play(host,2,"shift",{direction:1}));
  assert.equal(get(guest.id).tiles[3],null);
  assert.equal(get(guest.id).tiles[4].tile,"alert");
  assert.throws(()=>play(guest,3,"scramble",{node:0,other:5}));
  assert.ok(play(guest,3,"scramble",{node:0,other:4}));
  assert.ok(!("pair" in get(host.id).log.at(-1)));
  assert.equal(get(host.id).tiles[4].uncertain,true);
  assert.deepEqual(get(guest.id).log.at(-1).pair,[0,4]);
  assert.deepEqual(get(guest.id).tiles[0],{tile:"alert",uncertain:false});
  assert.throws(()=>play(host,4,"scramble",{node:0,other:4}));
  assert.ok(play(host,4,"wait"));
  assert.ok(!play(host,4,"wait"));
  assert.ok(play(guest,5,"wait"));
  assert.equal(get(host.id).stage,"dock");
  assert.throws(()=>play(host,6,"dock",{node:2}));
  assert.ok(play(host,6,"dock",{node:1}));
  assert.equal(get(host.id).dock,1);
  assert.equal(get(guest.id).dock,null);
  assert.equal(get(guest.id).ready,1);
  assert.deepEqual(get(guest.id).scores,[]);
  assert.ok(play(guest,6,"dock",{node:2}));
  assert.deepEqual(room.seats.map(seat=>seat.score),[3,-2]);
  assert.equal(room.phase,"reveal");
  assert.equal(get(host.id).scores.length,2);
  assert.ok(get(host.id).tiles.every(Boolean));
  engine.readyTable(room,host.id,1100);
  engine.readyTable(room,guest.id,1100);
  assert.equal(get(host.id).actor,guest.id);
  assert.equal(get(host.id).credits,8);
});

test("signal trail can finish in solo play or use deadlines to advance for two through six players",()=>{
  for(let size=1;size<=6;size++){
    const seat=rooms.newSeat("처음","one");
    const room={...rooms.makeRoom("TRAIL",Math.max(2,size),seat),game:"russian-roulette",solo:size===1};
    for(let i=1;i<size;i++)rooms.addSeat(room,rooms.newSeat("친구 "+i,String(i)));
    engine.startTable(room,1000);
    const table=()=>engine.tableView(room,seat.id).special;
    assert.equal(new Set(table().markers.map(marker=>marker.node)).size,size);
    const isCreditMatch=[4,6].includes(size);
    assert.equal(table().creditMatch,isCreditMatch);
    const actions=(isCreditMatch?8:3)*size;
    assert.equal(table().turns,actions);
    for(let i=0;i<actions;i++){
      if(room.solo)assert.ok(engine.playTable(room,seat,{kind:"signal",turn:i,action:"wait"},1001+i));
      else assert.ok(engine.tickTable(room,room.until));
    }
    if(isCreditMatch)assert.equal(table().stage,"result");
    else {
      assert.equal(table().stage,"dock");
      room.special.tiles[table().home]="clear";
      if(room.solo)assert.ok(engine.playTable(room,seat,{kind:"signal",turn:actions,action:"dock",node:table().home},1500));
      else assert.ok(engine.tickTable(room,room.until));
      assert.equal(table().scores[0].gain,4);
    }
    assert.equal(room.phase,"reveal");
  }
});

test("roulette catalog restricts new tables to four or six and settles when half the players spend their credits",()=>{
  assert.deepEqual(catalog.gameSizes("russian-roulette"),[4,6]);
  for(const size of [4,6]){
    const host=rooms.newSeat("방장","host");
    const room={...rooms.makeRoom("SIGNAL",size,host),game:"russian-roulette"};
    for(let i=1;i<size;i++)rooms.addSeat(room,rooms.newSeat("참가자 "+i,String(i)));
    engine.startTable(room,1000);
    const get=()=>engine.tableView(room,host.id).special;
    assert.equal(get().credits,16);
    assert.equal(get().tiles.length,size);
    assert.equal(get().hazards,size===4?1:2);
    assert.equal(get().cutoff,size/2);
    for(let i=0;i<size/2;i++)room.special.credits[room.seats[(room.initialLead+i)%size].id]=1;
    for(let turn=0;turn<size/2;turn++){
      assert.ok(engine.playTable(room,room.seats[(room.initialLead+turn)%size],{kind:"signal",turn,action:"scan-public",node:size-1,other:0},1001+turn));
      assert.deepEqual(get().log.at(-1).readings.map(reading=>reading.node),[size-1,0]);
    }
    assert.equal(room.phase,"reveal");
    assert.equal(get().stage,"result");
    assert.equal(get().depleted,size/2);
    assert.equal(get().scores.filter(item=>item.gain===1).length,size-get().hazards);
  }
});

test("tower deducts a point for a wrong opening proof and can finish at either target score",()=>{
  for(const goal of [10,15]){
    const {room,host,guest}=startVersus("equation-tower");
    const {problem,solution}=bundles.createBundle(2);
    room.towerGoal=goal;
    engine.startTable(room,1000);
    assert.equal(engine.tableView(room,guest.id).special.goal,goal);
    room.special.problem={...problem,target:1000000};
    const count=solution.length;
    engine.playTable(room,host,{kind:"tower-open",count},1001);
    if(count>1)engine.playTable(room,guest,{kind:"tower-pass"},1002);
    assert.ok(engine.playTable(room,host,{kind:"tower-proof",moves:solution,role:"caller"},1003));
    assert.equal(room.seats[0].score,-1);
    assert.equal(room.phase,"reveal");
    engine.readyTable(room,host.id,1100);
    engine.readyTable(room,guest.id,1100);
    room.special.problem=problem;
    room.seats[0].score=goal-1;
    engine.playTable(room,host,{kind:"tower-open",count},1101);
    if(count>1)engine.playTable(room,guest,{kind:"tower-pass"},1102);
    assert.ok(engine.playTable(room,host,{kind:"tower-proof",moves:solution,role:"caller"},1103));
    assert.equal(room.seats[0].score,goal);
    assert.equal(room.phase,"finished");
  }
});

test("color link adds five distinct connected boards after the original five",()=>{
  const {linkLayout,linkLayoutCount}=layouts;
  assert.equal(linkLayoutCount,10);
  assert.deepEqual(Array.from({length:5},(_,i)=>linkLayout(i+5).name),["마름모","육각형","열쇠구멍","빗살","물결"]);
  const masks=new Set();
  for(let i=0;i<linkLayoutCount;i++){
    const {side,blocked}=linkLayout(i);
    const open=new Set(Array.from({length:side**2},(_,cell)=>cell).filter(cell=>!blocked.includes(cell)));
    const visited=new Set([open.values().next().value]);
    for(const cell of visited)for(const candidate of [cell-side,cell+side,cell%side>0?cell-1:-1,cell%side<side-1?cell+1:-1]){
      if(open.has(candidate))visited.add(candidate);
    }
    assert.equal(open.size,visited.size);
    masks.add(blocked.join(","));
  }
  assert.equal(masks.size,10);
});

test("corpus vectors compare related Korean terms outside the hand-authored pairs",()=>{
  const compare=wordCompare.compareKoreanWords;
  for(const [first,related,unrelated] of [
    ["바이올린","첼로","관세"],["관세","수입품","첼로"],["회절","간섭","냉장고"],
    ["배터리","충전기","치과"],["염색체","유전자","골프"]
  ]){
    const close=compare(first,related),far=compare(first,unrelated);
    assert.ok(close.score>=40&&close.score>far.score,`${first} / ${related}: ${close.score}, ${unrelated}: ${far.score}`);
    assert.equal(compare(related,first).score,close.score);
  }
  assert.equal(compare("전기차","배터리").method,"말뭉치 벡터");
  assert.ok(compare("전기차","배터리").score>compare("전기차","치과").score);
});

test("hidden word pays 1, 2 and 3 when everyone misses a wave",()=>{
  const {room,host,guest}=startVersus("hidden-word");
  assert.ok(engine.playTable(room,host,{kind:"word-pick",choice:0},1001));
  const entry=semanticBank.SEMANTIC_BANK.flat()[room.versus.offer[0]];
  for(let wave=1;wave<=3;wave++){
    assert.ok(engine.playTable(room,host,{kind:"word-hint",text:entry[wave+3],wave},1002+wave));
    assert.ok(engine.playTable(room,guest,{kind:"word-guess",text:"므늬크",wave},1012+wave));
    assert.equal(engine.tableView(room,guest.id).versus.setterEarned,wave*(wave+1)/2);
  }
  assert.equal(room.seats[0].score,6);
  assert.equal(room.phase,"reveal");
});

test("advanced tower rounds offer six and seven floors without a one- or two-move solution",()=>{
  const {room,host}=startVersus("equation-tower");
  for(let round=1;round<=2;round++){
    const problem=engine.tableView(room,host.id).special.problem;
    assert.equal(problem.height,round+5);
    assert.equal(bundles.solvesInTwoLifts(problem),false);
    if(round===1){
      assert.ok(engine.tickTable(room,room.until));
      assert.ok(engine.tickTable(room,room.until));
    }
  }
});

test("expanded Korean scorer uses a low-evidence floor and recognizes rarer related words",()=>{
  const compare=wordCompare.compareKoreanWords;
  assert.equal(compare("짗뿌쾅","됴핱핍").method,"자료 부족");
  assert.equal(compare("짗뿌쾅","됴핱핍").score,1);
  const linked=compare("광합성","엽록체");
  assert.ok(linked.score>compare("광합성","의류").score);
  assert.match(linked.reason,/주제/);
  assert.ok(compare("저기압","기상전선").score>compare("저기압","소송").score);
});

test("piggy bank keeps counts secret, checks challenges, replaces opened banks and pays both sides",()=>{
  const {room,host,guest}=startVersus("piggy-bank");
  assert.deepEqual(engine.tableView(room,guest.id).special.banks,[1,2,3]);
  assert.throws(()=>engine.playTable(room,host,{kind:"pig-deposit",bank:0,dark:5,light:0},1001));
  assert.ok(engine.playTable(room,host,{kind:"pig-deposit",bank:0,dark:2,light:1},1002));
  const awaiting=engine.tableView(room,guest.id).special;
  assert.equal(awaiting.stage,"answer");
  assert.deepEqual(awaiting.deposit,{dark:2,light:1});
  assert.equal(awaiting.opened,null);
  assert.equal(engine.playTable(room,host,{kind:"pig-answer",count:1},1003),false);
  assert.ok(engine.playTable(room,guest,{kind:"pig-answer",count:2},1004));
  assert.ok(engine.playTable(room,host,{kind:"pig-review",challenge:true},1005));
  assert.deepEqual(engine.tableView(room,guest.id).special.opened,{dark:3,light:2});
  assert.deepEqual(room.seats.map(seat=>seat.score),[1,-1]);
  engine.readyTable(room,host.id,1100);engine.readyTable(room,guest.id,1100);
  assert.deepEqual(engine.tableView(room,guest.id).special.banks,[4,2,3]);
  assert.equal(engine.tableView(room,guest.id).special.opened,null);
  assert.ok(engine.playTable(room,guest,{kind:"pig-deposit",bank:1,dark:1,light:1},1101));
  assert.ok(engine.playTable(room,host,{kind:"pig-answer",count:2},1102));
  assert.ok(engine.playTable(room,guest,{kind:"pig-review",challenge:true},1103));
  assert.deepEqual(room.seats.map(seat=>seat.score),[1,-2]);
});

test("existing three-card rooms keep their rules through captain capture",()=>{
  const {room,host,guest}=startVersus("card-janggi");
  const get=seat=>engine.tableView(room,seat.id).special;
  room.special.first=0;
  delete room.special.fiveCards;
  assert.throws(()=>engine.playTable(room,host,{kind:"janggi-program",turn:0,cards:[0,0,1]},1001));
  assert.ok(engine.playTable(room,host,{kind:"janggi-program",turn:0,cards:[0,1,3]},1002));
  assert.deepEqual(get(guest).ownProgram,[]);
  assert.equal(get(guest).motion,null);
  assert.equal(get(guest).opponentMotion,null);
  assert.ok(engine.playTable(room,guest,{kind:"janggi-program",turn:0,cards:[2,3,1]},1003));
  assert.equal(get(guest).motion,0);
  assert.equal(get(host).opponentMotion,2);
  assert.throws(()=>engine.playTable(room,host,{kind:"janggi-step",turn:0,from:29,to:17},1004));
  assert.ok(janggi.cardTargets(room.special.board,29,0).includes(23));
  assert.ok(engine.playTable(room,host,{kind:"janggi-step",turn:0,from:29,to:23},1005));
  assert.equal(get(host).motion,2);
  assert.ok(engine.playTable(room,guest,{kind:"janggi-step",turn:1,from:6,to:18},1006));
  room.special.board[14]={side:1,rank:"captain"};
  room.special.board[2]=null;
  assert.ok(engine.playTable(room,host,{kind:"janggi-step",turn:2,from:23,to:16},1007));
  assert.ok(engine.playTable(room,guest,{kind:"janggi-discard",turn:3},1008));
  assert.ok(engine.playTable(room,host,{kind:"janggi-step",turn:4,from:16,to:8},1009));
  assert.ok(engine.playTable(room,guest,{kind:"janggi-discard",turn:5},1010));
  assert.equal(get(host).stage,"program");
  assert.ok(engine.playTable(room,host,{kind:"janggi-program",turn:6,cards:[0,1,3]},1011));
  assert.ok(engine.playTable(room,guest,{kind:"janggi-program",turn:6,cards:[1,0,3]},1012));
  assert.ok(engine.playTable(room,host,{kind:"janggi-step",turn:6,from:8,to:14},1013));
  assert.equal(get(host).winner,host.id);
  assert.equal(get(host).finishReason,"capture");
  assert.equal(room.phase,"finished");
});

test("card janggi opens with five cards and four for the follower, then resets to five each",()=>{
  const {room,host,guest}=startVersus("card-janggi");
  const get=seat=>engine.tableView(room,seat.id).special;
  room.special.first=1;
  const five=[0,1,2,3,4],four=[4,3,2,1];
  assert.equal(get(host).cardCount,5);
  assert.equal(get(host).programSize,4);
  assert.equal(get(guest).programSize,5);
  assert.throws(()=>engine.playTable(room,host,{kind:"janggi-program",turn:0,cards:five},1001));
  assert.throws(()=>engine.playTable(room,guest,{kind:"janggi-program",turn:0,cards:[0,1,2,3,3]},1001));
  assert.ok(engine.playTable(room,guest,{kind:"janggi-program",turn:0,cards:five},1002));
  assert.equal(get(host).opponentMotion,null);
  assert.deepEqual(get(host).ownProgram,[]);
  assert.ok(engine.playTable(room,host,{kind:"janggi-program",turn:0,cards:four},1003));
  assert.equal(get(guest).active,guest.id);
  assert.equal(get(guest).opponentMotion,4);
  for(let turn=0;turn<9;turn++){
    const seat=turn%2===0?guest:host;
    assert.equal(get(seat).stage,"move");
    assert.notEqual(get(seat).motion,null);
    assert.ok(engine.playTable(room,seat,{kind:"janggi-discard",turn},1004+turn));
  }
  assert.equal(get(host).stage,"program");
  assert.equal(get(host).programSize,5);
  assert.equal(get(guest).programSize,5);
  assert.throws(()=>engine.playTable(room,host,{kind:"janggi-program",turn:9,cards:four},1013));
  assert.ok(engine.playTable(room,host,{kind:"janggi-program",turn:9,cards:five},1013));
  assert.ok(engine.playTable(room,guest,{kind:"janggi-program",turn:9,cards:five},1014));
  assert.equal(get(host).stage,"move");
  assert.equal(get(host).active,host.id);
});

test("the fifth card moves two diagonal squares only if the intervening square is empty",()=>{
  const board=Array(36).fill(null);
  board[0]={side:0,rank:"scout"};
  board[14]={side:1,rank:"guard"};
  assert.deepEqual(janggi.cardTargets(board,0,4),[14]);
  board[7]={side:1,rank:"scout"};
  assert.deepEqual(janggi.cardTargets(board,0,4),[]);
});

test("both new games have solo bots and finish or advance without a bot ready vote",()=>{
  for(const game of ["piggy-bank","card-janggi"]){
    const host=rooms.newSeat("나","me");
    const room={...rooms.makeRoom("PRACTICE",2,host),game,solo:true};
    engine.startTable(room,1000);
    let state=engine.tableView(room,host.id).special;
    assert.ok(room.seats.length>1);
    if(game==="piggy-bank"){
      assert.ok(engine.playTable(room,host,{kind:"pig-deposit",bank:0,dark:1,light:1},1001));
      assert.equal(engine.tableView(room,host.id).special.stage,"review");
      assert.ok(engine.playTable(room,host,{kind:"pig-review",challenge:false},1002));
      assert.equal(room.phase,"reveal");
      engine.readyTable(room,host.id,1002);
      assert.equal(room.round,2);
    }else{
      let actions=0;
      while(room.phase!=="finished"&&actions++<40){
        state=engine.tableView(room,host.id).special;
        if(state.stage==="program"){
          const cards=Array.from({length:state.programSize},(_,i)=>i);
          assert.ok(engine.playTable(room,host,{kind:"janggi-program",turn:state.turn,cards},1000+actions));
        }
        else {
          assert.equal(state.active,host.id);
          assert.ok(engine.playTable(room,host,{kind:"janggi-discard",turn:state.turn},1000+actions));
        }
      }
      assert.equal(room.phase,"finished");
      engine.readyTable(room,host.id,1110);
      assert.equal(engine.tableView(room,host.id).special.stage,"program");
    }
  }
});

test("piggy bank passes to the selected player and all eligible reviewers can pass or challenge",()=>{
  const host=rooms.newSeat("방장","one"),left=rooms.newSeat("첫째","two"),right=rooms.newSeat("둘째","three");
  const room={...rooms.makeRoom("PIG",3,host),game:"piggy-bank"};
  rooms.addSeat(room,left);rooms.addSeat(room,right);
  engine.startTable(room,1000);
  const pile={kind:"pig-deposit",bank:0,dark:1,light:0};
  assert.throws(()=>engine.playTable(room,host,{...pile,recipient:host.id},1001));
  assert.ok(engine.playTable(room,host,{...pile,recipient:right.id},1002));
  assert.equal(engine.tableView(room,left.id).special.answerer,right.id);
  assert.equal(engine.playTable(room,left,{kind:"pig-answer",count:2},1003),false);
  assert.ok(engine.playTable(room,right,{kind:"pig-answer",count:1},1004));
  assert.equal(engine.playTable(room,right,{kind:"pig-review",challenge:true},1005),false);
  assert.ok(engine.playTable(room,host,{kind:"pig-review",challenge:false},1006));
  assert.equal(engine.tableView(room,left.id).special.stage,"review");
  assert.deepEqual(engine.tableView(room,left.id).special.passed,[host.id]);
  assert.ok(engine.playTable(room,left,{kind:"pig-review",challenge:true},1007));
  assert.deepEqual(room.seats.map(seat=>seat.score),[0,1,-1]);
  assert.deepEqual(engine.tableView(room,host.id).special.opened,{dark:2,light:1});
  for(const seat of room.seats)engine.readyTable(room,seat.id,1100);
  assert.ok(engine.playTable(room,left,{...pile,recipient:host.id},1101));
  assert.ok(engine.playTable(room,host,{kind:"pig-answer",count:1},1102));
  assert.ok(engine.playTable(room,left,{kind:"pig-review",challenge:false},1103));
  assert.ok(engine.playTable(room,right,{kind:"pig-review",challenge:false},1104));
  assert.equal(room.phase,"reveal");
  assert.deepEqual(room.seats.map(seat=>seat.score),[0,1,-1]);
  assert.equal(engine.tableView(room,host.id).special.opened,null);
});

test("card janggi also wins by moving the captain onto the opponent's starting square",()=>{
  const {room,host,guest}=startVersus("card-janggi");
  room.special.first=0;
  engine.playTable(room,host,{kind:"janggi-program",turn:0,cards:[0,1,2,3,4]},1001);
  engine.playTable(room,guest,{kind:"janggi-program",turn:0,cards:[2,1,0,4]},1002);
  const [ownHome,enemyHome]=janggi.captainHomes;
  room.special.board[8]=room.special.board[ownHome];
  room.special.board[ownHome]=null;
  room.special.board[5]=room.special.board[enemyHome];
  room.special.board[enemyHome]=null;
  assert.ok(engine.playTable(room,host,{kind:"janggi-step",turn:0,from:8,to:enemyHome},1003));
  assert.equal(room.special.board[5].rank,"captain");
  assert.equal(engine.tableView(room,guest.id).special.finishReason,"home");
  assert.equal(engine.tableView(room,guest.id).special.winner,host.id);
  assert.equal(room.phase,"finished");
});

function fullTable(game,size){
  const host=rooms.newSeat("Player 1","key1");
  const room={...rooms.makeRoom("TABLE2",size,host),game};
  for(let i=2;i<=size;i++)rooms.addSeat(room,rooms.newSeat("Player "+i,"key"+i));
  return room;
}

for(const game of catalog.GAME_IDS){
  test(game+": every multiplayer size can finish, serialize and rematch",()=>{
    for(const size of catalog.gameSizes(game)){
      const room=fullTable(game,size);
      engine.startTable(room,1000);
      const firstMatch=room.matchId;
      const lead=room.initialLead;
      const priorities=room.seats.map(()=>0);
      for(let n=0;n<400&&room.phase!=="finished";n++){
        for(const seat of room.seats){
          const view=JSON.parse(JSON.stringify(engine.tableView(room,seat.id)));
          assert.equal(view.me.id,seat.id);
          assert.ok(view.seats.every(s=>!("key" in s)&&!("hand" in s)));
        }
        assert.ok(room.until>0);
        if(game==="heavy13"&&room.phase==="choose")priorities[room.first]++;
        if(game==="equation-tower"&&room.phase==="choose"){
          // A score race cannot finish by idling. Use a known valid proof on every turn.
          const {problem,solution}=bundles.createBundle(4,true);
          room.special.problem=problem;
          const now=room.until-1000;
          assert.ok(engine.playTable(room,room.seats[0],{kind:"tower-open",count:solution.length},now));
          for(const seat of room.seats.slice(1))engine.playTable(room,seat,{kind:"tower-pass"},now+1);
          assert.ok(engine.playTable(room,room.seats[0],{kind:"tower-proof",moves:solution,role:"caller"},now+2));
        }else{
          assert.ok(engine.tickTable(room,room.until),game+" "+size+" "+room.phase);
        }
      }
      assert.equal(room.phase,"finished");
      assert.ok(room.seats.every(s=>Number.isFinite(s.score)));
      if(game==="heavy13")assert.ok(priorities.every(value=>value===2));
      for(const seat of room.seats)engine.readyTable(room,seat.id,50000000);
      assert.notEqual(room.matchId,firstMatch);
      assert.equal(room.phase,"choose");
      assert.ok(room.seats.every(s=>s.score===0));
      if(["color-link","russian-roulette"].includes(game))assert.equal(room.initialLead,(lead+1)%size);
    }
  });
}

test("a missing setter cannot deny another player's equation round",()=>{
  for(const size of [2,3,4,5,6]){
    const room=fullTable("equation-traffic",size);
    engine.startTable(room,1000);
    const [host,missing]=room.seats;
    for(const seat of room.seats.filter(s=>s!==missing))
      engine.playTable(room,seat,{kind:"equation-set",values:signals.encodeEquation("5×8-13=27")},1001);
    engine.tickTable(room,room.until);
    const mine=engine.tableView(room,host.id).special;
    assert.ok(mine.automatic&&mine.active);
    assert.equal(mine.solution,null);
    assert.equal(engine.tableView(room,missing.id).special.own,null);
    assert.equal(engine.tableView(room,missing.id).special.active,false);
    const values=room.special.answers[missing.id];
    assert.ok(signals.validEquation({length:9},values));
    assert.ok(engine.playTable(room,host,{kind:"equation-probe",values,attempt:1},room.until-1));
    assert.equal(engine.tableView(room,host.id).special.me.points,6);
  }
});

test("chosen Color Link layout starts the match and rotates on the next board",()=>{
  for(let shape=0;shape<layouts.linkLayoutCount;shape++){
    const room=fullTable("color-link",2);
    room.linkShape=shape;
    engine.startTable(room,1000);
    assert.equal(room.versus.layoutIndex,shape);
    engine.tickTable(room,room.until);
    engine.tickTable(room,room.until);
    assert.equal(room.versus.layoutIndex,(shape+1)%layouts.linkLayoutCount);
  }
});

test("only the joint lowest bidders are eligible for the tower proof",()=>{
  const room=fullTable("equation-tower",4);
  engine.startTable(room,1000);
  engine.playTable(room,room.seats[0],{kind:"tower-open",count:8},1001);
  for(const [i,count] of [6,4,4].entries())
    engine.playTable(room,room.seats[i+1],{kind:"tower-challenge",count},1002+i);
  assert.ok([2,3].includes(room.special.solver));
  assert.equal(room.special.limit,4);
});

test("flag candidates and the memory reel are delivered in separate phases",()=>{
  const room=fullTable("world-flags",2);
  engine.startTable(room,1000);
  const view=()=>engine.tableView(room,room.host).puzzle.problem;
  const end=flags.recallEnds(view());
  assert.equal(view().sequence.length,10);
  assert.equal(view().choices.length,0);
  assert.equal(engine.tickTable(room,end-1),false);
  assert.equal(engine.tickTable(room,end),true);
  assert.equal(engine.tickTable(room,end+1),false);
  assert.equal(view().sequence.length,0);
  assert.equal(view().choices.length,30);
  for(const seat of room.seats)engine.playTable(room,seat,{values:room.puzzle.solution,attempt:1},end+2);
  assert.equal(room.phase,"reveal");
  assert.equal(view().sequence.length,10);
  assert.deepEqual(room.seats.map(s=>s.score),[3,3]);
});
