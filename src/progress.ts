import { TOPICS } from "./topics/index";

const SLOT = "trace-by-hand.v1";

/** A mix-up counts as fixed after this many problems with a trap for it and no step into it. */
export const TO_FIX = 2;

export interface TopicRecord {
  done: number;
  /** Problems with every move right at the first try. */
  clean: number;
  /** Idea → how many good problems are still needed. */
  mixups: Record<string, number>;
}
export type Progress = Record<string, TopicRecord>;

const whole = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);

/** The browser's storage can hold anything, so keep only what makes sense. */
export function clean(raw: unknown): Progress {
  const out: Progress = {};
  for (const t of TOPICS) {
    const r = (raw as Progress | null)?.[t.id] as Partial<TopicRecord> | undefined;
    const mixups: Record<string, number> = {};
    for (const idea of Object.keys(t.ideas)) {
      const n = whole(r?.mixups?.[idea], TO_FIX);
      if (n) mixups[idea] = n;
    }
    out[t.id] = { done: whole(r?.done, 1e6), clean: whole(r?.clean, 1e6), mixups };
  }
  return out;
}
export function load(): Progress {
  try {
    return clean(JSON.parse(localStorage.getItem(SLOT) ?? "null"));
  } catch {
    return clean(null);
  }
}
export function save(p: Progress) {
  try {
    localStorage.setItem(SLOT, JSON.stringify(p));
  } catch {
    // Storage is blocked or full: the page still works, it just forgets.
  }
}

/** The mix-up to practise next: the one that still needs the most. */
export const nextMixup = (r: TopicRecord): string | null => Object.entries(r.mixups).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

/** Writes down a finished problem. Returns the mix-ups that are fixed now. */
export function finish(r: TopicRecord, outcome: { made: Set<string>; trapped: Set<string>; clean: boolean }): string[] {
  r.done++;
  if (outcome.clean) r.clean++;
  const fixed: string[] = [];
  for (const idea of outcome.made) r.mixups[idea] = TO_FIX;
  for (const idea of Object.keys(r.mixups)) {
    if (outcome.made.has(idea) || !outcome.trapped.has(idea)) continue;
    if (--r.mixups[idea] <= 0) {
      delete r.mixups[idea];
      fixed.push(idea);
    }
  }
  return fixed;
}
