import { GameError, randomIndex } from "./heavy13";
import type { Room, Seat } from "./heavy13";

type PigRoom=Room & {solo?:boolean};
type Coins={dark:number;light:number};
type Bank=Coins & {serial:number};
type Stage="deposit"|"answer"|"review"|"result";
export type PiggyMove=
  | {kind:"pig-deposit";bank:number;dark:number;light:number;recipient?:string}
  | {kind:"pig-answer";count:number}
  | {kind:"pig-review";challenge:boolean};
export type PiggyRound={
  game:"piggy-bank";stage:Stage;banks:Bank[];bank:number|null;serial:number;
  deposit:Coins|null;answer:number|null;opened:Coins|null;summary:string;
  recipient?:string;passed?:string[];
};
export type PiggyView={
  game:"piggy-bank";stage:Stage;banks:number[];bank:number|null;rounds:number;actor:string|null;
  depositor:string;answerer:string;reviewers:string[];passed:string[];color:keyof Coins;deposit:Coins|null;
  answer:number|null;opened:Coins|null;summary:string;
};

function players(room:PigRoom,state:PiggyRound){
  const size=room.seats.length, lead=(room.round-1)%size;
  const depositor=room.seats[lead];
  const answerer=room.seats.find(seat=>seat.id===state.recipient)??room.seats[(lead+1)%size];
  const reviewers=state.passed?room.seats.filter(seat=>seat.id!==answerer.id):[room.seats[(lead+2)%size]];
  return {depositor,answerer,reviewers};
}
function requestedColor(room:PigRoom):keyof Coins{
  const position=room.round-1,size=room.seats.length;
  return ((position%size)+Math.floor(position/size))%2===0?"dark":"light";
}
function actorFor(room:PigRoom,state:PiggyRound){
  const {depositor,answerer}=players(room,state);
  if(state.stage==="deposit")return depositor;
  if(state.stage==="answer")return answerer;
  return null;
}
function time(room:PigRoom,now:number,seconds:number){
  room.until=room.solo?0:now+seconds*1000;
}
export function newPiggyRound(room:PigRoom,previous:PiggyRound|undefined,now:number):PiggyRound{
  const banks=previous?previous.banks.map(bank=>({...bank})):Array.from({length:3},(_,i)=>({serial:i+1,dark:1,light:1}));
  let serial=previous?.serial??3;
  if(previous?.opened&&previous.bank!==null)banks[previous.bank]={serial:++serial,dark:1,light:1};
  const state:PiggyRound={game:"piggy-bank",stage:"deposit",banks,serial,bank:null,deposit:null,answer:null,opened:null,summary:"",passed:[]};
  room.phase="choose";room.ready=[];time(room,now,30);
  runPiggyBots(room,state,now);
  return state;
}
function deposit(room:PigRoom,state:PiggyRound,bank:number,dark:number,light:number,now:number,recipient?:string){
  if(!Number.isInteger(bank)||bank<0||bank>=state.banks.length||!Number.isInteger(dark)||!Number.isInteger(light)||
    dark<0||light<0||dark+light<1||dark+light>4)throw new GameError("저금통 하나에 흑·백 동전을 합쳐 1~4개 넣으세요.");
  const {depositor,answerer}=players(room,state);
  const target=state.passed?recipient??answerer.id:answerer.id;
  if(target===depositor.id||!room.seats.some(seat=>seat.id===target))throw new GameError("저금통을 받을 참가자를 고르세요.");
  state.recipient=target;
  state.banks[bank].dark+=dark;state.banks[bank].light+=light;
  state.bank=bank;state.deposit={dark,light};state.stage="answer";time(room,now,20);
}
function answer(room:PigRoom,state:PiggyRound,count:number,now:number){
  if(!Number.isInteger(count)||count<0||count>1+4*room.round)throw new GameError("가능한 동전 수를 입력하세요.");
  state.answer=count;state.stage="review";time(room,now,state.passed?10:12);
}
function settle(room:PigRoom,state:PiggyRound,challenger:Seat|null,now:number){
  const {answerer}=players(room,state);
  if(challenger){
    const bank=state.banks[state.bank!];
    state.opened={dark:bank.dark,light:bank.light};
    if(state.answer===bank[requestedColor(room)]){
      challenger.score--;
      if(!state.passed)answerer.score+=2;
      state.summary=answerer.name+"의 답이 맞았습니다. "+challenger.name+" −1점"+(state.passed?"":" · 대답 +2점");
    }else{
      const reward=state.passed?1:2;
      answerer.score--;challenger.score+=reward;
      state.summary=challenger.name+"의 의심이 맞았습니다. 의심 +"+reward+"점 · 대답 −1점";
    }
  }else{
    if(state.passed)state.summary="의심 없이 넘어갔습니다. 점수 변동 없음";
    else {answerer.score++;state.summary="대답을 받아들였습니다. "+answerer.name+" +1점";}
  }
  state.stage="result";room.phase=room.round>=2*room.seats.length?"finished":"reveal";
  room.ready=[];time(room,now,room.phase==="finished"?0:15);
  if(room.phase==="finished")room.until=0;
}
function runPiggyBots(room:PigRoom,state:PiggyRound,now:number){
  if(!room.solo)return;
  while(state.stage!=="result"&&actorFor(room,state)?.id!==room.host){
    if(state.stage==="deposit"){
      const total=1+randomIndex(4),dark=randomIndex(total+1);
      const candidates=room.seats.filter(seat=>seat.id!==players(room,state).depositor.id);
      deposit(room,state,randomIndex(state.banks.length),dark,total-dark,now,candidates[randomIndex(candidates.length)].id);
      continue;
    }
    const truth=state.banks[state.bank!][requestedColor(room)];
    if(state.stage==="answer"){answer(room,state,Math.max(0,truth+(randomIndex(4)===0?-1:0)),now);continue;}
    const waiting=players(room,state).reviewers.filter(seat=>!state.passed?.includes(seat.id));
    if(waiting.some(seat=>seat.id===room.host))return;
    settle(room,state,truth!==state.answer&&waiting.length>0&&randomIndex(4)>0?waiting[0]:null,now);
  }
}
export function playPiggy(room:PigRoom,state:PiggyRound,id:string,move:PiggyMove,now:number){
  if(state.stage==="review"&&move.kind==="pig-review"&&typeof move.challenge==="boolean"){
    const reviewers=players(room,state).reviewers;
    const reviewer=reviewers.find(seat=>seat.id===id);
    if(!reviewer||state.passed?.includes(id))return false;
    if(move.challenge)settle(room,state,reviewer,now);
    else if(!state.passed)settle(room,state,null,now);
    else {
      state.passed.push(id);
      if(state.passed.length===reviewers.length)settle(room,state,null,now);
    }
  }else {
    if(actorFor(room,state)?.id!==id)return false;
    if(state.stage==="deposit"&&move.kind==="pig-deposit")deposit(room,state,move.bank,move.dark,move.light,now,move.recipient);
    else if(state.stage==="answer"&&move.kind==="pig-answer")answer(room,state,move.count,now);
    else return false;
  }
  runPiggyBots(room,state,now);
  return true;
}
export function tickPiggy(room:PigRoom,state:PiggyRound,now:number){
  if(state.stage==="deposit")deposit(room,state,randomIndex(state.banks.length),1,0,now);
  else if(state.stage==="answer")answer(room,state,0,now);
  else if(state.stage==="review")settle(room,state,null,now);
  else return false;
  return true;
}
export function visiblePiggy(room:PigRoom,state:PiggyRound):PiggyView{
  const {depositor,answerer,reviewers}=players(room,state);
  return {game:state.game,stage:state.stage,banks:state.banks.map(bank=>bank.serial),bank:state.bank,
    rounds:2*room.seats.length,actor:actorFor(room,state)?.id??null,depositor:depositor.id,answerer:answerer.id,
    reviewers:reviewers.map(seat=>seat.id),passed:state.passed??[],color:requestedColor(room),
    deposit:state.deposit,answer:state.answer,opened:state.opened,summary:state.summary};
}
