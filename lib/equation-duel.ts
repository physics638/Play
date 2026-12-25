import { GameError } from "./heavy13";
import type { Room } from "./heavy13";
import { createEquation, decodeEquation, lampsFor, signalAttempts, validEquation, validProbe } from "./puzzles/equation-lights";
import type { EquationFeedback, EquationProblem } from "./puzzles/equation-lights";

export const duelProblem:EquationProblem={kind:"equation-traffic",length:9};
const rounds=3;
const stageTime=300000;

export type EquationMove=
  | {kind:"equation-set";values:number[]}
  | {kind:"equation-probe";values:number[];attempt:number};
type Guesses={rows:EquationFeedback[];done:boolean;points:number};
export type EquationDuel={
  mode:"equation-duel";game:"equation-traffic"; stage:"set"|"guess"|"result";
  autoTargets?:string[];
  answers:Record<string,number[]>; guesses:Record<string,Guesses>;
};
export type EquationView={
  mode:EquationDuel["mode"];game:EquationDuel["game"];stage:EquationDuel["stage"];
  rounds:number;automatic:boolean;own:number[]|null;target:string;assigned:string;
  solution:number[]|null;ready:number;active:boolean;me:Guesses;
};

function targetFor(room:Room,index:number){
  const size=room.seats.length;
  return (index+1+(room.round-1)%(size-1))%size;
}
export function newEquationDuel(room:Room,now:number):EquationDuel{
  room.phase="choose";room.ready=[];room.until=now+stageTime;
  return {mode:"equation-duel",game:"equation-traffic",stage:"set",answers:{},
    guesses:Object.fromEntries(room.seats.map(seat=>[seat.id,{rows:[],done:false,points:0}]))};
}
function complete(room:Room,state:EquationDuel,now:number){
  for(const seat of room.seats)seat.score+=state.guesses[seat.id].points;
  state.stage="result";room.phase=room.round>=rounds?"finished":"reveal";
  room.ready=[];room.until=room.phase==="finished"?0:now+25000;
}
function beginGuesses(room:Room,state:EquationDuel,now:number){
  // Missing setters sit out. Their opponents still get the full guessing window.
  const missing=room.seats.filter(seat=>!state.answers[seat.id]);
  state.autoTargets=missing.map(seat=>seat.id);
  for(const seat of missing){
    state.guesses[seat.id].done=true;
    state.answers[seat.id]=createEquation(duelProblem.length-6).solution;
  }
  if(Object.values(state.guesses).every(history=>history.done)){complete(room,state,now);return;}
  state.stage="guess";room.until=now+stageTime;
}
export function playEquationDuel(room:Room,state:EquationDuel,id:string,move:EquationMove,now:number){
  const index=room.seats.findIndex(seat=>seat.id===id);
  if(index<0)return false;
  if(state.stage==="set"&&move.kind==="equation-set"){
    if(state.answers[id])return false;
    if(!validEquation(duelProblem,move.values))throw new GameError("양쪽의 값이 같은 9칸 등식을 입력해 주세요.");
    state.answers[id]=[...move.values];
    if(Object.keys(state.answers).length===room.seats.length)beginGuesses(room,state,now);
    return true;
  }
  const history=state.guesses[id];
  if(state.stage!=="guess"||move.kind!=="equation-probe"||history.done||move.attempt!==history.rows.length+1)return false;
  if(!validProbe(duelProblem,move.values))throw new GameError("허용된 숫자와 기호로 9칸을 모두 채워 주세요.");
  const answer=state.answers[room.seats[targetFor(room,index)].id];
  const lamps=lampsFor(answer,move.values);
  const solved=decodeEquation(answer)===decodeEquation(move.values);
  history.rows.push({values:[...move.values],lamps});
  if(solved)history.points=signalAttempts+1-history.rows.length;
  history.done=solved||history.rows.length===signalAttempts;
  if(Object.values(state.guesses).every(player=>player.done))complete(room,state,now);
  return true;
}
export function tickEquationDuel(room:Room,state:EquationDuel,now:number){
  if(state.stage==="set"){beginGuesses(room,state,now);return true;}
  if(state.stage==="guess"){complete(room,state,now);return true;}
  return false;
}
export function visibleEquationDuel(room:Room,state:EquationDuel,id:string):EquationView{
  const index=room.seats.findIndex(seat=>seat.id===id);
  const target=room.seats[targetFor(room,index)].id;
  const assigned=room.seats.find((_,i)=>targetFor(room,i)===index)!.id;
  const me=state.guesses[id];
  return {mode:state.mode,game:state.game,stage:state.stage,rounds,automatic:!!state.autoTargets?.includes(target),
    own:state.autoTargets?.includes(id)?null:state.answers[id]??null,target,assigned,
    solution:state.stage==="result"?state.answers[target]??null:null,
    ready:state.stage==="set"?Object.keys(state.answers).length:Object.values(state.guesses).filter(history=>history.done).length,
    active:state.stage==="guess"&&!me.done,me};
}
