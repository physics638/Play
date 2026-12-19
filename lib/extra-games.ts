export const EXTRA_GAMES = {
  "russian-roulette": {name:"러시안 룰렛",type:"play 변형",genre:"위험 관리 · 기억",image:"/lobby/russian-roulette.webp",
    tagline:"단서를 읽고 바뀐 신호를 추적하세요.",guide:"크레딧으로 정보를 얻고 신호를 옮기세요. 절반이 크레딧을 다 쓰면 최종 지도에서 각자의 자리 신호를 확인합니다.",material:"4·6인 · 비공개 크레딧 16개"},
  "equation-traffic": {name:"수식 신호등",type:"play 변형",genre:"수리 · 논리",image:"/lobby/equation-traffic.webp",
    tagline:"등식을 숨기고 상대가 만든 수식을 맞히세요.",guide:"9칸 등식을 각자 비공개로 만든 뒤 상대의 등식을 추리합니다. 초록은 자리까지 일치, 노랑은 다른 자리, 빨강은 남은 기호에 없음을 뜻합니다.",material:"비공개 9칸 출제 · 6회 추리"},
  "world-flags": {name:"만국기",type:"play 변형",genre:"관찰 · 논리",image:"/lobby/world-flags.webp",
    tagline:"짧게 본 국기를 기억해서 찾아내세요.",guide:"250개 국기에서 열 장을 보여줍니다. 그다음 후보 30장 중 본 국기 다섯 장을 순서에 상관없이 고르세요.",material:"국기 풀 250개 · 후보 30개"},
  "hidden-word": {name:"히든 워드",type:"play 변형",genre:"단어 추리",image:"/lobby/hidden-word.webp",
    tagline:"한 사람은 출제하고, 나머지는 연관어로 추리하세요.",guide:"힌트와 유사도는 입력 즉시 공개됩니다. 95% 이상이면 참가자가 답을 내고, 모두 틀리면 출제자가 차수에 따라 1·2·3점을 받습니다.",material:"출제자 교대 · 연관도 단서"},
  "equation-tower": {name:"수식의 탑",type:"play 변형",genre:"수리 퍼즐",image:"/lobby/equation-tower.webp",
    tagline:"블록 묶음을 옮겨 목표값과 높이를 맞추세요.",guide:"가장 먼저 이동 횟수를 제출한 사람이 최초 제안자가 됩니다. 더 적게 풀 수 있다면 도전하세요. 블록을 묶어 옮기거나 뒤집어 목표 층수와 계산값을 맞춥니다.",material:"블록 9개 · 대전 목표 6~7층"},
  "piggy-bank": {name:"돼지 저금통",type:"play 변형",genre:"기억 · 심리전",image:"/lobby/piggy-bank.webp",
    tagline:"동전을 세어 기억하고, 상대의 답을 의심하세요.",guide:"세 저금통에 흑·백 동전을 넣고 받을 사람을 고르세요. 틀린 대답을 의심하면 점수를 얻습니다.",material:"공용 저금통 3개 · 흑백 동전"},
  "card-janggi": {name:"카드 장기",type:"play 변형",genre:"카드 전략",image:"/lobby/card-janggi.webp",
    tagline:"행마 카드의 순서를 정하고 상대 장을 잡으세요.",guide:"행마 카드 5장을 비공개로 배열하세요. 첫 배열에서만 후공은 4장을 고릅니다. 공개된 카드로 상대 장을 잡거나 내 장을 상대 장의 시작 칸까지 이동시키세요.",material:"6×6 · 행마 카드 5종"},
  "color-link": {name:"컬러 링크",type:"play 변형",genre:"경로 퍼즐",image:"/lobby/color-link.webp",
    tagline:"말을 놓고, 상대의 배치에 연결을 요구하세요.",guide:"선공 첫 수는 말 한 개, 이후에는 서로 다른 색 말 두 개씩 놓습니다. 상대가 불가능을 선언하면 겹치지 않는 경로를 증명하세요.",material:"2인 대결 · 모양 판 10종"}
} as const;

export type ExtraId = keyof typeof EXTRA_GAMES;
export function isExtraGame(game: unknown): game is ExtraId {
  return typeof game === "string" && Object.hasOwn(EXTRA_GAMES, game);
}
