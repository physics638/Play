import { GameError, randomIndex } from "./heavy13";
import type { Room } from "./heavy13";

export const cardBoardSize=6;
export const captainHomes=[cardBoardSize**2-3,2] as const;
export const motionCards=[
  {name:"한 걸음",symbol:"＋",description:"가로·세로로 한 칸"},
  {name:"사선",symbol:"◇",description:"대각선으로 한 칸"},
  {name:"질주",symbol:"⇥",description:"빈 칸을 지나 가로·세로로 두 칸"},
  {name:"도약",symbol:"↳",description:"ㄴ자 모양으로 뛰어넘기"},
  {name:"대각 돌진",symbol:"⤢",description:"빈 칸을 지나 대각선으로 두 칸"},
] as const;
const turnLimit=36;
type Side=0|1;
type CardRoom=Room & {solo?:boolean};
type FinishReason="capture"|"home"|"material";
export type JanggiPiece={side:Side;rank:"captain"|"guard"|"scout"};
export type CardMove=
  | {kind:"janggi-program";turn:number;cards:number[]}
  | {kind:"janggi-step";turn:number;from:number;to:number}
  | {kind:"janggi-discard";turn:number};
export type CardRound={
  game:"card-janggi";stage:"program"|"move"|"result";first:Side;turn:number;
  board:(JanggiPiece|null)[];programs:[number[],number[]];winner:Side|null;finishReason?:FinishReason;
  fiveCards?:true;
  last:{from:number;to:number;card:number;side:Side}|null;
};
export type CardView={
  game:"card-janggi";stage:CardRound["stage"];turn:number;limit:number;active:string;
  board:CardRound["board"];mySide:Side;ownProgram:number[];programReady:boolean[];
  cardCount:number;programSize:number;
  motion:number|null;opponentMotion:number|null;winner:string|null;finishReason:FinishReason|null;draw:boolean;last:CardRound["last"];
};
const ranks={captain:8,guard:2,scout:1};

export function cardTargets(board:CardRound["board"],from:number,card:number){
  const piece=board[from];
  if(!piece)return [];
  const width=cardBoardSize,row=Math.floor(from/width),col=from%width;
  return board.flatMap((target,to)=>{
    if(from===to||target?.side===piece.side)return [];
    const rowGap=Math.abs(Math.floor(to/width)-row),colGap=Math.abs(to%width-col);
    const orthogonal=rowGap===0||colGap===0;
    const legal=card===0?rowGap+colGap===1:card===1?rowGap===1&&colGap===1:
      card===2?orthogonal&&rowGap+colGap===2&&board[(from+to)/2]===null:
      card===3?rowGap*colGap===2&&rowGap+colGap===3:
      card===4&&rowGap===2&&colGap===2&&board[(from+to)/2]===null;
    return legal?[to]:[];
  });
}
function acting(state:CardRound):Side{return ((state.first+state.turn)%2) as Side;}
function time(room:CardRoom,now:number,seconds:number){room.until=room.solo?0:now+seconds*1000;}
function cardCount(state:CardRound){return state.fiveCards?motionCards.length:4;}
function programSize(state:CardRound,side:number){
  if(!state.fiveCards)return 3;
  return state.turn===0&&side!==state.first?cardCount(state)-1:cardCount(state);
}
function randomProgram(state:CardRound,side:Side){
  const choices=Array.from({length:cardCount(state)},(_,i)=>i);
  return Array.from({length:programSize(state,side)},()=>choices.splice(randomIndex(choices.length),1)[0]);
}
function beginMove(room:CardRoom,state:CardRound,now:number){
  if(state.programs.every((program,side)=>program.length===programSize(state,side))){
    state.stage="move";
    time(room,now,45);
  }
}
function beginProgram(room:CardRoom,state:CardRound,now:number){
  state.stage="program";state.programs=[[],[]];
  time(room,now,30);
  if(room.solo)state.programs[1]=randomProgram(state,1);
}
export function newCardJanggi(room:CardRoom,now:number):CardRound{
  const board=Array<JanggiPiece|null>(cardBoardSize**2).fill(null);
  for(const side of [0,1] as const){
    const flip=(cell:number)=>side===0?cardBoardSize**2-1-cell:cell;
    const placement:[number,JanggiPiece["rank"]][]=[[2,"captain"],[1,"guard"],[3,"guard"],[6,"scout"],[11,"scout"]];
    for(const [cell,rank] of placement)board[flip(cell)]={side,rank};
  }
  const state:CardRound={game:"card-janggi",stage:"program",first:randomIndex(2) as Side,turn:0,board,programs:[[],[]],winner:null,last:null,fiveCards:true};
  room.phase="choose";room.ready=[];beginProgram(room,state,now);
  return state;
}
function finish(room:CardRoom,state:CardRound,winner:Side|null,reason:FinishReason){
  if(winner!==null)room.seats[winner].score++;
  state.winner=winner;state.finishReason=reason;state.stage="result";room.phase="finished";room.until=0;room.ready=[];
}
function takeTurn(room:CardRoom,state:CardRound,from:number|null,to:number|null,now:number){
  const side=acting(state);
  const card=state.programs[side][0];
  state.programs[side].shift();
  state.turn++;
  if(from!==null&&to!==null){
    const captured=state.board[to],moving=state.board[from];
    state.board[to]=moving;state.board[from]=null;
    state.last={from,to,card,side};
    if(captured?.rank==="captain"){finish(room,state,side,"capture");return;}
    if(moving?.rank==="captain"&&to===captainHomes[1-side]){finish(room,state,side,"home");return;}
  }else state.last=null;
  if(state.turn>=turnLimit){
    const material=[0,0];
    for(const piece of state.board)if(piece)material[piece.side]+=ranks[piece.rank];
    finish(room,state,material[0]===material[1]?null:material[0]>material[1]?0:1,"material");
  }else if(state.programs.every(program=>program.length===0)){
    room.round++;
    beginProgram(room,state,now);
  }else time(room,now,45);
}
function botMove(room:CardRoom,state:CardRound,now:number){
  if(!room.solo||state.stage!=="move"||acting(state)!==1)return;
  const card=state.programs[1][0];
  const captain=state.board.findIndex(piece=>piece?.side===0&&piece.rank==="captain");
  const distance=(cell:number)=>Math.abs(Math.floor(cell/cardBoardSize)-Math.floor(captain/cardBoardSize))+Math.abs(cell%cardBoardSize-captain%cardBoardSize);
  const moves=state.board.flatMap((piece,from)=>piece?.side===1?cardTargets(state.board,from,card).map(to=>{
    const captured=state.board[to];
    const homeWin=piece.rank==="captain"&&to===captainHomes[0];
    const score=(homeWin?60:0)+(captured?ranks[captured.rank]*6:0)+distance(from)-distance(to)+randomIndex(4)*0.12;
    return {from,to,score};
  }):[]);
  const best=moves.sort((a,b)=>b.score-a.score)[0];
  takeTurn(room,state,best?.from??null,best?.to??null,now);
}
export function playCardJanggi(room:CardRoom,state:CardRound,id:string,move:CardMove,now:number){
  const side=room.seats.findIndex(seat=>seat.id===id);
  if((side!==0&&side!==1)||move.turn!==state.turn)return false;
  if(state.stage==="program"&&move.kind==="janggi-program"){
    if(state.programs[side].length)return false;
    const size=programSize(state,side);
    if(!Array.isArray(move.cards)||move.cards.length!==size||new Set(move.cards).size!==size||
      move.cards.some(card=>!Number.isInteger(card)||card<0||card>=cardCount(state)))throw new GameError(`서로 다른 카드 ${size}장을 순서대로 고르세요.`);
    state.programs[side]=[...move.cards];
    beginMove(room,state,now);
  }else if(state.stage==="move"&&side===acting(state)){
    if(move.kind==="janggi-discard")takeTurn(room,state,null,null,now);
    else if(move.kind==="janggi-step"){
      if(!Number.isInteger(move.from)||!Number.isInteger(move.to)||state.board[move.from]?.side!==side||
        !cardTargets(state.board,move.from,state.programs[side][0]).includes(move.to))throw new GameError("공개된 카드에 맞는 이동칸을 고르세요.");
      takeTurn(room,state,move.from,move.to,now);
    }else return false;
  }else return false;
  botMove(room,state,now);
  return true;
}
export function tickCardJanggi(room:CardRoom,state:CardRound,now:number){
  if(state.stage==="program"){
    for(const side of [0,1] as const)if(!state.programs[side].length)state.programs[side]=randomProgram(state,side);
    beginMove(room,state,now);
  }else if(state.stage==="move")takeTurn(room,state,null,null,now);
  else return false;
  return true;
}
export function visibleCardJanggi(room:CardRoom,state:CardRound,id:string):CardView{
  const side=room.seats.findIndex(seat=>seat.id===id) as Side;
  const active=acting(state);
  return {game:state.game,stage:state.stage,turn:state.turn,limit:turnLimit,board:state.board,mySide:side,
    active:room.seats[active].id,ownProgram:state.programs[side],
    cardCount:cardCount(state),programSize:programSize(state,side),
    programReady:state.programs.map((program,player)=>program.length===programSize(state,player)),
    motion:state.stage==="move"?state.programs[active][0]??null:null,
    opponentMotion:state.stage==="move"?state.programs[1-side][0]??null:null,finishReason:state.finishReason??null,winner:state.winner===null?null:room.seats[state.winner].id,
    draw:state.stage==="result"&&state.winner===null,last:state.last};
}
