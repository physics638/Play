import { lampsFor,signalAttempts } from "./puzzles/equation-lights";
import { nextSpecial, playSpecial, tickSpecial, usesSpecial, visibleSpecial } from "./special";
import type { SpecialMove, SpecialState, TowerGoal } from "./special";
import { stackMoveLimit } from "./puzzles/bundle-tower";
import { nextVersus, playVersus, tickVersus, versusGame, visibleVersus } from "./versus";
import type { VersusMove, VersusState } from "./versus";
import { recallEnds } from "./puzzles/flags";
import { correctExtraMove, isExtraProblem, validExtraMove } from "./puzzles/extra";
import { acknowledge, advanceClock, GameError, randomIndex, REVEAL_MS, startMatch, submit, visible } from "./heavy13";
import type { Move, Seat } from "./heavy13";
import type { FenceMode, GameId, PuzzleId } from "./game-catalog";
import { isGame, PUZZLE_ROUNDS, puzzleSeconds, supportsSize } from "./game-catalog";
import { layout, isSymmetricAnswer } from "./puzzles/symmetry";
import { makeProblem } from "./puzzles/problems";
import type { GameView, Problem, Progress, PuzzleMove, PuzzleRecord } from "./puzzles/model";

import type { WallAction } from "./wall-go";
import { isWallGame } from "./wall-go";
import { playWallTable, startWallTable, tickWallTable, wallView } from "./wall-table";
import type { WallRoom } from "./wall-table";

type PuzzleState = { recallOpen?:boolean; problem:Problem; solution:number[]; players:Record<string,Progress>; records:PuzzleRecord[] };
export type TableRoom = WallRoom & { game?:GameId; fenceMode?:FenceMode; linkShape?:number; solo?:boolean; puzzle?:PuzzleState; versus?:VersusState; special?:SpecialState; towerGoal?:TowerGoal; wordHands?:number[][] };
function nextPuzzle(room:TableRoom,round:number,now:number) {
  const game=room.game as PuzzleId, mode=room.fenceMode??"course";
  const records=round===1?[]:room.puzzle!.records;
  const prior=room.puzzle?.problem;
  const slots=round>1&&prior?.kind==="secret-code"?(prior.slots??4):5;
  const {problem,solution}=makeProblem(game,round,mode,records,slots,now,room.linkShape);
  const players:Record<string,Progress>={};
  for(const seat of room.seats)players[seat.id]={attempts:0,status:"trying",values:[],points:0};
  room.puzzle={problem,solution,players,records};
  room.round=round;room.phase="choose";room.ready=[];
  room.until=room.solo?0:now+(game==="secret-code"&&slots===4?120:puzzleSeconds(game,mode))*1000;
}
export function startTable(room:TableRoom,now:number) {
  if(isWallGame(room.game)){startWallTable(room,now);return;}
  if(!room.game||room.game==="heavy13"){startMatch(room,now);return;}
  if(!room.solo&&room.seats.length!==room.size)throw new GameError("모든 플레이어가 입장하면 시작할 수 있어요.",409);
  // Draw the first seat once, then rotate throughout the match and across rematches.
  if(!room.solo&&(room.game==="color-link"||(room.game==="russian-roulette"&&room.size>=4))){
    room.initialLead=room.matchId?(room.initialLead+1)%room.size:randomIndex(room.size);
  }
  room.matchId=crypto.randomUUID(); for(const s of room.seats)s.score=0;
  room.special=undefined;
  if(usesSpecial(room.game,room.solo)){
    room.puzzle=undefined;room.versus=undefined;room.round=1;nextSpecial(room,now);return;
  }
  if(versusGame(room.game)&&(room.game==="hidden-word"||!room.solo&&room.seats.length===2)){
    room.puzzle=undefined;
    room.round=1;
    nextVersus(room,now);
  }else{
    room.versus=undefined;
    nextPuzzle(room,1,now);
  }
}
function settle(room:TableRoom,now:number) {
  const puzzle=room.puzzle!;
  if("bundle" in puzzle.problem&&!room.solo){
    const correct=Object.values(puzzle.players).filter(player=>player.status==="correct");
    const best=Math.min(...correct.map(player=>player.estimate??Infinity));
    for(const player of correct)if(player.estimate===best)player.points++;
  }
  const results=room.seats.map(seat=>{
    const {status,points,attempts}=puzzle.players[seat.id];seat.score+=points;
    return {id:seat.id,status,points,attempts};
  });
  puzzle.records.push({round:room.round,problem:puzzle.problem,solution:puzzle.solution,results});
  room.phase=room.round===PUZZLE_ROUNDS?"finished":"reveal";
  room.until=room.solo||room.phase==="finished"?0:now+REVEAL_MS;
  room.ready=[];
}
function validMove(problem:Problem,values:unknown):values is number[] {
  if(!Array.isArray(values)||new Set(values).size!==values.length||!values.every(Number.isInteger))return false;
  if(isExtraProblem(problem))return validExtraMove(problem,values);
  if(problem.kind==="symmetry")return values.length===problem.pieces.length && layout(problem,values)!==null;
  if(problem.kind==="secret-code")return values.length===(problem.slots??4)&&values.every(v=>problem.cards.some(c=>c.value===v));
  return values.length>=4&&values.every(v=>v>=0&&v<2*problem.size*(problem.size+1));
}
export function playTable(room:TableRoom,seat:Seat,move:Move|PuzzleMove|WallAction|VersusMove|SpecialMove|undefined,now:number) {
  if(room.wall){playWallTable(room,seat,move as WallAction,now);return true;}
  if(room.special)return playSpecial(room,seat.id,move as SpecialMove|undefined,now);
  if(room.versus)return playVersus(room,seat.id,move as VersusMove|undefined,now);
  if(!room.puzzle) {
    if(room.pending[seat.id])return false;
    submit(room,seat,move as Move,now);return true;
  }
  const p=room.puzzle,m=move as PuzzleMove,me=p.players[seat.id];
  if(me.status!=="trying")return false;
  if("bundle" in p.problem&&!room.solo&&m?.estimate!==undefined){
    if(me.estimate!==undefined)return false;
    if(!Number.isInteger(m.estimate)||m.estimate<1||m.estimate>stackMoveLimit)throw new GameError("이동 횟수를 1~"+stackMoveLimit+"회 중에 정해 주세요.");
    me.estimate=m.estimate;
    return true;
  }
  const maxAttempts=p.problem.kind==="equation-traffic"?signalAttempts:3;
  if(!m||!Number.isInteger(m.attempt)||m.attempt<1||m.attempt>maxAttempts)throw new GameError("제출 정보가 올바르지 않아요.");
  if(m.attempt<=me.attempts)return false;
  if(m.attempt!==me.attempts+1)throw new GameError("현재 제출 기회를 다시 확인해 주세요.",409);
  if("sequence" in p.problem && now<recallEnds(p.problem) && m.skip!==true)throw new GameError("국기 제시가 끝난 뒤 답을 낼 수 있어요.");
  if(m.skip===true)me.status="skipped";
  else {
    if("bundle" in p.problem&&!room.solo&&me.estimate===undefined)throw new GameError("예상 이동 횟수를 먼저 확정해 주세요.");
    if("bundle" in p.problem&&!room.solo&&Array.isArray(m.values)&&m.values.length>me.estimate!)throw new GameError("확정한 이동 횟수를 넘겼어요.");
    if(!validMove(p.problem,m.values))throw new GameError(isExtraProblem(p.problem)?"답안 칸을 확인해 주세요.":p.problem.kind==="symmetry"?"모든 조각을 겹치지 않게 판 안에 놓아 주세요.":p.problem.kind==="secret-code"?"후보 카드 "+(p.problem.slots??4)+"장을 골라 주세요.":"서로 다른 변 네 개 이상을 그려 주세요.");
    me.attempts=m.attempt;me.values=[...m.values].sort((a,b)=>a-b);
    if(p.problem.kind==="equation-traffic"){
      const feedback={values:me.values,lamps:lampsFor(p.solution,me.values)};
      me.feedback=[...(me.feedback??[]),feedback];
    }
    const correct=isExtraProblem(p.problem)?correctExtraMove(p.problem,me.values,p.solution):p.problem.kind==="symmetry"?isSymmetricAnswer(p.problem,me.values):me.values.length===p.solution.length&&me.values.every((v,i)=>v===p.solution[i]);
    if(correct) {
      me.status="correct";me.points=maxAttempts+1-me.attempts;
    }else if(me.attempts===maxAttempts)me.status="missed";
  }
  if(Object.values(p.players).every(player=>player.status!=="trying"))settle(room,now);
  return true;
}
export function tickTable(room:TableRoom,now:number) {
  if(isWallGame(room.game))return tickWallTable(room,now);
  if(room.special)return tickSpecial(room,now);
  if(room.versus)return tickVersus(room,now);
  if(!room.puzzle)return advanceClock(room,now);
  // Publish the answer grid once, via the normal D1 revision and polling path.
  const {problem,recallOpen}=room.puzzle;
  if(room.phase==="choose"&&"sequence" in problem&&!recallOpen&&
    now>=recallEnds(problem)&&(!room.until||now<room.until)){
    room.puzzle.recallOpen=true;
    return true;
  }
  if(!room.until||now<room.until)return false;
  if(room.phase==="choose"){
    for(const me of Object.values(room.puzzle.players))if(me.status==="trying")me.status="timeout";
    settle(room,now);
  }else if(room.phase==="reveal")nextPuzzle(room,room.round+1,now);
  else return false;
  return true;
}
export function readyTable(room:TableRoom,id:string,now:number) {
  if(room.wall){
    if(room.phase!=="finished"||room.ready.includes(id))return;
    room.ready.push(id);
    if(room.ready.length===room.seats.length)startWallTable(room,now);
    return;
  }
  if(room.special){
    if(!room.ready.includes(id))room.ready.push(id);
    if(room.ready.length===(room.solo?1:room.seats.length)){
      if(room.phase==="finished")startTable(room,now);
      else {room.round++;nextSpecial(room,now);}
    }
    return;
  }
  if(room.versus){
    if(!room.ready.includes(id))room.ready.push(id);
    if(room.ready.length===room.seats.length){
      if(room.phase==="finished")startTable(room,now);
      else {room.round++;nextVersus(room,now);}
    }
    return;
  }
  if(!room.puzzle){acknowledge(room,id,now);return;}
  if(!room.ready.includes(id))room.ready.push(id);
  if(room.ready.length!==room.seats.length)return;
  if(room.phase==="finished")startTable(room,now);
  else nextPuzzle(room,room.round+1,now);
}
export function switchTable(room:TableRoom,game:GameId,opts?:{fenceMode?:FenceMode;towerGoal?:TowerGoal;linkShape?:number}) {
  if(room.solo)throw new GameError("혼자 연습 방에서는 게임을 바꿀 수 없어요.");
  if(room.phase!=="lobby"&&room.phase!=="finished")throw new GameError("대기실이나 게임 종료 후에만 게임을 바꿀 수 있어요.",409);
  if(!isGame(game))throw new GameError("게임을 선택해 주세요.");
  if(!supportsSize(game,room.size))throw new GameError("현재 인원("+room.size+"인)으로 플레이할 수 있는 게임을 골라 주세요.");
  room.game=game;
  room.phase="lobby";
  room.round=0;
  room.matchId="";
  room.until=0;
  room.ready=[];
  room.pending={};
  room.history=[];
  room.piles=[];
  room.puzzle=undefined;
  room.versus=undefined;
  room.special=undefined;
  room.wall=undefined;
  room.wordHands=undefined;
  room.fenceMode=game==="loop-fence"?(opts?.fenceMode??room.fenceMode??"course"):undefined;
  room.towerGoal=game==="equation-tower"?(opts?.towerGoal??10):undefined;
  room.linkShape=game==="color-link"?opts?.linkShape:undefined;
  for(const seat of room.seats){
    seat.score=0;
    seat.hand=[];
    seat.rainbow=0;
    seat.pass=0;
  }
}
export function tableView(room:TableRoom,id:string):GameView {
  if(room.wall)return wallView(room,id);
  const v:GameView={...visible(room,id),game:room.game??"heavy13",solo:!!room.solo};
  if(v.game==="equation-tower"&&!v.solo)v.towerGoal=room.towerGoal??10;
  if(v.game==="loop-fence")v.fenceMode=room.fenceMode??"course";
  if(room.special)v.special=visibleSpecial(room,id);
  if(room.versus)v.versus=visibleVersus(room,id);
  if(room.puzzle) {
    const p=room.puzzle;
    // No single live response contains both the memory reel and the candidates.
    const problem=room.phase==="choose"&&"sequence" in p.problem
      ? p.recallOpen?{...p.problem,sequence:[]}:{...p.problem,choices:[]}
      : p.problem;
    v.puzzle={problem,me:p.players[id],records:p.records};
    v.seats=v.seats.map(s=>({...s,locked:p.players[s.id].status!=="trying"}));
  }
  return v;
}
