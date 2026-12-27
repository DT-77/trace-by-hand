import { describe, expect, it } from "vitest";
import { changes } from "../src/changes";
import type { Board, Run } from "../src/core";
import { TOPICS, problem } from "../src/topics/index";

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 13 + 2);
const steps = (run: Run) => run.frames.map((f, k) => ({ f, from: f.board, to: run.frames[k + 1]?.board ?? run.end }));
const numbers = (b: Board, kind: string) => b.shapes.filter((s) => s.kind === kind && s.label).map((s) => `${s.label}@${s.x},${s.y}`);

describe.each(TOPICS.map((t) => [t.id, t] as const))("the film of %s", (id, topic) => {
  const all = SEEDS.flatMap((s) => steps(problem(topic, s)));

  it("ends exactly at the next board", () => {
    const bad: string[] = [];
    for (const { f, from, to } of all) {
      const moved = new Set(changes(from, to, f.hops, f.answer).flatMap((c) => (c.kind === "move" ? [c.i] : [])));
      to.shapes.forEach((s, i) => {
        if (s.kind === "edge" || s.kind === "text" || !s.label) return;
        const stood = numbers(from, s.kind).includes(`${s.label}@${s.x},${s.y}`);
        if (stood === moved.has(i)) bad.push(`${f.ask} ${s.label} ${stood ? "moved for nothing" : "jumped"}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it("starts every number where it really stood", () => {
    const bad: string[] = [];
    for (const { f, from, to } of all)
      for (const c of changes(from, to, f.hops, f.answer))
        if (c.kind === "move" && c.from && !numbers(from, to.shapes[c.i].kind).includes(`${to.shapes[c.i].label}@${c.from.x},${c.from.y}`)) bad.push(f.ask);
    expect(bad).toEqual([]);
  });

  it("only lets new numbers appear where the task brings one in", () => {
    const fresh = all.filter(({ f, from, to }) => changes(from, to, f.hops, f.answer).some((c) => c.kind === "move" && !c.from)).length;
    if (id === "hash-table") expect(fresh).toBe(all.length);
    else if (id === "heap" || id === "search-tree") expect(fresh).toBeGreaterThan(0);
    else expect(fresh).toBe(0);
  });

  it("only hops over places that are on the board", () => {
    for (const { f, to } of all) for (const h of f.hops ?? []) expect(to.shapes.some((s) => s.id === h), `${f.ask} ${h}`).toBe(true);
  });
});

describe("the film of one move", () => {
  const cell = (label: string, x: number, tone?: "off") => ({ kind: "cell" as const, id: `c${x}`, x, y: 1, label, tone });

  it("crosses out from the number that decided it", () => {
    const from: Board = { w: 8, h: 5, shapes: [cell("1", 1), cell("2", 3), cell("3", 5)] };
    const to: Board = { w: 8, h: 5, shapes: [cell("1", 1, "off"), cell("2", 3, "off"), cell("3", 5)] };
    expect(changes(from, to, [], "c3")).toEqual([
      { kind: "cross", i: 0, far: 1 },
      { kind: "cross", i: 1, far: 0 },
    ]);
  });

  it("draws a line from the side that was reached first", () => {
    const board = (tone: "plain" | "done"): Board => ({
      w: 9, h: 9,
      shapes: [
        { kind: "edge", x: 1, y: 1, x2: 5, y2: 5, label: "", tone },
        { kind: "node", x: 1, y: 1, label: "A", tone },
        { kind: "node", x: 5, y: 5, label: "B", tone: "done" },
      ],
    });
    expect(changes(board("plain"), board("done"))).toEqual([
      { kind: "draw", i: 0, back: true },
      { kind: "pop", i: 1, what: "body" },
    ]);
  });
});
