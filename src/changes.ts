import type { Board, Shape } from "./core";

// Compares two boards and says what a pencil and a hand would have to do in between:
// numbers move, numbers are crossed out, lines are drawn. The drawing itself is in ui/play.ts.

export interface Point {
  x: number;
  y: number;
}
export type Change =
  /** A number that stands somewhere else now. `from` is null for one that wasn't on the paper before. */
  | { kind: "move"; i: number; from: Point | null; via: Point[]; /** The box travels with its number. */ whole: boolean }
  | { kind: "cross"; i: number; /** How many places from the number that decided it. */ far: number }
  | { kind: "draw"; i: number; /** Drawn from its second end to its first. */ back: boolean }
  /** Something new appears where it stands: a visited place, or another total. */
  | { kind: "pop"; i: number; what: "body" | "sub" }
  | { kind: "fade"; i: number };

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const lit = (s?: Shape) => s?.tone === "done" || s?.tone === "now";

export function changes(prev: Board, next: Board, hops: string[] = [], hint: string | null = null): Change[] {
  const out: Change[] = [];
  const decided = hint ? prev.shapes.find((s) => s.id === hint) : undefined;
  next.shapes.forEach((s, i) => {
    const old = prev.shapes.find((p) => p.kind === s.kind && same(p, s) && p.x2 === s.x2 && p.y2 === s.y2);
    if (s.kind === "edge") {
      if (!old) out.push({ kind: "fade", i });
      else if (s.tone === "done" && !lit(old)) {
        // The pen starts at the end that was reached before.
        const at = (x: number, y: number) => prev.shapes.find((p) => p.kind === "node" && p.x === x && p.y === y);
        out.push({ kind: "draw", i, back: !lit(at(s.x, s.y)) && lit(at(s.x2!, s.y2!)) });
      }
      return;
    }
    if (s.kind === "text") return;
    if (s.label && old?.label !== s.label) {
      const from = prev.shapes.find((p) => p.kind === s.kind && p.label === s.label) ?? null;
      const last = hops[hops.length - 1];
      const way = from ? [] : hops.filter((id) => id !== s.id).flatMap((id) => next.shapes.filter((n) => n.id === id && n.kind === s.kind));
      // Only the number that this move is about hops, and it ends where the hops end or right below.
      const mine = !from && (last === s.id || s.kind === "node");
      out.push({ kind: "move", i, from: from && { x: from.x, y: from.y }, via: mine ? way.map(({ x, y }) => ({ x, y })) : [], whole: !!from && (s.kind === "node" || from.y === s.y) });
      return;
    }
    if (s.tone === "off" && old && old.tone !== "off") out.push({ kind: "cross", i, far: decided ? Math.abs(decided.x - s.x) / 2 : 0 });
    else if (s.kind === "node" && old && lit(s) && !lit(old)) out.push({ kind: "pop", i, what: "body" });
    else if (s.kind === "node" && old && s.sub && old.sub !== s.sub) out.push({ kind: "pop", i, what: "sub" });
  });
  return out;
}
