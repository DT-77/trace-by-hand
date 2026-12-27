import { describe, expect, it } from "vitest";
import { targets } from "../src/core";
import { TOPICS, parseOwn, topicById } from "../src/topics/index";

describe("your own numbers", () => {
  it("turns bad input away with a reason", () => {
    const t = topicById("insertion-sort")!;
    for (const bad of ["", "1,2", "a,b,c,d", "1,2,3,-4", "5,5,6,7", "1,2,3,100", "1 2 3 4 5 6 7 8 9 10 11", "<b>,1,2,3"]) expect(parseOwn(t, bad)).toHaveProperty("error");
    expect(parseOwn(t, " 7,3  9;1 ")).toEqual({ numbers: [7, 3, 9, 1] });
    expect(parseOwn(topicById("dijkstra")!, "1,2,3,4")).toHaveProperty("error");
  });
  it("always makes a problem out of good input", () => {
    for (const t of TOPICS.filter((x) => x.own)) {
      const { min, max } = t.own!;
      for (let n = min; n <= max; n++) for (const list of [Array.from({ length: n }, (_, i) => i + 1), Array.from({ length: n }, (_, i) => n - i), Array.from({ length: n }, (_, i) => (i * 11) % 99)]) {
        const run = t.make(() => 0.5, [...list]);
        expect(run, `${t.id} ${list}`).not.toBeNull();
        for (const f of run!.frames) {
          expect(targets(f).has(f.answer)).toBe(true);
          for (const s of f.slips) expect(targets(f).has(s.pick)).toBe(true);
        }
      }
      expect(parseOwn(t, t.own!.example)).toHaveProperty("numbers");
    }
  });
});
