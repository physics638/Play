import { GameError, randomIndex } from "./heavy13";
import type { Room } from "./heavy13";

export const signalRounds=3;
export const signalTurnSeconds=35;
export const signalCredits=8;
const practicePasses=3;
const tablePasses=8;
const tableCredits=16;
const dockingSeconds=30;
export const signalCosts={"scan-public":1,"scan-private":2,shift:3,scramble:4,wait:0} as const;

type SignalRoom=Room & {solo?:boolean};
type Tile="clear"|"alert";
type Reading={node:number;tile:Tile};
type TrailEvent=
  | {actor:string;kind:"scan-public"|"scan-private";readings:Reading[]}
  | {actor:string;kind:"shift";direction:1|-1}
  | {actor:string;kind:"scramble";pair:[number,number]}
  | {actor:string;kind:"wait"};
export type SignalMove={
  kind:"signal";
  turn:number;
  action:keyof typeof signalCosts | "dock";
  node?:number;
  other?:number;
  direction?:number;
};
export type SignalState={
  game:"russian-roulette";mode:"signal-trail";stage:"survey"|"dock"|"result";turn:number;
  tiles:Tile[];creditMatch?:true;credits:Record<string,number>;docks:Record<string,number>;log:TrailEvent[];
};
type PublicEvent=Exclude<TrailEvent,{kind:"scramble"}>|{actor:string;kind:"scramble";pair?:[number,number]}|{actor:string;kind:"quiet"};
export type SignalView={
  game:SignalState["game"];mode:SignalState["mode"];stage:SignalState["stage"];rounds:number;
  actor:string|null;turn:number;turns:number;credits:number;hazards:number;home:number;
  creditMatch:boolean;depleted:number;cutoff:number;
  dock:number|null;ready:number;
  markers:{id:string;node:number}[];
  tiles:({tile:Tile;uncertain:boolean}|null)[];
  log:PublicEvent[];
  scores:{id:string;node:number;tile:Tile;gain:number}[];
};

function wrap(node:number,count:number){return (node+count)%count;}
export function adjacentSignalNodes(a:number,b:number,count:number){
  const spacing=Math.abs(a-b);
  return spacing===1||spacing===count-1;
}
function surveyTurns(room:SignalRoom,state:SignalState){
  return (state.creditMatch?tablePasses:practicePasses)*room.seats.length;
}
function exhausted(state:SignalState){return Object.values(state.credits).filter(credit=>credit===0).length;}
function actor(room:SignalRoom,state:SignalState){
  return room.seats[(room.initialLead+room.round-1+state.turn)%room.seats.length].id;
}
function homes(room:SignalRoom,count:number){
  return room.seats.map((seat,i)=>({id:seat.id,node:wrap(Math.floor(i*count/room.seats.length)+room.round-1,count)}));
}
export function newSignalTrail(room:SignalRoom,now:number):SignalState{
  const creditMatch=!room.solo&&(room.seats.length===4||room.seats.length===6);
  const count=creditMatch?room.seats.length:Math.max(6,room.seats.length+2);
  const warnings=creditMatch?count===4?1:2:Math.round(count/3);
  const startCredits=creditMatch?tableCredits:signalCredits;
  const tiles:Tile[]=Array.from({length:count},(_,index)=>index<warnings?"alert":"clear");
  for(let i=count-1;i>0;i--){
    const j=randomIndex(i+1);
    [tiles[i],tiles[j]]=[tiles[j],tiles[i]];
  }
  room.phase="choose";
  room.ready=[];
  room.until=room.solo?0:now+signalTurnSeconds*1000;
  return {game:"russian-roulette",mode:"signal-trail",stage:"survey",turn:0,tiles,creditMatch:creditMatch?true:undefined,credits:Object.fromEntries(room.seats.map(seat=>[seat.id,startCredits])),docks:{},log:[]};
}
function finish(room:SignalRoom,state:SignalState,now:number){
  for(const {id,node} of homes(room,state.tiles.length))state.docks[id]??=node;
  for(const seat of room.seats)seat.score+=points(state,seat.id);
  state.stage="result";
  room.phase=room.round===signalRounds?"finished":"reveal";
  room.ready=[];
  room.until=room.solo||room.phase==="finished"?0:now+25000;
}
function points(state:SignalState,id:string){
  const safe=state.tiles[state.docks[id]]==="clear";
  if(state.creditMatch)return Number(safe);
  return safe?3+Number(state.credits[id]>=4):-2;
}
function advanceSurvey(room:SignalRoom,state:SignalState,now:number){
  state.turn++;
  const turnLimit=surveyTurns(room,state);
  if(state.creditMatch){
    if(exhausted(state)>=room.seats.length/2){finish(room,state,now);return;}
    while(state.turn<turnLimit&&state.credits[actor(room,state)]===0)state.turn++;
    if(state.turn>=turnLimit){finish(room,state,now);return;}
  }else if(state.turn===turnLimit)state.stage="dock";
  room.until=room.solo?0:now+(state.stage==="dock"?dockingSeconds:signalTurnSeconds)*1000;
}
export function playSignalTrail(room:SignalRoom,state:SignalState,id:string,move:SignalMove,now:number){
  if(room.phase!=="choose"||move.turn!==state.turn||!Object.hasOwn(state.credits,id))return false;
  const count=state.tiles.length;
  const node=move.node??-1,other=move.other??-1;
  const validNode=(value:number)=>Number.isInteger(value)&&value>=0&&value<count;
  if(state.stage==="dock"){
    if(move.action!=="dock"||Object.hasOwn(state.docks,id))return false;
    const home=homes(room,count).find(marker=>marker.id===id)!.node;
    if(!validNode(node)||![home,wrap(home-1,count),wrap(home+1,count)].includes(node))throw new GameError("내 정거장과 양옆 중 한 곳에 도착하세요.");
    state.docks[id]=node;
    if(Object.keys(state.docks).length===room.seats.length)finish(room,state,now);
    return true;
  }
  if(state.stage!=="survey"||actor(room,state)!==id||!Object.hasOwn(signalCosts,move.action))return false;
  const action=move.action as keyof typeof signalCosts;
  const cost=signalCosts[action];
  if(state.credits[id]<cost)throw new GameError("크레딧이 부족합니다.");
  let event:TrailEvent;
  switch(action){
    case "scan-public":
    case "scan-private": {
      if(!validNode(node)||!validNode(other)||!adjacentSignalNodes(node,other,count)){
        throw new GameError("서로 이웃한 두 칸을 선택하세요.");
      }
      event={actor:id,kind:action,readings:[node,other].map(index=>({node:index,tile:state.tiles[index]}))};
      break;
    }
    case "shift": {
      const direction=move.direction;
      if(direction!==1&&direction!==-1)throw new GameError("이동 방향을 고르세요.");
      state.tiles=state.tiles.map((_,i)=>state.tiles[wrap(i-direction,count)]);
      event={actor:id,kind:action,direction};
      break;
    }
    case "scramble":
      if(!validNode(node)||!validNode(other)||[node,wrap(node-1,count),wrap(node+1,count)].includes(other))throw new GameError("서로 떨어진 두 칸을 고르세요.");
      [state.tiles[node],state.tiles[other]]=[state.tiles[other],state.tiles[node]];
      event={actor:id,kind:action,pair:[node,other]};
      break;
    case "wait":
      event={actor:id,kind:action};
  }
  state.credits[id]-=cost;
  state.log.push(event);
  advanceSurvey(room,state,now);
  return true;
}
export function tickSignalTrail(room:SignalRoom,state:SignalState,now:number){
  if(state.stage==="dock"){finish(room,state,now);return true;}
  if(state.stage!=="survey")return false;
  state.log.push({actor:actor(room,state),kind:"wait"});
  advanceSurvey(room,state,now);
  return true;
}
export function signalTrailView(room:SignalRoom,state:SignalState,id:string):SignalView{
  const markers=homes(room,state.tiles.length);
  const log=state.log.map((event):PublicEvent=>{
    if(event.actor===id)return event;
    if(event.kind==="scan-private"||event.kind==="wait")return {actor:event.actor,kind:"quiet"};
    if(event.kind==="scramble")return {actor:event.actor,kind:"scramble"};
    return event;
  });
  const tiles=log.reduce<SignalView["tiles"]>((known,event)=>{
    if(event.kind==="shift")return known.map((_,i)=>known[wrap(i-event.direction,known.length)]);
    if(event.kind==="scramble"){
      if(!event.pair)return known.map(value=>value&&{...value,uncertain:true});
      const [a,b]=event.pair;
      [known[a],known[b]]=[known[b],known[a]];
    }
    if(event.kind==="scan-public"||event.kind==="scan-private"){
      for(const reading of event.readings)known[reading.node]={tile:reading.tile,uncertain:false};
    }
    return known;
  },state.tiles.map(()=>null));
  const result=state.stage==="result";
  return {game:state.game,mode:state.mode,stage:state.stage,rounds:signalRounds,
    actor:state.stage==="survey"?actor(room,state):null,turn:state.turn,turns:surveyTurns(room,state),
    creditMatch:!!state.creditMatch,depleted:exhausted(state),cutoff:Math.ceil(room.seats.length/2),
    credits:state.credits[id],hazards:state.tiles.filter(tile=>tile==="alert").length,home:markers.find(m=>m.id===id)!.node,
    dock:state.docks[id]??null,ready:Object.keys(state.docks).length,markers,
    tiles:result?state.tiles.map(tile=>({tile,uncertain:false})):tiles,log,
    scores:result?room.seats.map(seat=>({id:seat.id,node:state.docks[seat.id],tile:state.tiles[state.docks[seat.id]],gain:points(state,seat.id)})):[]};
}
