import type { Rng, Run, Topic } from "../core";
import { rngFrom } from "../core";
import { binarySearch, hashTable, insertionSort, merge, partition } from "./arrays";
import { bfs, dfs, dijkstra, kruskal } from "./graphs";
import { heap, searchTree } from "./trees";

export const TOPICS: Topic[] = [binarySearch, insertionSort, partition, merge, hashTable, heap, searchTree, bfs, dfs, dijkstra, kruskal];
export const topicById = (id: string) => TOPICS.find((t) => t.id === id);

export const MAX_SEED = 99_999;

/** The problem behind a seed. A topic can refuse a problem, then the same generator tries again. */
export function problem(topic: Topic, seed: number): Run {
  const rng: Rng = rngFrom(seed);
  for (;;) {
    const run = topic.make(rng);
    if (run) return run;
  }
}

/** How many moves of this problem would show the wrong idea. */
export const traps = (run: Run, idea: string) => run.frames.filter((f) => f.slips.some((s) => s.idea === idea)).length;

/** A new seed. With an idea, one where that idea leads to a wrong move, twice if possible. */
export function pickSeed(topic: Topic, idea: string | null, random: () => number = Math.random): number {
  const roll = () => Math.floor(random() * (MAX_SEED + 1));
  if (!idea) return roll();
  let best = roll();
  let most = 0;
  for (let i = 0; i < 200 && most < 2; i++) {
    const seed = roll();
    const n = traps(problem(topic, seed), idea);
    if (n > most) [best, most] = [seed, n];
  }
  return best;
}

/** Reads "7, 3 9" for the topics that take the learner's own numbers. */
export function parseOwn(topic: Topic, raw: string): { numbers: number[] } | { error: string } {
  const own = topic.own;
  if (!own) return { error: "This one picks its own numbers." };
  const parts = raw.split(/[\s,;]+/).filter(Boolean);
  if (parts.some((p) => !/^\d{1,4}$/.test(p))) return { error: "Use whole numbers with commas between them." };
  const numbers = parts.map(Number);
  if (numbers.length < own.min || numbers.length > own.max) return { error: `Use ${own.min} to ${own.max} numbers. You have ${numbers.length}.` };
  if (numbers.some((n) => n > own.top)) return { error: `The biggest number can be ${own.top}.` };
  if (own.distinct && new Set(numbers).size < numbers.length) return { error: "Use each number only once, so that every step has one right answer." };
  return { numbers };
}
