import { describe, expect, it } from "vitest";
import { type Topic, targets } from "../src/core";
import { TOPICS, pickSeed, problem, traps } from "../src/topics/index";

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7 + 1);

// Each check collects what is wrong and compares the list once. That's much faster than thousands of expects.
describe.each(TOPICS.map((t) => [t.id, t] as const))("%s", (_id, topic: Topic) => {
  const runs = SEEDS.map((s) => problem(topic, s));

  it("asks questions that can be answered, with exactly one right move", () => {
    const bad: string[] = [];
    runs.forEach((run, r) => {
      const no = (ok: unknown, what: string) => ok || bad.push(`seed ${SEEDS[r]}: ${what}`);
      no(run.frames.length >= 3 && run.frames.length <= 16, `${run.frames.length} moves`);
      no(!run.first || run.first.length === run.cols.length, "first line of the table");
      run.frames.forEach((f, i) => {
        const can = targets(f);
        const right = [f.answer, ...(f.same ?? [])];
        no(right.every((a) => can.has(a)), `move ${i}: the answer ${f.answer} can't be clicked`);
        no(can.size > right.length, `move ${i}: nothing to choose`);
        no(topic.rules[f.rule], `move ${i}: rule ${f.rule}`);
        no(f.row.length === run.cols.length, `move ${i}: table line`);
        no(new Set(f.slips.map((s) => s.pick)).size === f.slips.length, `move ${i}: two ideas for one pick`);
        for (const s of f.slips) {
          no(can.has(s.pick), `move ${i}: ${s.idea} picks ${s.pick}, which isn't there`);
          no(!right.includes(s.pick), `move ${i}: ${s.idea} is right`);
          no(topic.ideas[s.idea], `move ${i}: unknown idea ${s.idea}`);
        }
      });
    });
    expect(bad).toEqual([]);
  });

  it("keeps everything on the paper", () => {
    const bad: string[] = [];
    runs.forEach((run, r) => {
      for (const b of [...run.frames.map((f) => f.board), run.end]) for (const s of b.shapes) {
        const m = s.kind === "node" ? 0.6 : 0;
        const [right, down] = s.kind === "cell" ? [2, 2.6] : [m, m];
        if (s.x < m || s.y < m || s.x + right > b.w || s.y + down > b.h) bad.push(`seed ${SEEDS[r]}: ${s.kind} ${s.label}`);
      }
    });
    expect(bad).toEqual([]);
  });

  it("can set a trap for every mix-up it knows", () => {
    for (const idea of Object.keys(topic.ideas)) {
      const share = runs.filter((r) => traps(r, idea) > 0).length / runs.length;
      expect(share, idea).toBeGreaterThan(0.03);
      expect(traps(problem(topic, pickSeed(topic, idea)), idea), idea).toBeGreaterThan(0);
    }
  });

  it("gives the same problem for the same seed", () => {
    for (const s of [1, 500, 99_999]) expect(JSON.stringify(problem(topic, s))).toBe(JSON.stringify(problem(topic, s)));
  });
});
