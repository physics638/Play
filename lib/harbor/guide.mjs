// A guided first chart. Only the introductory puzzle discloses an intended move.
export const guide = {
  ko: {
    crew:"공개 목표를 모두 달성하고 내 비밀 목표도 하나 이상 이루면 우승 후보가 됩니다. 그중 점수가 가장 높은 사람이 이겨요.",
    stars:"최단 항로로 별 7개 모으기",
    lesson:"2수 입문", moves:"조작 / 최단", cargo:"★ 화물을 깃발까지", mission:"임무", week:"최근 7일", back:"오늘의 항로로",
    start:"★가 화물이에요. A선을 골라 일반 출항하세요. → 한 칸 뒤 해류가 위로 밀어줘요.",
    swap:"A선의 ↑는 막혀요. ⇄를 눌러 B선의 →를 1개 빌린 뒤 출항하세요.",
    retry:"다른 항로를 발견했네요. 2수로 풀려면 되돌리기로 한 수씩 돌아가세요.",
    tip:"배를 고르면 첫 화살표로 움직여요. 화물을 도착시키고 표시된 임무도 달성하세요.",
    blocked:"이 조작은 막혀요. 다른 배나 항로를 선택하세요.", unplayed:"미완료"
  },
  en: {
    crew:"Complete all public goals and at least one of your own secret goals to qualify. Highest qualifying score wins.",
    stars:"Earn seven stars by matching par",
    lesson:"2-move intro", moves:"Moves / par", cargo:"★ Deliver to flag", mission:"Mission", week:"Last 7 days", back:"Back to today",
    start:"★ marks cargo. Select A and sail →. The current carries A up.",
    swap:"A’s ↑ is blocked. Select ⇄, swap one arrow with B for →, then sail.",
    retry:"Exploring another route? Undo to get back on the two-move path.",
    tip:"Select a ship to sail by its first arrow. Deliver the cargo and complete any listed task.",
    blocked:"Blocked. Try a different ship or route.", unplayed:"Unfinished"
  },
  ja: {
    crew:"全公開目標と自分の秘密目標を1つ以上達成した人の中で、最高得点の人が勝ちます。",
    stars:"最短航路で星を7つ集めよう",
    lesson:"2手で入門", moves:"手数 / 最短", cargo:"★ 旗まで運ぶ", mission:"任務", week:"直近7日間", back:"今日の航路へ",
    start:"★は貨物です。A船を選び通常出航。→に進むと海流で上に移動します。",
    swap:"A船の↑は進めません。⇄でB船の→を1個交換して出航しましょう。",
    retry:"別の航路です。2手で解くには一手ずつ戻しましょう。",
    tip:"船を選び先頭の矢印で移動。貨物を届け、表示された任務も達成しましょう。",
    blocked:"通れません。別の船や航路を選びましょう。", unplayed:"未達成"
  },
  zh: {
    crew:"完成全部公开目标及至少一个自己的秘密目标即可获得获胜资格。符合条件者中得分最高的人获胜。",
    stars:"以最短航线集齐七颗星",
    lesson:"两步入门", moves:"步数 / 最短", cargo:"★ 运至旗帜", mission:"任务", week:"最近七天", back:"返回今日航线",
    start:"★ 表示货物。选择 A 船普通出航，向 → 移动一格后海流会把船推向上方。",
    swap:"A 船的 ↑ 被挡住了。点 ⇄ 与 B 船交换一个箭头，获得 → 后出航。",
    retry:"这是另一条路线。请逐步撤销，回到两步航线。",
    tip:"选船后按第一个箭头移动。把货物送到旗帜处，并完成所示任务。",
    blocked:"无法行动，请换一艘船或航线。", unplayed:"未完成"
  }
};

export function lessonStep(board,moves) {
  if(board.id!=="v3-p1")return null;
  if(!moves.length)return "start";
  const [first]=moves;
  return moves.length===1&&first.ship===0&&first.k===0&&!first.type?"swap":"retry";
}

// Each date has a separate save even when the deck wraps around.
export function dailyChart(deck,day) {
  const index=Math.round((Date.parse(day)-Date.UTC(2026,11,8))/86400000);
  return deck[((index%deck.length)+deck.length)%deck.length];
}
