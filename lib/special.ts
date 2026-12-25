import { newPiggyRound,playPiggy,tickPiggy,visiblePiggy } from "./piggy-bank";
import type { PiggyMove,PiggyRound,PiggyView } from "./piggy-bank";
import { newCardJanggi,playCardJanggi,tickCardJanggi,visibleCardJanggi } from "./card-janggi";
import type { CardMove,CardRound,CardView } from "./card-janggi";
import { newEquationDuel,playEquationDuel,tickEquationDuel,visibleEquationDuel } from "./equation-duel";
import type { EquationDuel,EquationMove,EquationView } from "./equation-duel";
import { newSignalTrail,playSignalTrail,signalTrailView,tickSignalTrail } from "./signal-trail";
import type { SignalMove,SignalState,SignalView } from "./signal-trail";
import { GameError,newSeat,randomIndex } from "./heavy13";
import type { Room } from "./heavy13";
import { createBundle, matchesTower, stackMoveLimit, traceBundle } from "./puzzles/bundle-tower";
import type { BundleTower } from "./puzzles/bundle-tower";

export const towerGoals=[10,15] as const;
export type TowerGoal=typeof towerGoals[number];
export function isTowerGoal(value:unknown):value is TowerGoal {
  return value===10||value===15;
}

export type TowerAction =
  | {kind:"tower-open";count:number}
  | {kind:"tower-challenge";count:number}
  | {kind:"tower-pass"}
  | {kind:"tower-proof";moves:number[];role:"caller"|"challenger"}
  | {kind:"tower-fold";role:"caller"|"challenger"};

type TowerRound={
  game:"equation-tower";stage:"open"|"challenge"|"proof"|"result";problem:BundleTower;
  opener:number|null; offer:number|null; bids:Record<string,number>; solver:number|null; limit:number|null;
  result:string; witness:number[];goal?:TowerGoal;
};
type Tile = "safe"|"risk";
type ChanceRound={
  game:"russian-roulette"; stage:"pick"|"result";tiles:Tile[]; opened:number[]; turn:number;
  peeked:Record<string,number>;last:ChanceView["last"];
};
type ChanceAction={kind:"chance-open"|"chance-peek";index:number;turn:number};
export type SpecialMove=TowerAction|ChanceAction|SignalMove|EquationMove|PiggyMove|CardMove;
export type SpecialState=TowerRound|ChanceRound|SignalState|EquationDuel|PiggyRound|CardRound;
export type SpecialRoom=Room & {game?:string;solo?:boolean;special?:SpecialState;towerGoal?:TowerGoal};
type TowerView={
  game:"equation-tower";stage:TowerRound["stage"];problem:BundleTower;opener:string|null;offer:number|null;
  submitted:number|null;solver:string|null;limit:number|null;rounds:number;goal:TowerGoal|null;witness:number[];result:string;
};
export type ChanceView={
  game:"russian-roulette";stage:ChanceRound["stage"];actor:string;tiles:(Tile|null)[];
  risksLeft:number;flipsLeft:number;turn:number;rounds:number;privateTile:{index:number;kind:Tile}|null;
  last:{name:string;index:number;kind:Tile}|null;
};
export type SpecialView=TowerView|ChanceView|SignalView|EquationView|PiggyView|CardView;
const chanceRounds=3, turnTime=35000;
function chanceActor(room:SpecialRoom,state:ChanceRound){
  return room.seats[(room.round-1+state.turn)%room.seats.length];
}
function tileLimit(room:SpecialRoom,state:ChanceRound){
  return room.solo?3:state.tiles.length;
}
function openTile(room:SpecialRoom,state:ChanceRound,index:number,now:number){
  const seat=chanceActor(room,state),kind=state.tiles[index];
  seat.score+=kind==="safe"?2:-1;state.opened.push(index);state.turn++;
  state.last={name:seat.name,index,kind};
  if(state.turn>=tileLimit(room,state)){state.stage="result";endRound(room,room.round>=chanceRounds,now);}
  else room.until=room.solo?0:now+turnTime;
}
const openingPoints=1;
function endRound(room:SpecialRoom,complete:boolean,now:number){
  room.phase=complete?"finished":"reveal";
  room.ready=[];
  room.until=room.phase==="finished"||room.solo?0:now+25000;
}
function towerRounds(room:SpecialRoom){return room.seats.length;}
function finishTower(room:SpecialRoom,state:TowerRound,now:number){
  const goal=state.goal;
  const complete=goal===undefined?room.round>=towerRounds(room):room.seats.some(seat=>seat.score>=goal);
  state.stage="result";
  endRound(room,complete,now);
}
function towerScore(room:SpecialRoom,state:TowerRound,now:number,success:boolean){
  const challenged=state.solver!==state.opener;
  if(!success&&challenged){
    state.solver=state.opener;state.limit=state.offer;room.until=now+100000;
    state.result="도전 실패 · 최초 제안자가 풉니다.";return;
  }
  const solver=state.solver===null?null:room.seats[state.solver];
  const opener=state.opener===null?null:room.seats[state.opener];
  const penalty=!!state.goal&&(!success||challenged);
  if(penalty&&opener)opener.score--;
  if(success&&solver){
    const awarded=challenged?(state.goal?2:3):openingPoints;
    solver.score+=awarded;
    state.result=solver.name+"님이 "+state.witness.length+"회에 성공 · +"+awarded+"점";
    if(penalty&&opener)state.result+=" · "+opener.name+"님 −1점";
  }else{
    state.result=penalty?"최초 제안 증명 실패 · −1점":"최초 제안자가 증명하지 못해 이번 라운드는 0점입니다.";
  }
  finishTower(room,state,now);
}
function acceptBid(room:SpecialRoom,state:TowerRound,now:number){
  const seats=room.seats,opener=state.opener;
  if(opener===null)return;
  const offers=seats.map((seat,i)=>({i,bid:state.bids[seat.id]})).filter(entry=>entry.bid>0);
  const lowest=Math.min(...offers.map(entry=>entry.bid));
  const tied=offers.filter(entry=>entry.bid===lowest);
  const best=tied.length>1?tied[randomIndex(tied.length)]:tied[0];
  state.solver=best?.i??state.opener;
  state.limit=best?.bid??state.offer;
  state.stage="proof";room.until=now+100000;
}
export function usesSpecial(game:unknown,solo?:boolean){
  return game==="piggy-bank"||game==="card-janggi"||game==="russian-roulette"||(game==="equation-tower"||game==="equation-traffic")&&!solo;
}
export function nextSpecial(room:SpecialRoom,now:number){
  if(room.game==="piggy-bank"||room.game==="card-janggi"){
    if(room.solo&&room.seats.length===1){
      const count=room.game==="piggy-bank"?3:2;
      room.size=count;
      for(let i=1;i<count;i++)room.seats.push(newSeat("연습 상대 "+i,"bot:"+i));
    }
    if(room.game==="card-janggi"){room.special=newCardJanggi(room,now);return;}
    const previous=room.special?.game==="piggy-bank"?room.special:undefined;
    room.special=newPiggyRound(room,previous,now);
    return;
  }
  if(room.game==="russian-roulette"){
    room.special=newSignalTrail(room,now);
    return;
  }
  if(room.game==="equation-traffic"){room.special=newEquationDuel(room,now);return;}
  const {problem}=createBundle(room.round%2?4:5,true);
  room.special={game:"equation-tower",stage:"open",problem,opener:null,
    offer:null,bids:{},solver:null,limit:null,result:"",witness:[],goal:room.towerGoal??10};
  room.phase="choose";room.ready=[];room.until=now+60000;
}
export function playSpecial(room:SpecialRoom,id:string,move:SpecialMove|undefined,now:number){
  const s=room.special,seat=room.seats.findIndex(candidate=>candidate.id===id);
  if(!s||seat<0||!move||room.phase!=="choose")return false;
  if(s.game==="piggy-bank")return (move.kind==="pig-deposit"||move.kind==="pig-answer"||move.kind==="pig-review")&&playPiggy(room,s,id,move,now);
  if(s.game==="card-janggi")return (move.kind==="janggi-program"||move.kind==="janggi-step"||move.kind==="janggi-discard")&&playCardJanggi(room,s,id,move,now);
  if(s.game==="equation-traffic")return (move.kind==="equation-set"||move.kind==="equation-probe")&&playEquationDuel(room,s,id,move,now);
  if("mode" in s)return move.kind==="signal"&&playSignalTrail(room,s,id,move,now);
  if(s.game==="russian-roulette"){
    if((move.kind!=="chance-open"&&move.kind!=="chance-peek")||move.turn!==s.turn||chanceActor(room,s).id!==id)return false;
    if(!Number.isInteger(move.index)||move.index<0||move.index>=s.tiles.length||s.opened.includes(move.index))throw new GameError("아직 뒤집지 않은 타일을 골라 주세요.");
    if(move.kind==="chance-peek"){
      if(Object.hasOwn(s.peeked,id))return false;
      s.peeked[id]=move.index;
    }else openTile(room,s,move.index,now);
    return true;
  }
  if(s.stage==="open"&&(s.opener===null||seat===s.opener)&&move.kind==="tower-open"){
    if(!Number.isInteger(move.count)||move.count<1||move.count>stackMoveLimit)throw new GameError("예상 이동 횟수를 1~20회로 정해 주세요.");
    s.opener=seat;s.offer=move.count;
    if(move.count===1)acceptBid(room,s,now);
    else {s.stage="challenge";room.until=now+30000;}
    return true;
  }
  if(s.stage==="challenge"&&seat!==s.opener&&(move.kind==="tower-pass"||move.kind==="tower-challenge")){
    if(Object.hasOwn(s.bids,id))return false;
    const count=move.kind==="tower-pass"?0:move.count;
    if(move.kind==="tower-challenge"&&(!Number.isInteger(count)||count<1||count>=s.offer!)){
      throw new GameError("최초 제안보다 적은 이동 횟수를 입력하세요.");
    }
    s.bids[id]=count;
    if(Object.keys(s.bids).length===room.seats.length-1)acceptBid(room,s,now);
    return true;
  }
  if(s.stage==="proof"&&seat===s.solver&&(move.kind==="tower-proof"||move.kind==="tower-fold")){
    if(move.role!==(seat===s.opener?"caller":"challenger"))return false;
    if(move.kind==="tower-fold"){towerScore(room,s,now,false);return true;}
    if(!Array.isArray(move.moves)||!move.moves.length||move.moves.length>s.limit!)throw new GameError("확정한 이동 횟수 이내로 제출하세요.");
    const after=traceBundle(s.problem,move.moves);
    if(!after)throw new GameError("유효한 블록 이동을 제출하세요.");
    const solved=matchesTower(s.problem,after);
    if(!solved&&s.goal===undefined)throw new GameError("목표 층수와 계산값을 먼저 맞춰 주세요.");
    s.witness=solved?[...move.moves]:[];
    towerScore(room,s,now,solved);
    return true;
  }
  return false;
}
export function tickSpecial(room:SpecialRoom,now:number){
  const state=room.special;
  if(!state||!room.until||now<room.until)return false;
  if(room.phase==="reveal"){room.round++;nextSpecial(room,now);return true;}
  if(room.phase!=="choose")return false;
  if(state.game==="piggy-bank")return tickPiggy(room,state,now);
  if(state.game==="card-janggi")return tickCardJanggi(room,state,now);
  if(state.game==="equation-traffic")return tickEquationDuel(room,state,now);
  if("mode" in state)return tickSignalTrail(room,state,now);
  if(state.game==="russian-roulette"){
    const remaining=state.tiles.map((_,i)=>i).filter(i=>!state.opened.includes(i));
    if(!remaining.length)return false;
    openTile(room,state,remaining[randomIndex(remaining.length)],now);return true;
  }
  if(state.stage==="open"){
    if(state.opener!==null){state.offer=stackMoveLimit;acceptBid(room,state,now);}
    else {state.result="이동 횟수를 제안한 사람이 없어 0점입니다.";finishTower(room,state,now);}
    return true;
  }
  if(state.stage==="challenge"){acceptBid(room,state,now);return true;}
  if(state.stage==="proof"){towerScore(room,state,now,false);return true;}
  return false;
}
export function visibleSpecial(room:SpecialRoom,id:string):SpecialView{
  const s=room.special!;
  if(s.game==="piggy-bank")return visiblePiggy(room,s);
  if(s.game==="card-janggi")return visibleCardJanggi(room,s,id);
  if(s.game==="equation-traffic")return visibleEquationDuel(room,s,id);
  if("mode" in s)return signalTrailView(room,s,id);
  if(s.game==="russian-roulette"){
    const index=s.peeked[id];
    return {game:s.game,stage:s.stage,actor:chanceActor(room,s).id,
      tiles:s.tiles.map((kind,i)=>s.opened.includes(i)?kind:null),risksLeft:s.tiles.filter((kind,i)=>kind==="risk"&&!s.opened.includes(i)).length,
      flipsLeft:Math.max(0,tileLimit(room,s)-s.turn),turn:s.turn,rounds:chanceRounds,last:s.last,privateTile:index===undefined?null:{index,kind:s.tiles[index]}};
  }
  return {game:s.game,stage:s.stage,problem:s.problem,opener:s.opener===null?null:room.seats[s.opener].id,offer:s.offer,
    submitted:s.bids[id]??null,solver:s.solver===null?null:room.seats[s.solver].id,limit:s.limit,
    rounds:towerRounds(room),goal:s.goal??null,result:s.result,witness:s.witness};
}
