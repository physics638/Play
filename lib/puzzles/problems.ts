import { isExtraGame } from "../extra-games";
import { makeExtraProblem } from "./extra";
import { randomIndex } from "../heavy13";
import type { FenceMode, PuzzleId } from "../game-catalog";
import type { Problem, PuzzleRecord } from "./model";
import { CODE_ROUNDS } from "../game-catalog";
import { symmetryProblem } from "./symmetry-generator";
import { codeProblem } from "./secret-code";
import originalBoards from "./fence-bank.json";
import largeBoards from "./fence-large.json";

export function makeProblem(game: PuzzleId, round: number, mode: FenceMode, previous: PuzzleRecord[], slots = 5, now = Date.now(), linkShape?: number): {problem:Problem; solution:number[]} {
  if (game!=="russian-roulette"&&game!=="piggy-bank"&&game!=="card-janggi"&&isExtraGame(game)) return makeExtraProblem(game, round, now, linkShape);
  if (game === "symmetry") return symmetryProblem(round);
  if (game === "secret-code") {
    const first = previous[0]?.problem;
    const legacy = slots === 4 || (first?.kind === "secret-code" && first.cards.length !== CODE_ROUNDS[0].cards);
    return codeProblem(round, slots, legacy);
  }
  const size = mode === "course" ? 2 + round : mode;
  const seen = new Set(previous.map(record => record.solution.join(",")));
  const bank = (size >= 10 ? largeBoards : originalBoards).filter(board => board.size === size);
  // The large banks are ordered by remaining deductions and clue density.
  const tier = size >= 10 ? bank.slice(Math.floor((round-1)*bank.length/3), Math.floor(round*bank.length/3)) : bank;
  const options = tier.filter(board => !seen.has(board.solution.join(",")));
  const board = options[randomIndex(options.length)];
  return {problem: {kind:"loop-fence", size, clues:board.clues}, solution:board.solution};
}
