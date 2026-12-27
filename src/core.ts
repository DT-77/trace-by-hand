/** A topic turns a problem into a list of frames. In every frame exactly one move is right. */

export type Tone = "plain" | "now" | "done" | "off" | "empty" | "pivot";

/** Positions are in squares of the exercise paper. Cells are 2 squares wide. */
export interface Shape {
  kind: "cell" | "node" | "edge" | "text";
  /** Shapes with an id can be clicked. Two shapes may share one id. */
  id?: string;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  label: string;
  /** Small text under the shape. */
  sub?: string;
  tone?: Tone;
}
export interface Board {
  w: number;
  h: number;
  shapes: Shape[];
}
export interface Choice {
  id: string;
  label: string;
}
/** What somebody with a wrong idea would pick here. */
export interface Slip {
  pick: string;
  idea: string;
}
export interface Frame {
  board: Board;
  ask: string;
  answer: string;
  /** Other clicks that mean the same as the answer. */
  same?: string[];
  choices?: Choice[];
  slips: Slip[];
  /** Shown after the right move. */
  why: string;
  /** Which rule of the topic is being used. */
  rule: number;
  /** The line this move adds to the trace table… */
  row: string[];
  /** Places the number passes on its way, for the film. The last one can be where it ends. */
  hops?: string[];
  /** …or changes, if it belongs to the line before. */
  sameRow?: boolean;
}
export interface Run {
  cols: string[];
  /** The first line of the trace table, before any move. */
  first?: string[];
  frames: Frame[];
  end: Board;
  endText: string;
  /** The finished answer, so the tests can compare it with another method. */
  result: unknown;
}
export interface Idea {
  /** "You …" what the learner seems to think. */
  name: string;
  /** Why it doesn't work here. */
  fix: string;
}
export interface OwnInput {
  label: string;
  example: string;
  min: number;
  max: number;
  /** Largest number allowed. */
  top: number;
  distinct: boolean;
}
export interface Topic {
  id: string;
  name: string;
  group: string;
  /** What you do, in one line. */
  does: string;
  rules: string[];
  ideas: Record<string, Idea>;
  /** Null when this problem isn't a good one, for example because two moves would be right. */
  make(rng: Rng, own?: number[]): Run | null;
  own?: OwnInput;
}

export type Rng = () => number;

/** mulberry32: the same seed always gives the same problem, so a link can carry it. */
export function rngFrom(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
export function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** n different numbers between lo and hi. */
export function distinct(rng: Rng, n: number, lo: number, hi: number): number[] {
  const s = new Set<number>();
  while (s.size < n) s.add(int(rng, lo, hi));
  return [...s];
}

/** Keeps the slips that really are wrong moves here. If two ideas pick the same thing, the first one is named. */
export function slips(answer: string, ideas: Record<string, string | null | undefined>): Slip[] {
  const out: Slip[] = [];
  for (const [idea, pick] of Object.entries(ideas)) {
    if (pick && pick !== answer && !out.some((s) => s.pick === pick)) out.push({ pick, idea });
  }
  return out;
}

export const cellId = (i: number) => `c${i}`;

/** A row of cells with its places written underneath. */
export function cells(values: (number | null)[], y: number, tone: (i: number) => Tone, opts: { x?: number; id?: ((i: number) => string | undefined) | null; places?: boolean } = {}): Shape[] {
  const { x = 1, id = cellId, places = true } = opts;
  return values.map((v, i) => ({
    kind: "cell" as const,
    id: id?.(i),
    x: x + i * 2,
    y,
    label: v === null ? "" : String(v),
    sub: places ? String(i) : undefined,
    tone: v === null && tone(i) === "plain" ? ("empty" as const) : tone(i),
  }));
}
export const text = (x: number, y: number, label: string): Shape => ({ kind: "text", x, y, label });

export const targets = (f: Frame): Set<string> => new Set([...f.board.shapes.flatMap((s) => (s.id ? [s.id] : [])), ...(f.choices ?? []).map((c) => c.id)]);
