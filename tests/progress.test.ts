import { expect, it } from "vitest";
import { clean, finish, nextMixup } from "../src/progress";

it("throws away what doesn't belong into the storage", () => {
  const p = clean({ dijkstra: { done: "9", clean: -1, mixups: { prim: 99, "<b>": 1, edge: 1.5 } }, nonsense: 1 });
  expect(p.dijkstra).toEqual({ done: 0, clean: 0, mixups: { prim: 2 } });
  expect(p).not.toHaveProperty("nonsense");
  for (const raw of [null, 3, "x", [], { dijkstra: null }]) expect(clean(raw).dijkstra).toEqual({ done: 0, clean: 0, mixups: {} });
});

it("counts a mix-up as fixed after two traps without a step into them", () => {
  const r = clean(null).dijkstra;
  const none = new Set<string>();
  expect(finish(r, { made: new Set(["prim"]), trapped: new Set(["prim"]), clean: false })).toEqual([]);
  expect(nextMixup(r)).toBe("prim");
  finish(r, { made: none, trapped: none, clean: true }); // no trap, so nothing is proven
  expect(r.mixups.prim).toBe(2);
  expect(finish(r, { made: none, trapped: new Set(["prim"]), clean: true })).toEqual([]);
  expect(finish(r, { made: none, trapped: new Set(["prim"]), clean: true })).toEqual(["prim"]);
  expect(r).toEqual({ done: 4, clean: 3, mixups: {} });
});
