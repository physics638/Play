"use client";
import { towerGoals } from "@/lib/special";
import type { TowerGoal } from "@/lib/special";
import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Check, Clock3, DoorOpen, Hash, Layers, Play, RotateCcw, Search, Shapes, Shuffle, Star, Trophy, UserRound, UsersRound } from "lucide-react";
import { CODE_ROUNDS, FENCE_MODES, GAMES, codeDeckProgression, fenceLabel, gameSetup, gameSizes, isGame } from "@/lib/game-catalog";
import type { FenceMode, GameId } from "@/lib/game-catalog";
import { BROADCAST_GAMES } from "@/lib/broadcast-games";
import { LobbyShelf, countLabel, palettes } from "./LobbyShelf";
import type { ShelfGroup } from "./LobbyShelf";
import { linkLayoutNames } from "@/lib/link-layouts";
import { LOBBY_GAME_IDS, lobbyCard } from "@/lib/lobby-catalog";
import type { LobbyGameId, UpcomingId } from "@/lib/lobby-catalog";
import { ORIGINAL_GAMES } from "@/lib/original-catalog";
import type { OriginalGame } from "@/lib/original-catalog";
import { isExtraGame } from "@/lib/extra-games";
import { isWallGame } from "@/lib/wall-go";
import { WallRules } from "./WallRules";
import type { PlayerCount } from "@/lib/heavy13";
import { Alert, Dialog, HeavyRulebook } from "./Lobby";
import { formatPlayers, gameCopy, LINK_SHAPE_NAMES, NICK_WORDS, originalCopy, UI } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";

export type Entry={mode:"create"|"join"|"practice";name:string;size:PlayerCount;code:string;game:GameId;fenceMode:FenceMode;towerGoal?:TowerGoal;linkShape?:number};
type Props={game:GameId;upcoming:UpcomingId|null;fenceMode:FenceMode;setFenceMode:(mode:FenceMode)=>void;linkShape:number|"random";setLinkShape:(v:number|"random")=>void;select:(id:LobbyGameId,showNotice?:boolean)=>void;size:PlayerCount;setSize:(n:PlayerCount)=>void;nickname:string;invited:string;busy:boolean;error:string;clear:()=>void;onSubmit:(entry:Entry)=>void;onGuide:()=>void;practice:(name:string)=>void;resumeCode:string;resume:()=>void;sharedResume:string;resumeShared:()=>void};

const scoringNotes: Partial<Record<GameId, Record<Exclude<Lang,"ko">, string>>> = {
  "color-link": {
    en:"First to 2 points. The opener is drawn at random, then alternates. Your selected shape is the first board.",
    ja:"2点先取。初手は抽選後に交代します。最初の盤は選んだ形です。",
    zh:"先得2分获胜。首局随机决定先手，之后轮换。第一局使用所选棋盘。"
  },
  "russian-roulette": {
    en:"Three rounds. The first investigator is drawn at random and rotates each round. A safe home earns 1 point.",
    ja:"全3ラウンド。最初の調査役は抽選で決め、毎回交代。自分の駅が安全なら1点。",
    zh:"共3轮。随机决定首位调查者，每轮轮换。自己的站点安全得1分。"
  },
  "equation-traffic": {
    en:"Six guesses worth 6 down to 1 points. If you miss the setting deadline, you sit out and your opponent gets a generated puzzle.",
    ja:"推理は6回、6点から1点ずつ減ります。出題に遅れると自分だけ休み、相手には自動出題されます。",
    zh:"可猜6次，从6分逐次减至1分。出题超时者本轮休息，对手获得自动生成的题目。"
  },
  "equation-tower": {
    en:"First to 10 or 15. A successful opening earns 1. A successful challenge earns 2 and costs the opener 1. A failed opening costs 1. Equal lowest bids are drawn at random.",
    ja:"10点か15点先取。宣言成功は+1、失敗は−1。挑戦成功は+2、宣言者は−1。最少手数が同じ場合は抽選。",
    zh:"先得10或15分获胜。首报者成功加1分，失败扣1分。挑战成功加2分，首报者扣1分。最低步数相同时抽签。"
  },
  "hidden-word": {
    en:"Each player sets twice. A correct guess earns 3, 2 or 1 points. Each missed wave gives the setter 1, 2 or 3 points respectively.",
    ja:"各自2回出題。正解は順に3・2・1点。全員不正解のたびに出題者は順に1・2・3点獲得。",
    zh:"每人出题两次。猜对依次得3、2、1分。全员猜错时出题者依次得1、2、3分。"
  },
  "piggy-bank": {
    en:"Challenge a wrong answer to earn 1 and cost the answerer 1. Challenge a correct answer and lose 1. No challenge, no change.",
    ja:"誤答への指摘は+1、回答者は−1。正答への指摘は−1。指摘なしなら変動なし。",
    zh:"成功质疑得1分，答题者扣1分。质疑正确答案扣1分。无人质疑则分数不变。"
  }
};

export function Rulebook({game,fenceMode,slots=5,legacyCode=false,classicHeavy=false,close}:{game:GameId;fenceMode:FenceMode;slots?:number;legacyCode?:boolean;classicHeavy?:boolean;close:()=>void}) {
  const [lang]=useLang();
  if(lang!=="ko"){
    const gc=gameCopy(game,lang);
    const title=lang==="en"?`${gc.name} Rules`:lang==="ja"?`${gc.name} ルール`:`${gc.name} 规则`;
    if(isWallGame(game))return <WallRules game={game} close={close}/>;
    if(game==="heavy13")return <HeavyRulebook close={close} classic={classicHeavy}/>;
    return <Dialog title={title} close={close}><div className="rule-text">
      <h3><Shapes/>{lang==="en"?"Overview":lang==="ja"?"基本ルール":"基本规则"}</h3>
      <p>{gc.guide}</p>
      {gc.material&&<p><b>{lang==="en"?"Setup":lang==="ja"?"構成":"配置"}:</b> {gc.material}</p>}
      <h3><Trophy/>{lang==="en"?"Format & Scoring":lang==="ja"?"進行と得点":"赛制与计分"}</h3>
      <p>{scoringNotes[game]?.[lang]??(game==="card-janggi"?(lang==="en"?"Capture the rival captain or reach its start square. After 36 moves, compare remaining piece value (Captain 8, Guard 2, Pawn 1).":lang==="ja"?"相手の将を取るか開始マスへ到達すると勝利です。36手で決着しなければ駒点比較です。":"吃掉对方主将或到达起点获胜。36步未分胜负则比较剩余棋子分值。")
        :(lang==="en"?"Up to 3 attempts per round scoring 3 / 2 / 1 points. Ties share victory. Practice mode has no time limit.":lang==="ja"?"各ラウンド最大3回回答でき、順に3・2・1点です。同点は共同優勝。練習は時間制限なしです。":"每回合最多3次作答，分别得3/2/1分，同分并列。练习模式不限时。"))}</p>
    </div></Dialog>;
  }
  if(isExtraGame(game))return <Dialog title={GAMES[game].name+" 규칙서"} close={close}>
    <div className="rule-text"><h3><Shapes/>기본 규칙</h3><p>{GAMES[game].guide}</p>
    {game==="hidden-word"?<><h3><Trophy/>출제와 추리</h3><p>각자 두 번씩 출제합니다. 비밀 명사를 고르고 힌트를 입력하세요. 제출하는 즉시 단어와 유사도가 모두에게 보입니다. 95% 이상인 힌트가 나오면 곧바로 추리 단계로 넘어갑니다. 시도 5회나 2분을 다 쓰면 95% 이상인 시스템 힌트를 공개합니다. 다른 참가자는 동시에 답을 내고, 전원이 실패하면 출제자가 1차에 1점, 2차에 2점, 3차에 3점을 얻습니다. 1·2차에서 전원이 실패하면 다음 차수로 넘어갑니다. 세 차수에서 정답 점수는 차례대로 3·2·1점입니다. 한글 명사를 자유롭게 입력할 수 있습니다. 유사도 측정기에서도 게임과 같은 기준으로 단어를 비교할 수 있어요.</p></>
      :game==="color-link"?<><h3><Trophy/>2인 배치와 증명</h3><p>첫 판 선공은 추첨하고 이후 판마다 교대합니다. 선공은 첫 수에 말 한 개만 놓습니다. 이후에는 한 차례에 서로 다른 색 말 두 개를 빈칸에 둡니다. 상대의 배치가 불가능해 보이면 선언하세요. 방금 둔 사람은 짝 없는 말까지 포함해 모든 선을 5분 안에 증명합니다. 선은 양 끝을 포함해 6칸 이상이고 서로 겹치면 안 됩니다. 판 모양은 십자·계단·고리·모래시계·쌍섬·마름모·육각형·열쇠구멍·빗살·물결을 돌아가며 사용합니다.</p><p>play 대전은 2점 선승이며, 더 놓을 수 없을 때 마지막 배치를 인정할 수도 있습니다. 혼자 연습에서는 처음부터 주어진 말들을 연결합니다.</p></>
      :game==="equation-traffic"?<><h3><Trophy/>서로 출제하고 추리</h3><p>각자 성립하는 9칸 등식을 비공개로 제출합니다. 제한 시간 안에 제출하지 않으면 본인은 이번 라운드를 쉬고, 상대에게는 자동 문제가 주어집니다. 출제가 끝나면 배정받은 상대의 등식을 맞힙니다. 추측은 허용된 숫자와 기호로 9칸을 채우면 됩니다. 초록부터 센 뒤 남은 개수만큼 노랑으로 표시합니다.</p><p>한 라운드에 최대 여섯 번 추측할 수 있습니다. 첫 시도에 성공하면 6점, 이후 한 번마다 점수가 1점씩 줄어요. 3인 이상에서는 상대를 라운드마다 바꿉니다. 혼자 연습에서는 자동 문제를 풉니다.</p></>
      :game==="russian-roulette"?<><h3><Trophy/>4·6인 신호 추적</h3><p>첫 조사자는 추첨으로 정하고 라운드마다 한 자리씩 바뀝니다. 4인 판에는 경고 하나, 6인 판에는 두 개가 숨습니다. 각자 비공개 크레딧 16개를 받고, 돌아가며 공개 조사(1), 비공개 조사(2), 신호 이동(3), 비공개 교란(4), 대기(0) 중 한 가지를 고릅니다. 공개 조사와 비공개 조사는 이웃한 두 칸을 직접 고릅니다. 공개 조사 결과는 모두에게, 비공개 조사 결과는 조사한 사람에게만 보입니다. 교란은 서로 떨어진 두 칸을 바꿉니다.</p><p>4인은 2명, 6인은 3명이 크레딧을 다 쓰거나 8바퀴가 지나면 판을 공개합니다. 각자 자신의 시작 자리에서 안전 신호면 1점을 얻습니다. 세 라운드의 합산 점수로 승부합니다. 혼자 연습은 별도 도착지 선택 방식입니다.</p></>
      :game==="piggy-bank"?<><h3><Trophy/>기억하고 판정하기</h3><p>세 저금통은 흑·백 동전 각 1개로 시작합니다. 넣는 사람이 저금통을 골라 동전 1~4개를 공개로 넣으면, 넘겨받을 사람을 직접 선택합니다. 받은 사람이 지정된 색의 총개수를 답하면, 나머지 중 가장 먼저 의심한 사람이 판정합니다.</p><p>아무도 의심하지 않으면 점수 변동이 없습니다. 틀린 답을 잡으면 의심한 사람 +1점, 답한 사람 −1점입니다. 맞는 답을 의심하면 의심한 사람만 −1점입니다. 열린 저금통은 다음 차례에 새것으로 교체합니다. 모두 두 번씩 동전을 넣은 뒤 합산 점수로 순위를 정합니다.</p></>
      :game==="card-janggi"?<><h3><Trophy/>행마 카드 순서 정하기</h3><p>각자 행마 카드 5장을 비공개로 배열합니다. 첫 배열에서 후공은 한 장을 빼고 4장만 놓습니다. 차례에는 맨 앞 카드로 말 하나를 옮기거나 카드를 버리고 넘깁니다. 두 사람의 카드가 모두 떨어지면 각자 5장씩 새로 배열합니다.</p><p>상대 장을 잡거나 내 장이 상대 장의 시작 칸에 도착하면 이깁니다. 양쪽의 맨 앞 행마 카드는 모두 공개됩니다. 36수 내에 승부가 나지 않으면 남은 말의 점수(장 8, 수비 2, 선봉 1)를 비교합니다. 동점은 무승부입니다.</p></>
      :game==="equation-tower"?<><h3><Trophy/>선착순 제안과 도전</h3><p>라운드마다 가장 먼저 이동 횟수를 제출한 사람이 최초 제안자가 됩니다. 나머지는 30초 안에 더 적은 횟수로 도전하거나 통과합니다. 방에서 10점 또는 15점 선승을 고릅니다. 최저 도전 횟수가 같으면 동률인 사람 중 한 명을 추첨합니다. 가장 낮은 횟수의 도전자가 성공하면 2점, 최초 제안자는 더 적은 풀이가 증명됐으므로 1점을 잃습니다. 최초 제안자는 자기 횟수 안에 증명하면 1점을 얻고, 실패하거나 포기하면 1점을 잃습니다.</p></>
      :<><h3><Trophy/>3라운드 개인전</h3><p>2~6명이 같은 문제를 받습니다. 한 문제에 최대 세 번 답을 제출하고, 첫 시도부터 차례대로 3점, 2점, 1점을 얻습니다. 온라인에서는 한 라운드에 {gameSetup(game,3).seconds/60}분, 혼자 연습은 시간 제한이 없어요.</p></>}
    </div></Dialog>;
  if(isWallGame(game))return <WallRules game={game} close={close}/>;
  if(game==="heavy13")return <HeavyRulebook close={close} classic={classicHeavy}/>;
  if(game==="symmetry")return <Dialog title="대칭 퍼즐 규칙서" close={close}><div className="rule-text">
    <h3><Shapes/>반으로 접어 겹치는 모양</h3><p>모든 조각을 사용해 하나의 도형을 만드세요. 조각은 겹칠 수 없고 변끼리 이어져야 해요. 완성한 도형 전체가 가로, 세로 또는 대각선으로 접었을 때 겹치면 정답입니다. 조각의 색과 안쪽 경계는 자유예요.</p>
    <h3><RotateCcw/>옮기고 돌리기</h3><p>조각을 끌어 놓거나, 조각을 고르고 빈칸을 누르세요. ‘90° 회전’으로 방향을 바꿀 수 있어요. 조각 뒤집기는 없습니다. 놓은 조각도 다시 선택해서 옮기거나 꺼낼 수 있어요.</p>
    <h3><Trophy/>세 라운드 개인전</h3><p>조각 수는 3개, 4개, 5개로 늘어납니다. 한 방의 2~6명은 같은 조각으로 동시에 풀어요. 라운드당 4분 안에 첫 시도로 맞히면 3점, 두 번째는 2점, 세 번째는 1점입니다. 합계가 같으면 공동 순위예요. 혼자 연습은 시간 제한이 없어요.</p>
    </div></Dialog>;
  const code=game==="secret-code", setup=gameSetup(game,3,fenceMode);
  let progression = "라운드 순서대로 후보 카드는 "+codeDeckProgression+"장, 단서는 "+CODE_ROUNDS.map(r=>r.clues).join(" → ")+"개입니다. 모든 단서에 맞는 다섯 장을 고르세요.";
  if(!code)progression=fenceMode==="course"?"3×3, 4×4, 5×5 순서로 풉니다.":fenceLabel(fenceMode)+" 크기로 서로 다른 세 문제를 풉니다.";
  else if(slots===4)progression="후보가 8장, 9장, 10장으로 늘어납니다.";
  else if(legacyCode)progression="12장, 14장, 16장의 후보 중 단서에 맞는 다섯 장을 고릅니다.";
  return <Dialog title={GAMES[game].name+" 규칙서"} close={close}><div className="rule-text">
    <h3><Layers/>문제 푸는 방법</h3><p>{code&&slots===4?"숫자와 기호 단서를 모두 만족하는 카드 네 장을 고르세요.":GAMES[game].guide}</p>
    <p>{code?"카드에는 숫자와 도형이 하나씩 표시됩니다. 바탕색은 단서의 색 견본과 일치하며, 같은 도형이라도 바탕색은 다를 수 있어요. ‘첫 번째 수’는 고른 카드 중 가장 작은 수입니다. 카드를 누르거나 내 코드의 빈자리에 끌어 놓으세요. 선택한 카드를 한 번 더 누르거나 후보 카드 쪽으로 끌어오면 되돌립니다.":"원하는 점에서 시작해 가로·세로로 쓸어 그리세요. 모서리에서 방향을 바꿔 한 번에 여러 변을 이을 수 있습니다. 짧게 누르면 한 변을 바꾸고, 지우개로 그으면 선을 지웁니다. 되돌리기는 마지막 획을 통째로 취소합니다. 쓰지 않을 변에는 × 메모를 남길 수 있어요. 닫힌 고리는 한 개여야 하고 서로 만나거나 갈라질 수 없습니다. 빈칸 주변에는 원하는 만큼 선을 놓을 수 있어요."}</p>
    <h3><Clock3/>세 라운드</h3><p>{progression} 라운드마다 {code&&slots===4?2:setup.seconds/60}분, 제출 기회는 세 번입니다. 모두 풀이를 마치거나 시간이 지나면 정답이 공개됩니다. 혼자 연습할 때는 시간 제한이 없습니다.</p>
    <h3><Trophy/>점수와 순위</h3><p>첫 시도에 맞히면 3점, 두 번째는 2점, 세 번째는 1점입니다. 기회를 다 쓰거나 넘기거나 시간이 다 되면 0점입니다. 세 라운드의 합계가 가장 높은 사람이 우승하고, 동점이면 공동 순위입니다.</p>
    <h3><UsersRound/>3~6인 조정</h3><p>인원이 늘어도 모두 같은 문제를 동시에 풀고 같은 횟수만큼 제출합니다. 먼저 맞힌 사람이 있어도 남은 사람은 계속 풀 수 있습니다. 풀이 속도에는 추가 점수가 없습니다.</p>
  </div></Dialog>;
}

function FenceOptions({mode,change}:{mode:FenceMode;change:(next:FenceMode)=>void}) {
  const [lang]=useLang();
  const t=UI[lang];
  return <fieldset className="fence-choices"><legend>{t.fenceGrid}</legend><div className="fence-options">
    {FENCE_MODES.map(value=>{
      const label=value==="course"?t.stepCourse:fenceLabel(value);
      const density=value==="course"?4:value;
      return <label key={value} className={"fence-option"+(value===mode?" picked":"")}>
        <input type="radio" name="fence-mode" checked={value===mode} aria-label={label} onChange={()=>change(value)}/>
        <span aria-hidden="true" className="grid-swatch" style={{backgroundSize:(100/density)+"% "+(100/density)+"%"}}/>
        <span>{label}</span>{value===mode&&<Check size={12}/>}
      </label>;
    })}
  </div><p>{mode==="course"?"3×3 → 4×4 → 5×5":fenceLabel(mode)}</p></fieldset>;
}
function BroadcastGuide({id}:{id:LobbyGameId}) {
  const [lang]=useLang();
  const t=UI[lang];
  const game = BROADCAST_GAMES[id];
  const gc = gameCopy(id, lang);
  return <div className="broadcast-guide">
    <h3>{t.gameIntro}</h3>
    <p>{lang==="ko"?game.summary:gc.guide||gc.tagline}</p>
    {lang==="ko"&&<ol>{game.rules.map(rule => <li key={rule}>{rule}</li>)}</ol>}
  </div>;
}
const GENRE_FILTERS = ["전체","추리","퍼즐","전략","심리·기억"] as const;
const SIZE_FILTERS = ["전체",2,3,4,5,6] as const;
type GenreFilter = typeof GENRE_FILTERS[number];
type SizeFilter = typeof SIZE_FILTERS[number];
function randomNickname(lang:Lang) {
  const pool = NICK_WORDS[lang];
  const word = pool[Math.floor(Math.random() * pool.length)];
  const num = 10 + Math.floor(Math.random() * 90);
  return word + num;
}
function matchGenre(genre: string, filter: GenreFilter) {
  if (filter === "전체") return true;
  if (filter === "추리") return /추리|논리/.test(genre);
  if (filter === "퍼즐") return /퍼즐|수리|공간|도형|경로/.test(genre);
  if (filter === "전략") return /전략|수 싸움|영역|보드/.test(genre);
  return /심리|기억|관찰|위험/.test(genre);
}
function matchSize(id: LobbyGameId, filter: SizeFilter) {
  if (filter === "전체") return true;
  if (!isGame(id)) return false;
  return gameSizes(id).includes(filter);
}
export function Lobby({game,upcoming,select,size,setSize,fenceMode,setFenceMode,linkShape,setLinkShape,nickname,invited,busy,error,clear,onSubmit,onGuide,practice,resumeCode,resume,sharedResume,resumeShared}:Props) {
  const [lang]=useLang();
  const t=UI[lang];
  const [name,setName]=useState(nickname),[code,setCode]=useState(invited),[join,setJoin]=useState(!!invited);
  const [localError,setLocalError]=useState("");
  const [catalogOpen,setCatalogOpen]=useState(false);
  const [query,setQuery]=useState("");
  const [genreFilter,setGenreFilter]=useState<GenreFilter>("전체");
  const [sizeFilter,setSizeFilter]=useState<SizeFilter>("전체");
  const [recentIds,setRecentIds]=useState<GameId[]>([]);
  const [favorites,setFavorites]=useState<GameId[]>([]);
  const [previousNickname,setPreviousNickname]=useState(nickname);
  const [previousInvite,setPreviousInvite]=useState(invited);
  if(nickname!==previousNickname){
    setPreviousNickname(nickname);
    if(nickname)setName(nickname);
  }
  if(invited!==previousInvite){
    setPreviousInvite(invited);
    if(invited){setCode(invited);setJoin(true);}
  }
  function browse(){
    clearAllErrors();
    setCatalogOpen(true);
    try{
      const raw=localStorage.getItem("pieceroom13:recent");
      const parsed=raw?JSON.parse(raw):[];
      setRecentIds((Array.isArray(parsed)?parsed:[]).filter((x):x is GameId=>isGame(x)).slice(0,4));
    }catch{setRecentIds([]);}
    try{
      const raw=localStorage.getItem("pieceroom13:favorites");
      const parsed=raw?JSON.parse(raw):[];
      setFavorites((Array.isArray(parsed)?parsed:[]).filter((x):x is GameId=>isGame(x)));
    }catch{setFavorites([]);}
  }
  function toggleFavorite(id:GameId){
    setFavorites(prev=>{
      const next=prev.includes(id)?prev.filter(x=>x!==id):[id,...prev];
      try{localStorage.setItem("pieceroom13:favorites",JSON.stringify(next));}catch{}
      return next;
    });
  }
  const [group,setGroup]=useState<ShelfGroup>("play");
  const [towerGoal,setTowerGoal]=useState<TowerGoal>(10);
  const [activeOriginal,setActiveOriginal]=useState<OriginalGame|null>(null);
  const selected = upcoming ?? game;
  const pending = upcoming ? lobbyCard(upcoming) : null;
  function changeGroup(next:ShelfGroup) {
    setGroup(next);
  }
  const sizes=gameSizes(game);
  const clearAllErrors=()=>{setLocalError("");clear();};
  const nick=(id:string)=><div className="nickname"><label className="field" htmlFor={id}>{t.nickname}</label><div className="input-wrap"><UserRound size={16}/><input id={id} autoComplete="nickname" maxLength={12} value={name} placeholder={t.nickPlaceholder} onChange={e=>{setName(e.target.value);if(localError)setLocalError("");}}/><button type="button" className="nick-random" title={t.randomNick} aria-label={t.randomNick} onClick={()=>{setName(randomNickname(lang));if(localError)setLocalError("");}}><Shuffle size={15}/></button></div></div>;
  const [setupOpen,showSetup]=useState(false);
  const [origin,setOrigin]=useState<DOMRect>();
  const cover={image:lobbyCard(selected).image,origin};
  function openCard(id:LobbyGameId,bounds?:DOMRect){
    if(busy)return;
    if(catalogOpen&&sizeFilter!=="전체"&&matchSize(id,sizeFilter))setSize(sizeFilter);
    setGroup("play");
    setOrigin(bounds);select(id,false);setActiveOriginal(null);setJoin(false);setCatalogOpen(false);showSetup(true);clearAllErrors();
  }
  function openOriginal(orig:OriginalGame,bounds?:DOMRect){
    if(busy)return;
    setOrigin(bounds);setActiveOriginal(orig);setJoin(false);setCatalogOpen(false);showSetup(false);clearAllErrors();
  }
  function closeCard(){setJoin(false);showSetup(false);clearAllErrors();}
  useEffect(()=>{
    const back=()=>{showSetup(false);setJoin(false);setCatalogOpen(false);setActiveOriginal(null);setOrigin(undefined)};
    window.addEventListener("popstate",back);
    return ()=>window.removeEventListener("popstate",back);
  },[]);
  const trimmedQuery=query.trim().toLowerCase();
  const filteredOriginals=ORIGINAL_GAMES.filter(orig=>{
    const oc=originalCopy(orig.id,lang);
    if(!matchGenre(orig.genre,genreFilter))return false;
    if(sizeFilter!=="전체"&&sizeFilter>4)return false;
    if(!trimmedQuery)return true;
    return orig.name.toLowerCase().includes(trimmedQuery)||oc.name.toLowerCase().includes(trimmedQuery)||orig.genre.toLowerCase().includes(trimmedQuery)||oc.summary.toLowerCase().includes(trimmedQuery)||"original".includes(trimmedQuery);
  });
  const filteredCatalog=LOBBY_GAME_IDS.filter(id=>{
    const card=lobbyCard(id), copy=gameCopy(id,lang);
    if(!matchGenre(card.genre,genreFilter)||!matchSize(id,sizeFilter))return false;
    if(!trimmedQuery)return true;
    const tagline=isGame(id)?GAMES[id].tagline:"";
    return card.name.toLowerCase().includes(trimmedQuery)||copy.name.toLowerCase().includes(trimmedQuery)||card.genre.toLowerCase().includes(trimmedQuery)||copy.genre.toLowerCase().includes(trimmedQuery)||tagline.toLowerCase().includes(trimmedQuery)||copy.tagline.toLowerCase().includes(trimmedQuery);
  });
  return <main className={"night-lobby theme-"+selected}>
    <LobbyShelf selected={selected} select={select} group={group} changeGroup={changeGroup} activate={openCard} activateOriginal={openOriginal} browse={browse}/>
    <section className="quick-play">
      <p aria-live="polite" aria-atomic="true">{group==="original"?originalCopy(ORIGINAL_GAMES[0].id,lang).summary:gameCopy(selected,lang).tagline}</p>
      <div>
        {group==="original"?<a className="quick-main" href={ORIGINAL_GAMES[0].href}><Play size={16} fill="currentColor"/>{t.playNow}</a>:<>
          <button className="quick-main" type="button" disabled={busy} onClick={()=>openCard(selected)} aria-haspopup="dialog">
            {pending?<><BookOpen size={17}/>{t.comingSoon}</>:<><UsersRound size={18}/>{t.createRoom}</>}
          </button>
          {!pending&&<button type="button" disabled={busy} onClick={()=>practice(name)}><Play size={14} fill="currentColor"/>{isWallGame(game)?t.sharedMatch:t.practice}</button>}
          <button type="button" disabled={busy} onClick={()=>{clearAllErrors();setOrigin(undefined);setJoin(true)}} aria-haspopup="dialog"><DoorOpen size={17}/>{t.joinByCode}</button>
        </>}
      </div>
    </section>
    {!join&&!setupOpen&&!activeOriginal&&<Alert>{error}</Alert>}
    {catalogOpen&&<Dialog title={t.browseAllTitle} close={()=>setCatalogOpen(false)}>
      <div className="catalog-modal">
        <div className="input-wrap catalog-search"><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t.searchPlaceholder} aria-label={t.searchAria}/></div>
        <div className="catalog-chip-rows">
          <div className="chip-row" role="group" aria-label={t.browseAll}>{GENRE_FILTERS.map(g=><button key={g} type="button" aria-pressed={genreFilter===g} onClick={()=>setGenreFilter(g)}>{t.genreFilters[g]}</button>)}</div>
          <div className="chip-row" role="group" aria-label={t.players}>{SIZE_FILTERS.map(s=><button key={s} type="button" aria-pressed={sizeFilter===s} onClick={()=>setSizeFilter(s)}>{s==="전체"?t.sizeFilters[s]:formatPlayers(s+"인",lang)}</button>)}</div>
        </div>
        {!trimmedQuery&&favorites.length>0&&genreFilter==="전체"&&sizeFilter==="전체"&&<div className="catalog-recent catalog-favorites"><strong>{t.favorites}</strong><div>{favorites.map(id=><button key={id} type="button" onClick={()=>openCard(id)}><Star size={12} fill="currentColor"/>{gameCopy(id,lang).name}</button>)}</div></div>}
        {!trimmedQuery&&recentIds.length>0&&genreFilter==="전체"&&sizeFilter==="전체"&&<div className="catalog-recent"><strong>{t.recent}</strong><div>{recentIds.map(id=><button key={id} type="button" onClick={()=>openCard(id)}>{gameCopy(id,lang).name}</button>)}</div></div>}
        {filteredOriginals.length>0&&<div className="catalog-section">
          <div className="catalog-section-head"><span className="catalog-section-tag original">PLAY original</span></div>
          <div className="catalog-grid">
            {filteredOriginals.map(orig=><a key={orig.id} className="catalog-item catalog-harbor" href={orig.href}>
              <div className="catalog-thumb"><img src={orig.image} alt="" loading="eager"/></div>
              <div className="catalog-item-body catalog-harbor-body"><strong>{originalCopy(orig.id,lang).name}</strong></div>
            </a>)}
          </div>
        </div>}
        {filteredCatalog.length>0&&<div className="catalog-section">
          <div className="catalog-section-head"><span className="catalog-section-tag">PLAY</span><small>{filteredCatalog.length}</small></div>
          <div className="catalog-grid">
            {filteredCatalog.map(id=>{
              const card=lobbyCard(id), copy=gameCopy(id,lang), soon=!isGame(id), tone=palettes[LOBBY_GAME_IDS.indexOf(id)%palettes.length];
              const fav=!soon&&favorites.includes(id);
              return <div key={id} className="catalog-card-wrap">
                <button type="button" className={"catalog-item"+(soon?" upcoming":"")} onClick={()=>openCard(id)}>
                  <div className="catalog-thumb"><img src={card.image} alt="" loading="lazy"/>{soon&&<span>{t.comingSoon}</span>}</div>
                  <div className="catalog-item-body">
                    <small style={{color:tone}}>{copy.genre||card.genre}</small>
                    <strong>{copy.name}</strong>
                    <span>{soon?t.comingSoon:formatPlayers(countLabel(id),lang)}</span>
                  </div>
                </button>
                {!soon&&<button type="button" className={"fav-star"+(fav?" on":"")} aria-label={t.favorites+" · "+copy.name} aria-pressed={fav} onClick={()=>toggleFavorite(id)}><Star size={14} fill={fav?"currentColor":"none"}/></button>}
              </div>;
            })}
          </div>
        </div>}
        {filteredOriginals.length===0&&filteredCatalog.length===0&&<p className="catalog-empty">{t.noResults} <button type="button" onClick={()=>{setGenreFilter("전체");setSizeFilter("전체");setQuery("")}}>{t.browseAll}</button></p>}
      </div>
    </Dialog>}
    {activeOriginal&&(()=>{
      const oc=originalCopy(activeOriginal.id,lang);
      return <Dialog cover={{image:activeOriginal.image,origin}} title={oc.name} close={()=>setActiveOriginal(null)}>
        <div className="original-detail">
          <p>{oc.summary}</p>
          <div className="original-modes">{oc.modes.map(mode=><span key={mode}>{mode}</span>)}</div>
          <a href={activeOriginal.href} className="primary full original-play-link">{oc.name} {t.playNow}<ArrowUpRight size={17}/></a>
        </div>
      </Dialog>;
    })()}
    {(setupOpen||join)&&<Dialog cover={cover} title={join?t.joinByCode:pending?gameCopy(selected,lang).name+" · "+t.comingSoon:gameCopy(game,lang).name} close={closeCard}
      aside={!pending&&!join?<button type="button" className="read-rules" onClick={onGuide}><BookOpen size={17}/>{t.rulebook}</button>:null}>
    {join?<form className="join-form" noValidate onSubmit={e=>{
        e.preventDefault();
        if(!name.trim()){setLocalError(t.nickRequired);document.getElementById("join-nick")?.focus();return;}
        if(code.trim().length!==6){setLocalError(t.codeRequired);document.getElementById("room-code")?.focus();return;}
        setLocalError("");onSubmit({mode:"join",name,code,game,size,fenceMode});
      }}>
      {nick("join-nick")}<label className="field" htmlFor="room-code">{t.roomCode}</label>
      <div className="input-wrap"><Hash size={16}/><input id="room-code" placeholder={t.roomCodePlaceholder} className="code-input" value={code} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={6} onChange={e=>{setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6));if(localError)setLocalError("");}}/></div>
      <Alert>{localError||error}</Alert><button className="primary full" disabled={busy} type="submit"><DoorOpen size={16}/>{busy?t.connecting:t.joinRoom}</button>
      {setupOpen&&<button className="back-card" type="button" onClick={()=>{setJoin(false);clearAllErrors();}}>{gameCopy(selected,lang).name}</button>}
    </form>:pending?<BroadcastGuide id={selected}/>:<section className="setup-panel">
      <form noValidate onSubmit={e=>{
        e.preventDefault();
        if(!name.trim()){setLocalError(t.nickRequired);document.getElementById("nick")?.focus();return;}
        setLocalError("");onSubmit({mode:"create",game,size,fenceMode,name,code:"",towerGoal:game==="equation-tower"?towerGoal:undefined,linkShape:game==="color-link"&&typeof linkShape==="number"?linkShape:undefined});
      }}>
        <div className="setup-fields">{sizes.length===1?<div className="solo-count-badge"><UsersRound size={16}/><span><b>{t.soloTwoBadge}</b> · {t.soloTwoDesc}</span></div>:<fieldset className="count-field"><legend>{t.players}</legend><div className={isWallGame(game)?"counts wall-counts":"counts"}>{sizes.map(n=><label className={"count"+(size===n?" active":"")} key={n}>
          <input type="radio" name="size" aria-label={formatPlayers(n+"인",lang)} checked={size===n} onChange={()=>{setSize(n);clearAllErrors();}}/><span className="mini-table" aria-hidden="true"><i/>{Array.from({length:n},(_,j)=>{const a=-Math.PI/2+j*2*Math.PI/n;return <b key={j} style={{left:(50+Math.cos(a)*43)+"%",top:(50+Math.sin(a)*41)+"%"}}/>;})}</span><span className="count-value">{formatPlayers(n+"인",lang)}</span>
        </label>)}</div></fieldset>}{nick("nick")}</div>
        {game==="equation-tower"&&<fieldset className="tower-goals count-field"><legend>{t.winScore}</legend>
          {towerGoals.map(goal=><label className="secondary" key={goal}>
            <input type="radio" name="tower-goal" checked={towerGoal===goal} onChange={()=>setTowerGoal(goal)}/>{goal}{t.firstTo}
          </label>)}
        </fieldset>}
        {game==="loop-fence"&&<FenceOptions mode={fenceMode} change={setFenceMode}/>}
        {game==="color-link"&&<fieldset className="link-shape-field count-field"><legend>{t.shapeBoard}</legend><div className="link-shape-chips">
          <button type="button" aria-pressed={linkShape==="random"} onClick={()=>setLinkShape("random")}>{t.random}</button>
          {linkLayoutNames.map((label,idx)=><button key={label} type="button" aria-pressed={linkShape===idx} onClick={()=>setLinkShape(idx)}>{LINK_SHAPE_NAMES[lang][idx]??label}</button>)}
        </div></fieldset>}
        <Alert>{localError||error}</Alert>
        <div className="setup-actions">
          <button type="button" className="secondary practice-button" disabled={busy} onClick={()=>practice(name)}><Play size={16} fill="currentColor"/>{isWallGame(game)?t.sharedMatch:t.practice}</button>
          <button type="submit" className="primary create-button" disabled={busy}><UsersRound size={18}/><span>{busy?t.connecting:t.createRoom}</span></button>
        </div>
        <div className="card-links">
          <button type="button" disabled={busy} onClick={()=>{clearAllErrors();setJoin(true)}}><DoorOpen size={17}/>{t.joinByCode}</button>
          {sharedResume&&<button type="button" onClick={resumeShared}><RotateCcw size={15}/>{t.resume}</button>}
          {resumeCode&&<button type="button" onClick={resume}><RotateCcw size={15}/>{resumeCode}</button>}
          {game==="hidden-word"&&<a href="/similarity">{t.similarity}</a>}
        </div>
      </form>
    </section>}
    </Dialog>}
  </main>;
}
