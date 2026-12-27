import { describe, expect, it } from "vitest";
import { problem, topicById } from "../src/topics/index";

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7 + 1);
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);
// The results look different for each topic.
const results = (id: string): any[] => SEEDS.map((s) => problem(topicById(id)!, s).result);

describe("the finished answers are right, checked another way", () => {
  it("binary search", () => {
    for (const { a, t, at } of results("binary-search")) expect(at).toBe(a.indexOf(t));
  });
  it("insertion sort", () => {
    for (const a of results("insertion-sort")) expect(a).toEqual(sorted(a));
  });
  it("partition", () => {
    for (const { a, at } of results("partition")) {
      expect(a.slice(0, at).every((v: number) => v < a[at])).toBe(true);
      expect(a.slice(at + 1).every((v: number) => v > a[at])).toBe(true);
    }
  });
  it("merge", () => {
    for (const { lists, out } of results("merge")) expect(out).toEqual(sorted(lists.flat()));
  });
  it("hash table: a search from the home place finds every number", () => {
    for (const { keys, slot } of results("hash-table")) {
      for (const k of keys) {
        let i = k % slot.length;
        while (slot[i] !== k) {
          if (slot[i] === null) throw new Error(`${k} can't be found`);
          i = (i + 1) % slot.length;
        }
      }
      expect(slot.filter((v: number | null) => v !== null)).toHaveLength(keys.length);
    }
  });
  it("heap", () => {
    for (const { start, a, top, extra } of results("heap")) {
      expect(top).toBe(Math.max(...start));
      expect(sorted([...a, top])).toEqual(sorted([...start, extra]));
      expect(a.every((v: number, i: number) => i === 0 || a[(i - 1) >> 1] > v)).toBe(true);
    }
  });
  it("search tree", () => {
    for (const { left, pool, news } of results("search-tree")) {
      expect(left).toEqual(sorted(left));
      expect(left.length).toBeLessThan(pool.length + news.length);
      expect(left.every((v: number) => pool.includes(v) || news.includes(v))).toBe(true);
    }
  });

  type G = { names: string[]; edges: { a: string; b: string; w: number }[] };
  const floyd = (g: G, len: (w: number) => number) => {
    const d = new Map<string, number>();
    const at = (a: string, b: string) => d.get(a + b) ?? (a === b ? 0 : Infinity);
    for (const e of g.edges) d.set(e.a + e.b, len(e.w)), d.set(e.b + e.a, len(e.w));
    for (const k of g.names) for (const i of g.names) for (const j of g.names) d.set(i + j, Math.min(at(i, j), at(i, k) + at(k, j)));
    return at;
  };
  it("breadth-first: never goes back to a nearer place", () => {
    for (const { g, seen } of results("breadth-first")) {
      const steps = seen.map((n: string) => floyd(g, () => 1)(seen[0], n));
      expect(steps).toEqual(sorted(steps));
      expect(new Set(seen).size).toBe(8);
    }
  });
  it("depth-first: every line joins a place with one on its own path", () => {
    for (const { g, seen, parent } of results("depth-first")) {
      const up = new Map<string, string>(parent);
      const path = (n: string | undefined): string[] => (n ? [n, ...path(up.get(n))] : []);
      expect(new Set(seen).size).toBe(8);
      for (const e of g.edges) expect(path(e.a).includes(e.b) || path(e.b).includes(e.a)).toBe(true);
    }
  });
  it("Dijkstra", () => {
    for (const { g, start, dist } of results("dijkstra")) for (const [n, d] of dist) expect(d).toBe(floyd(g, (w) => w)(start, n));
  });
  it("Kruskal: same total as Prim", () => {
    for (const { g, total } of results("kruskal")) {
      const inside = new Set([g.names[0]]);
      let sum = 0;
      while (inside.size < g.names.length) {
        const e = g.edges.filter((x: { a: string; b: string }) => inside.has(x.a) !== inside.has(x.b)).sort((x: { w: number }, y: { w: number }) => x.w - y.w)[0];
        inside.add(e.a).add(e.b);
        sum += e.w;
      }
      expect(total).toBe(sum);
    }
  });
});
