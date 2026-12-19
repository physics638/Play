import { CODE_ROUNDS } from "../game-catalog";
import { randomIndex } from "../heavy13";
import type { Card, ClueKey, Problem } from "./model";

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A bit identifies one clue. Four-card games use the first twelve.
const feature = {
  sum: 0, span: 1, outer: 2, inner: 3, odd: 4, adjacent: 5,
  mark0: 6, mark1: 7, mark2: 8, gap1: 9, gap2: 10, gap3: 11,
  gap4: 12, alternating: 13,
} as const satisfies Partial<Record<ClueKey, number>>;
const classicKeys = Object.keys(feature) as (keyof typeof feature)[];
const modernKeys = [
  "meanRemainder", "span", "outerMiddle", "inner", "odd", "adjacent",
  "colorBalance", "colorValue", "colorEcho", "gap1", "gap2", "gap3", "gap4", "alternating",
  "zigzag", "shapeValue", "shapeEcho"
] as const satisfies readonly ClueKey[];

function measure(hand: Card[], values: Int16Array, modern: boolean) {
  const first = hand[0].value, last = hand[hand.length - 1].value;
  let sum = 0, odd = 0, adjacent = 0, alternating = 0;
  let balance = 0, colorValue = 0, echo = 0, shapeValue = 0, shapeEcho = 0;
  values[feature.mark0] = values[feature.mark1] = values[feature.mark2] = 0;
  for (let i = 0; i < hand.length; i++) {
    const {value, mark} = hand[i];
    sum += value;
    odd += value % 2;
    alternating += i % 2 ? -value : value;
    values[feature.mark0 + mark]++;
    if (modern) {
      const sign = Number(hand[i].color === 0) - Number(hand[i].color === 1);
      balance += sign;
      colorValue += sign * value;
      shapeValue += (Number(mark === 0) - Number(mark === 1)) * value;
    }
    if (i > 0) {
      if (modern) {
        if (hand[i].color === hand[i - 1].color) echo++;
        if (mark === hand[i - 1].mark) shapeEcho++;
      }
      const gap = value - hand[i - 1].value;
      values[feature.gap1 + i - 1] = gap;
      if (gap === 1) adjacent++;
    }
  }
  values[feature.sum] = sum;
  values[feature.span] = last - first;
  values[feature.outer] = first + last;
  values[feature.inner] = sum - first - last;
  values[feature.odd] = odd;
  values[feature.adjacent] = adjacent;
  if (hand.length === 5) values[feature.alternating] = alternating;
  if (modern) {
    values[0] = sum % 9;
    values[2] = first + last - 2 * hand[2].value;
    values[6] = balance;
    values[7] = colorValue;
    values[8] = echo;
    values[14] = 2 * hand[1].value - hand[2].value + 2 * hand[3].value;
    values[15] = shapeValue;
    values[16] = shapeEcho;
  }
}

function rivalClues(cards: Card[], slots: number, expected: Int16Array, answer: Card[], modern: boolean) {
  const rivals = new Uint8Array(1 << expected.length);
  const values = new Int16Array(expected.length), hand: Card[] = [];
  function visit(start: number) {
    if (hand.length === slots) {
      if (hand.every((card, index) => card === answer[index])) return;
      measure(hand, values, modern);
      let mask = 0;
      for (let i = 0; i < values.length; i++) {
        if (values[i] === expected[i]) mask |= 1 << i;
      }
      rivals[mask] = 1;
      return;
    }
    const last = cards.length - (slots - hand.length);
    for (let i = start; i <= last; i++) {
      hand.push(cards[i]);
      visit(i + 1);
      hand.pop();
    }
  }
  visit(0);
  // If a rival matches a set of clues, it also matches each subset.
  for (let bit = 1; bit < rivals.length; bit *= 2) {
    for (let group = 0; group < rivals.length; group += 2 * bit) {
      for (let i = group; i < group + bit; i++) rivals[i] |= rivals[i + bit];
    }
  }
  return rivals;
}

function chooseClues(rivals: Uint8Array, count: number, modern: boolean) {
  const markBits = (1 << feature.mark0) | (1 << feature.mark1) | (1 << feature.mark2);
  const colorBits = markBits;
  const shapeBits = (1 << modernKeys.indexOf("shapeValue")) | (1 << modernKeys.indexOf("shapeEcho"));
  let bestScore = -1;
  const best: number[] = [];
  // A color-free or shape-free reading must admit a second hand.
  // Within those sets, prefer clues that are individually necessary.
  function choose(mask: number, nextBit: number, remaining: number) {
    if (remaining > 0) {
      const lastBit = rivals.length >> remaining;
      for (let bit = nextBit; bit <= lastBit; bit *= 2) {
        choose(mask | bit, bit * 2, remaining - 1);
      }
      return;
    }
    if (rivals[mask]) return;
    if (modern && (!(mask & ~(colorBits | shapeBits)) ||
      !rivals[mask & ~colorBits] || !rivals[mask & ~shapeBits])) return;
    const color = Number(!!(mask & (1 << 6))) + Number(!!(mask & (1 << 7))) + Number(!!(mask & (1 << 8)));
    const exactGaps = [9, 10, 11, 12].filter(bit => mask & (1 << bit)).length;
    let needed = 0;
    for (let bits = mask; bits; bits &= bits - 1) {
      const bit = bits & -bits;
      needed += rivals[mask ^ bit];
    }
    const score = modern ? 6 * needed + 3 * color - 7 * exactGaps : 2 * needed + Number((mask & markBits) !== 0);
    if (score > bestScore) { bestScore = score; best.length = 0; }
    if (score === bestScore) best.push(mask);
  }
  choose(0, 1, count);
  return best.length ? best[randomIndex(best.length)] : 0;
}

export function codeProblem(round: number, slots: number, legacy: boolean): {problem: Extract<Problem, {kind: "secret-code"}>; solution: number[]} {
  const setup = CODE_ROUNDS[round - 1];
  const cardCount = legacy ? (slots === 4 ? 7 + round : 10 + 2 * round) : setup.cards;
  const clueCount = legacy ? slots : setup.clues;
  const poolSize = legacy ? (slots === 4 ? 17 : 24) : 32;
  const pool = Array.from({length: poolSize}, (_, i) => i + 1);
  const symbols = shuffled([0, 1, 2]);
  const marks = shuffled(Array.from({length: cardCount}, (_, i) => symbols[i % symbols.length]));
  const colors = legacy ? [] : shuffled(Array.from({length: cardCount}, (_, i) => i % 3));
  const cards: Card[] = shuffled(pool).slice(0, cardCount).sort((a, b) => a - b).map((value, i) => ({value, mark: marks[i], ...(legacy ? {} : {color: colors[i]})}));
  const answer = shuffled(cards).slice(0, slots).sort((a, b) => a.value - b.value);
  const keys: readonly ClueKey[] = legacy ? (slots === 4 ? classicKeys.slice(0, 12) : classicKeys) : modernKeys;
  const expected = new Int16Array(keys.length);
  measure(answer, expected, !legacy);
  const mask = chooseClues(rivalClues(cards, slots, expected, answer, !legacy), clueCount, !legacy);
  if (!mask) return codeProblem(round, slots, legacy);
  const clues = shuffled(keys.flatMap((key, i) => mask & (1 << i) ? [{key, value: expected[i]}] : []));
  return {problem: {kind:"secret-code" as const, cards, clues, slots}, solution: answer.map(card => card.value)};
}
