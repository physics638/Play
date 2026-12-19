import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false, logLevel: "silent", cacheDir: "node_modules/.vite-secret-code-tests",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
let makeProblem;
try {
  ({ makeProblem } = await vite.ssrLoadModule("/lib/puzzles/problems.ts"));
} finally {
  await vite.close();
}

// Solve from the clues shown to a player, independently of the generator's masks.
function solutionsFor({cards, slots, clues}) {
  const answers = [], hand = [];
  function visit(start) {
    if (hand.length < slots) {
      for (let i = start; i <= cards.length - (slots - hand.length); i++) {
        hand.push(cards[i]);
        visit(i + 1);
        hand.pop();
      }
      return;
    }
    const nums = hand.map(c => c.value), low = nums[0], high = nums.at(-1);
    const gaps = nums.slice(1).map((value, i) => value - nums[i]);
    const [mark0, mark1, mark2] = [0, 1, 2].map(mark => hand.filter(c => c.mark === mark).length);
    const sum = nums.reduce((total, n) => total + n, 0);
    const color = k => hand.filter(c => c.color === k);
    const coloredSum = k => color(k).reduce((total, c) => total + c.value, 0);
    const info = {
      meanRemainder: sum % 9, outerMiddle: low + high - 2 * nums[2],
      colorBalance: color(0).length - color(1).length, colorValue: coloredSum(0) - coloredSum(1),
      colorEcho: hand.slice(1).filter((c, i) => c.color === hand[i].color).length,
      shapeEcho: hand.slice(1).filter((c, i) => c.mark === hand[i].mark).length,
      shapeValue: hand.reduce((total,c)=>total+(Number(c.mark===0)-Number(c.mark===1))*c.value,0),
      zigzag: 2 * nums[1] + 2 * nums[3] - nums[2],
      sum, span: high - low, outer: high + low, inner: sum - high - low,
      odd: nums.filter(n => n % 2).length, adjacent: gaps.filter(n => n === 1).length,
      gap1: gaps[0], gap2: gaps[1], gap3: gaps[2], gap4: gaps[3], mark0, mark1, mark2,
      alternating: nums.reduce((total, n, i) => total + (i % 2 ? -n : n), 0),
    };
    if (clues.every(c => info[c.key] === c.value)) answers.push(nums);
  }
  visit(0);
  return answers;
}

test("normal rounds deal 16, 18 and 26 distinct cards with five, five and six unique clues", () => {
  const records = [];
  for (const [index, [cards, clues]] of [[16, 5], [18, 5], [26, 6]].entries()) {
    const {problem, solution} = makeProblem("secret-code", index + 1, "course", records);
    assert.equal(problem.slots, 5);
    assert.ok(problem.clues.some(c => c.key.startsWith("color")));
    assert.ok(problem.clues.some(c => c.key.startsWith("shape")));
    assert.equal(new Set(problem.cards.map(c => c.color)).size, 3);
    assert.equal(problem.cards.length, cards);
    assert.equal(new Set(problem.cards.map(c => c.value)).size, cards);
    assert.equal(problem.clues.length, clues);
    assert.equal(new Set(problem.clues.map(c => c.key)).size, clues);
    assert.deepEqual(solutionsFor(problem), [solution]);
    for (const type of ["shape","color"]) {
      const reduced = problem.clues.filter(c => !c.key.startsWith(type));
      assert.ok(solutionsFor({...problem,clues:reduced}).length > 1, type + " clues must affect the solution");
    }
    records.push({problem, solution});
  }
});

test("matches already in progress finish with their original decks", () => {
  for (const [slots, sizes] of [[4, [8, 9, 10]], [5, [12, 14, 16]]]) {
    const first = {kind:"secret-code", cards:Array(sizes[0])};
    const records = [{problem:first}];
    for (const round of [2, 3]) {
      const {problem, solution} = makeProblem("secret-code", round, "course", records, slots);
      assert.equal(problem.cards.length, sizes[round - 1]);
      assert.equal(problem.slots, slots);
      assert.deepEqual(solutionsFor(problem), [solution]);
      records.push({problem, solution});
    }
  }
});
