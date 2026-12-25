import { compareKoreanWords,koreanWord } from "./puzzles/word-similarity";
import { GameError, randomIndex } from "./heavy13";
import type { Room } from "./heavy13";
import { SEMANTIC_BANK, WORD_ALIASES } from "./puzzles/semantic-bank";
import { linkLayout, linkLayoutCount, linkPalette } from "./link-layouts";
import { correctLink } from "./puzzles/link";
import type { LinkProblem } from "./puzzles/link";

type WordRound = {
  game:"hidden-word"; stage:"pick"|"clues"|"guess"|"result"; setter:number;
  offer:number[]; selected:number|null; hints:number[]; guesses:Record<string,string>; earned:Record<string,number>;
  wave?:number; trials?:Hint[]; disclosed?:Hint[]; history?:GuessWave[];
};
type LinkToken = {color:number;cell:number};
type LinkRound = {
  game:"color-link"; stage:"place"|"prove"|"result"; actor:number; pairs:LinkProblem["pairs"];
  winner:number|null; result:string; witness:number[];
  tokens?:LinkToken[]; layoutIndex?:number;
};
export type VersusState = WordRound | LinkRound;
export type VersusMove =
  | {kind:"word-pick"; choice:number}
  | {kind:"word-clues"; choices:number[]}
  | {kind:"word-hint"; text:string; wave:number}
  | {kind:"word-guess"; text:string; wave?:number}
  | {kind:"link-place"; turn:number; cells?:number[]; tokens?:LinkToken[]}
  | {kind:"link-challenge"; turn:number}
  | {kind:"link-prove"; turn:number; values:number[]}
  | {kind:"link-yield"; turn:number}
  | {kind:"link-accept"; turn:number};
export type VersusRoom = Room & {versus?:VersusState; linkShape?:number; game?:string; solo?:boolean; wordHands?:number[][]};

type Hint = {text:string; proximity:number};
type GuessWave = {wave:number; answers:Record<string,string>};
type WordView = {
  game:"hidden-word"; stage:WordRound["stage"]; setter:string; words:string[]; secret:string|null;
  choices:Hint[]; hints:Hint[]; submitted:string[]; results:{id:string;text:string;points:number}[];
  wave:number|null; setterEarned:number; rotation:number; totalRotations:number; trialScores:Hint[]; history:GuessWave[];
};
type LinkView = {
  game:"color-link"; stage:LinkRound["stage"]; actor:string; problem:LinkProblem; turn:number;
  winner:string|null; result:string; witness:number[];
  tokens:LinkToken[]; layoutName:string; required:number;
};
export type VersusView = WordView | LinkView;

export function versusGame(game:unknown):game is VersusState["game"] {
  return game==="hidden-word"||game==="color-link";
}

const wordBank=SEMANTIC_BANK.flatMap(tier=>[...tier]);
const affinities=[32,45,56,95,96,98];
const wordHintLimit=5;
const hintTime=120000;
const threshold=95;
const extraHints=["기억","변화","대상"];
const boardSide=9;
const legacyPairLimit=8;
export const linkWins=2;

function wordEntry(round:WordRound) {
  return round.selected===null?null:wordBank[round.offer[round.selected]];
}
function offeredHints(round:WordRound):Hint[] {
  const entry=wordEntry(round);
  if(!entry)return [];
  return [...entry.slice(1).map((text,i)=>({text,proximity:affinities[i]})),
    ...extraHints.filter(text=>!entry.includes(text as never)).map(text=>({text,proximity:20}))];
}
function linkProblem(state:LinkRound):LinkProblem {
  if(state.tokens===undefined)return {kind:"color-link",side:boardSide,pairs:state.pairs,minLength:6,fullCoverage:false};
  const layout=linkLayout(state.layoutIndex??0);
  const pairs:LinkProblem["pairs"]=[];
  for(let color=0;color<linkPalette.length;color++){
    const ends=state.tokens.filter(token=>token.color===color);
    if(ends.length)pairs.push({from:ends[0].cell,to:ends[1]?.cell??null,relay:null,color});
  }
  return {kind:"color-link",side:layout.side,blocked:layout.blocked,pairs,minLength:6,fullCoverage:false};
}
function openColors(tokens:LinkToken[]){
  return linkPalette.map((_,i)=>i).filter(color=>tokens.filter(token=>token.color===color).length<2);
}
function placementCount(state:LinkRound){
  if(state.tokens===undefined)return state.pairs.length<legacyPairLimit?2:0;
  if(!state.tokens.length)return 1;
  const layout=linkLayout(state.layoutIndex??0);
  const free=layout.side**2-layout.blocked.length-state.tokens.length;
  const required=Math.min(2,openColors(state.tokens).length);
  return free<required?0:required;
}
function turnCode(state:LinkRound){return state.tokens?.length??state.pairs.length;}

export function nextVersus(room:VersusRoom, now:number) {
  const round=room.round;
  if(room.game==="hidden-word"){
    if(room.solo){
      const current=room.versus?.game==="hidden-word"?room.versus.offer[0]:undefined;
      const choice=current===undefined||round===1?randomIndex(wordBank.length):
        (current+1+randomIndex(wordBank.length-1))%wordBank.length;
      const state:WordRound={game:"hidden-word",stage:"guess",setter:-1,offer:[choice],selected:0,
        hints:[],guesses:{},earned:{},wave:1,trials:[],disclosed:[],history:[]};
      room.versus=state;
      practiceHint(room,state);
      room.phase="choose";room.ready=[];
      return;
    }
    if(round===1||!room.wordHands){
      const shuffled=wordBank.map((_,i)=>i);
      for(let i=shuffled.length-1;i>0;i--){const j=randomIndex(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
      room.wordHands=room.seats.map((_,i)=>shuffled.slice(i*5,i*5+5));
    }
    const turn=(round-1)%room.seats.length;
    const setter=round<=room.seats.length?turn:room.seats.length-1-turn;
    room.versus={game:"hidden-word",stage:"pick",setter,offer:[...room.wordHands[setter]],selected:null,
      hints:[],guesses:{},earned:{},wave:1,trials:[],disclosed:[],history:[]};
    room.until=now+45000;
  }else{
    const prior=room.versus?.game==="color-link"?room.versus.layoutIndex:undefined;
    const layoutIndex=round===1||prior===undefined?(room.linkShape??randomIndex(linkLayoutCount)):(prior+1)%linkLayoutCount;
    room.versus={game:"color-link",stage:"place",actor:(room.initialLead+round-1)%2,pairs:[],tokens:[],layoutIndex,winner:null,result:"",witness:[]};
    room.until=now+90000;
  }
  room.phase="choose";
  room.ready=[];
}

function chooseWord(room:VersusRoom,state:WordRound,choice:number,now:number){
  state.selected=choice;state.stage="clues";room.until=now+hintTime;
  if(state.wave!==undefined&&room.wordHands){
    room.wordHands[state.setter]=room.wordHands[state.setter].filter(id=>id!==state.offer[choice]);
  }
}
function postHints(room:VersusRoom,state:WordRound,choices:number[],now:number){
  state.hints=choices;state.stage="guess";room.until=now+90000;
}
function stopRound(room:VersusRoom,complete:boolean,now:number){
  room.phase=complete?"finished":"reveal";room.ready=[];room.until=complete||room.solo?0:now+30000;
}
function matchWord(answer:string,guess:string) {
  return guess===answer || (WORD_ALIASES[answer]?.includes(guess)??false);
}
function showTopHint(room:VersusRoom,state:WordRound,now:number) {
  const trials=state.trials!;
  const disclosed=state.disclosed!;
  disclosed.push(...trials);
  if(!trials.some(hint=>hint.proximity>=threshold)){
    const already=new Set(disclosed.map(hint=>koreanWord(hint.text)));
    const answer=wordEntry(state)![0];
    const best=offeredHints(state)
      .filter(hint=>!already.has(koreanWord(hint.text))&&hint.text!==answer)
      .map(hint=>({text:hint.text,proximity:compareKoreanWords(answer,hint.text)!.score}))
      .filter(hint=>hint.proximity>=threshold)
      .sort((a,b)=>b.proximity-a.proximity)[0];
    if(!best)throw new GameError("공개할 95% 이상 단서를 찾을 수 없어요.");
    disclosed.push(best);
  }
  state.stage="guess";room.until=now+90000;
}
function practiceHint(room:VersusRoom,state:WordRound){
  const hint=offeredHints(state)[[3,4,5][state.wave!-1]];
  state.disclosed!.push({text:hint.text,proximity:compareKoreanWords(wordEntry(state)![0],hint.text)!.score});
  state.stage="guess";room.until=0;
}
function scoreWords(room:VersusRoom, state:WordRound, now:number) {
  const answer=wordEntry(state)![0];
  const correct=room.seats.filter((seat,i)=>i!==state.setter&&matchWord(answer,state.guesses[seat.id]));
  const setter=room.seats[state.setter];
  if(state.wave===undefined){
    for(const seat of correct)state.earned[seat.id]=2;
    state.earned[setter.id]=correct.length===1?2:correct.length>1?1:0;
  }else{
    state.history!.push({wave:state.wave,answers:{...state.guesses}});
    if(correct.length){
      for(const seat of correct)state.earned[seat.id]=4-state.wave;
    }else{
      if(setter)state.earned[setter.id]=(state.earned[setter.id]??0)+state.wave;
      if(state.wave<3){
        state.wave++;
        state.stage="clues";state.trials=[];state.guesses={};room.until=now+hintTime;
        if(room.solo)practiceHint(room,state);
        return;
      }
    }
  }
  for(const seat of room.seats)seat.score+=state.earned[seat.id]??0;
  state.stage="result";
  const turns=room.solo?3:state.wave===undefined?room.seats.length:2*room.seats.length;
  stopRound(room,room.round>=turns,now);
}
function scoreLink(room:VersusRoom,state:LinkRound,winner:number,result:string,now:number){
  const seat=room.seats[winner];
  seat.score++;
  state.stage="result";state.winner=winner;state.result=result;
  stopRound(room,seat.score>=linkWins,now);
}

export function playVersus(room:VersusRoom, id:string, move:VersusMove|undefined, now:number) {
  const state=room.versus;
  const index=room.seats.findIndex(seat=>seat.id===id);
  if(!state||!move||index<0||state.stage==="result")return false;
  if(state.game==="hidden-word"){
    if(state.stage==="pick"&&move.kind==="word-pick"&&index===state.setter){
      if(!Number.isInteger(move.choice)||move.choice<0||move.choice>=state.offer.length)throw new GameError("후보 명사를 골라 주세요.");
      chooseWord(room,state,move.choice,now);
    }else if(state.stage==="clues"&&state.wave!==undefined&&index===state.setter&&move.kind==="word-hint"){
      if(move.wave!==state.wave)return false;
      if(typeof move.text!=="string"||move.text.length>64)throw new GameError("한글 명사를 입력해 주세요.");
      const text=koreanWord(move.text);
      if(!text)throw new GameError("한글로 된 명사나 명사구를 입력해 주세요.");
      if(text===wordEntry(state)?.[0]||state.trials!.some(hint=>koreanWord(hint.text)===text)||state.disclosed!.some(hint=>koreanWord(hint.text)===text)){
        throw new GameError("정답이나 이미 사용한 힌트를 낼 수 없어요.");
      }
      const proximity=compareKoreanWords(wordEntry(state)![0],text)!.score;
      state.trials!.push({text:move.text.normalize("NFKC").trim().replace(/\s+/g," "),proximity});
      if(proximity>=threshold||state.trials!.length>=wordHintLimit)showTopHint(room,state,now);
    }else if(state.stage==="clues"&&state.wave===undefined&&move.kind==="word-clues"&&index===state.setter){
      const hints=offeredHints(state);
      if(!Array.isArray(move.choices)||move.choices.length!==3||new Set(move.choices).size!==3||
        !move.choices.every(i=>Number.isInteger(i)&&i>=0&&i<hints.length))throw new GameError("서로 다른 연관어 세 개를 골라 주세요.");
      postHints(room,state,[...move.choices],now);
    }else if(state.stage==="guess"&&move.kind==="word-guess"&&index!==state.setter){
      if((state.wave!==undefined&&move.wave!==state.wave)||Object.hasOwn(state.guesses,id))return false;
      if(typeof move.text!=="string"||move.text.length>64)throw new GameError("한글 명사를 입력해 주세요.");
      const guess=koreanWord(move.text);
      if(!guess)throw new GameError("한글로 된 명사나 명사구를 입력해 주세요.");
      state.guesses[id]=guess;
      if(Object.keys(state.guesses).length===room.seats.length-Number(state.setter>=0))scoreWords(room,state,now);
    }else return false;
    return true;
  }
  if(!("turn" in move)||move.turn!==turnCode(state)||state.actor!==index)return false;
  if(state.stage==="place"&&move.kind==="link-place"){
    const required=placementCount(state);
    if(!required)throw new GameError("배치할 수 있는 말이 없어요. 연결 가능 여부를 판정하세요.");
    if(state.tokens!==undefined){
      const board=linkProblem(state);
      const blocked=new Set(board.blocked), used=new Set(state.tokens.map(token=>token.cell));
      const colors=openColors(state.tokens);
      const tokens=move.tokens;
      if(!Array.isArray(tokens)||tokens.length!==required||
        !tokens.every(token=>token&&Number.isInteger(token.color)&&colors.includes(token.color)&&
          Number.isInteger(token.cell)&&token.cell>=0&&token.cell<board.side**2&&!used.has(token.cell)&&!blocked.has(token.cell))||
        new Set(tokens.map(token=>token.color)).size!==required||new Set(tokens.map(token=>token.cell)).size!==required){
        throw new GameError(required===1?"빈칸에 색 말 한 개를 놓으세요.":"서로 다른 색 말 두 개를 서로 다른 빈칸에 놓으세요.");
      }
      state.tokens.push(...tokens.map(({cell,color})=>({cell,color})));
    }else{
      const used=new Set(state.pairs.flatMap(pair=>[pair.from,pair.to]));
      if(!Array.isArray(move.cells)||move.cells.length!==2||move.cells[0]===move.cells[1]||
        !move.cells.every(cell=>Number.isInteger(cell)&&cell>=0&&cell<boardSide**2&&!used.has(cell))){
        throw new GameError("서로 다른 빈칸 두 개를 골라 주세요.");
      }
      state.pairs.push({from:move.cells[0],to:move.cells[1],relay:null});
    }
    state.actor=1-index;room.until=now+90000;
  }else if(state.stage==="place"&&move.kind==="link-challenge"&&turnCode(state)>0){
    state.stage="prove";state.actor=1-index;room.until=now+300000;
  }else if(state.stage==="place"&&move.kind==="link-accept"&&placementCount(state)===0){
    scoreLink(room,state,1-index,"마지막 배치가 받아들여졌습니다.",now);
  }else if(state.stage==="prove"&&move.kind==="link-prove"){
    const points=move.values;
    if(!Array.isArray(points)||!correctLink(linkProblem(state),points))throw new GameError("모든 쌍을 6칸 이상으로 연결하고 경로가 겹치지 않는지 확인해 주세요.");
    state.witness=[...points];
    scoreLink(room,state,index,"모든 연결을 증명했습니다.",now);
  }else if(state.stage==="prove"&&move.kind==="link-yield"){
    scoreLink(room,state,1-index,"연결 증명을 포기했습니다.",now);
  }else return false;
  return true;
}

export function tickVersus(room:VersusRoom, now:number){
  const state=room.versus;
  if(!state||!room.until||now<room.until)return false;
  if(room.phase==="reveal"){
    room.round++;nextVersus(room,now);return true;
  }
  if(room.phase!=="choose")return false;
  if(state.game==="hidden-word"){
    if(state.stage==="pick")chooseWord(room,state,0,now);
    else if(state.stage==="clues"){
      if(state.wave===undefined)postHints(room,state,[0,2,4],now);
      else showTopHint(room,state,now);
    }
    else scoreWords(room,state,now);
  }else {
    scoreLink(room,state,1-state.actor,state.stage==="prove"?"증명 시간이 끝났습니다.":"배치 시간이 끝났습니다.",now);
  }
  return true;
}

export function visibleVersus(room:VersusRoom,id:string):VersusView {
  const state=room.versus!;
  if(state.game==="hidden-word"){
    const setter=room.seats[state.setter]?.id??"practice-word",isSetter=setter===id,revealed=state.stage==="result";
    const hints=offeredHints(state);
    const disclosed=state.disclosed??state.hints.map(i=>hints[i]);
    const visibleHints=state.stage==="clues"?disclosed:
      [...(state.trials??[]).filter(trial=>!disclosed.some(hint=>koreanWord(hint.text)===koreanWord(trial.text))),...disclosed];
    return {game:state.game,stage:state.stage,setter,
      words:isSetter&&state.stage==="pick"?state.offer.map(i=>wordBank[i][0]):[],
      secret:isSetter||revealed?wordEntry(state)?.[0]??null:null,
      choices:isSetter&&state.stage==="clues"&&state.wave===undefined?hints:[],
      hints:visibleHints,submitted:Object.keys(state.guesses),
      wave:state.wave??null,setterEarned:state.earned[setter]??0,rotation:room.solo?room.round:Math.ceil(room.round/room.seats.length),totalRotations:room.solo?3:state.wave===undefined?1:2,
      trialScores:state.trials??[],
      history:state.history??[],
      results:revealed?room.seats.filter(seat=>seat.id!==setter).map(seat=>({id:seat.id,text:state.guesses[seat.id]??"",points:state.earned[seat.id]??0})):[]};
  }
  const tokens=state.tokens??state.pairs.flatMap((pair,color)=>[pair.from,pair.to]
    .flatMap(cell=>cell===null?[]:[{color,cell}]));
  return {game:state.game,stage:state.stage,actor:room.seats[state.actor].id,problem:linkProblem(state),
    turn:turnCode(state),winner:state.winner===null?null:room.seats[state.winner].id,
    witness:state.witness,result:state.result,tokens,required:placementCount(state),
    layoutName:state.layoutIndex===undefined?"기본 판":linkLayout(state.layoutIndex).name};
}
