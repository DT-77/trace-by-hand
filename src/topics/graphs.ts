import { type Board, type Choice, type Frame, type Rng, type Shape, type Tone, type Topic, int, shuffled, slips } from "../core";

/** Eight fixed spots, and the lines that can be drawn between them without crossing. */
const SPOTS: [number, number][] = [[2, 7], [6, 2.5], [6, 11.5], [11, 7], [11, 1.5], [16, 3], [16, 11.5], [20, 7]];
const LINES: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 2], [1, 4], [4, 5], [3, 4], [3, 5], [3, 6], [2, 6], [5, 6], [5, 7], [6, 7]];

interface G {
  names: string[]; // name of each spot
  edges: { a: string; b: string; w: number }[];
}
const eid = (a: string, b: string) => (a < b ? `e${a}${b}` : `e${b}${a}`);
const nid = (n: string) => `n${n}`;

function graph(rng: Rng, spots: number, lines: number, maxW: number): G {
  const names = shuffled(rng, "ABCDEFGH".slice(0, spots).split(""));
  const pool = shuffled(rng, LINES.filter(([a, b]) => a < spots && b < spots));
  // First a set of lines that connects everything, then some more.
  const root = names.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : find(root[i]));
  const tree = pool.filter(([a, b]) => find(a) !== find(b) && ((root[find(a)] = find(b)), true));
  const more = pool.filter((l) => !tree.includes(l)).slice(0, lines - tree.length);
  const weights = shuffled(rng, Array.from({ length: maxW }, (_, i) => i + 1));
  return { names, edges: [...tree, ...more].map(([a, b], i) => ({ a: names[a], b: names[b], w: weights[i % weights.length] })) };
}
const neighbours = (g: G, n: string) =>
  g.edges
    .flatMap((e) => (e.a === n ? [{ to: e.b, w: e.w }] : e.b === n ? [{ to: e.a, w: e.w }] : []))
    .sort((x, y) => (x.to < y.to ? -1 : 1));

interface Look {
  node?(n: string): Tone;
  sub?(n: string): string;
  edge?(id: string): Tone;
  weights?: boolean;
  click: "nodes" | "edges" | "none";
}
function draw(g: G, look: Look): Board {
  const at = (n: string) => SPOTS[g.names.indexOf(n)];
  const shapes: Shape[] = g.edges.map((e) => {
    const [[x, y], [x2, y2]] = [at(e.a), at(e.b)];
    const id = eid(e.a, e.b);
    return { kind: "edge", id: look.click === "edges" ? id : undefined, x, y, x2, y2, label: look.weights ? String(e.w) : "", tone: look.edge?.(id) };
  });
  for (const n of [...g.names].sort()) {
    const [x, y] = at(n);
    shapes.push({ kind: "node", id: look.click === "nodes" ? nid(n) : undefined, x, y, label: n, sub: look.sub?.(n), tone: look.node?.(n) });
  }
  return { w: g.names.length > 7 ? 22 : 18, h: 14, shapes };
}

/** Breadth-first and depth-first search are the same walk with another "who's next". */
function walk(kind: "wide" | "deep"): Topic["make"] {
  return (rng) => {
    const g = graph(rng, 8, 10, 9);
    const start = g.names[int(rng, 0, 7)];
    const seen: string[] = [start];
    const from = new Map<string, string>();
    const queue: string[] = neighbours(g, start).map((e) => e.to);
    queue.forEach((n) => from.set(n, start));
    const frames: Frame[] = [];
    const open = (n: string) => neighbours(g, n).map((e) => e.to).filter((m) => !seen.includes(m));

    const nextDeep = (): { n: string; via: string; back: boolean } => {
      // Go back until somebody still has an unvisited neighbour. A deep walk goes back along its path.
      let at = seen[seen.length - 1];
      let back = false;
      while (!open(at).length) {
        at = kind === "deep" ? parent.get(at)! : seen[seen.indexOf(at) - 1];
        back = true;
      }
      return { n: open(at)[0], via: at, back };
    };
    const parent = new Map<string, string>(); // tree of the deep walk
    const path = (n: string): string => (parent.has(n) ? `${path(parent.get(n)!)} → ${n}` : n);
    const used = new Set<string>();
    const look = (click: "nodes" | "none"): Look => {
      const s = [...seen];
      const u = new Set(used);
      return { click, node: (n) => (click === "none" ? "done" : n === s[s.length - 1] ? "now" : s.includes(n) ? "done" : "plain"), sub: (n) => (s.includes(n) ? String(s.indexOf(n) + 1) : ""), edge: (id) => (u.has(id) ? "done" : "plain") };
    };

    while (seen.length < 8) {
      const last = seen[seen.length - 1];
      const deep = nextDeep();
      // What the wide walk would do from here: the unvisited neighbour of whoever was visited first.
      const wideFrom = seen.find((n) => open(n).length)!;
      const wide = kind === "wide" ? queue[0] : open(wideFrom)[0];
      const n = kind === "wide" ? wide : deep.n;
      const reachable = [...new Set(seen.flatMap(open))].sort();
      const others = g.names.filter((m) => !seen.includes(m) && !reachable.includes(m));
      const before = draw(g, look("nodes"));
      const via = kind === "wide" ? from.get(n)! : deep.via;
      const s = slips(nid(n), kind === "wide" ? { deep: nid(deep.n), abc: nid(reachable[0]) } : { wide: nid(wide), abc: nid(reachable[0]) });
      seen.push(n);
      used.add(eid(via, n));
      if (kind === "wide") {
        queue.shift();
        for (const m of open(n)) if (!from.has(m)) from.set(m, n), queue.push(m);
      } else parent.set(n, via);
      frames.push({
        board: before,
        ask: seen.length === 2 ? `You start at ${start}. Which one do you visit next?` : "Which one do you visit next?",
        answer: nid(n),
        slips: [...s, ...others.map((m) => ({ pick: nid(m), idea: "jump" }))],
        why:
          kind === "wide"
            ? `${n} was waiting the longest. You found it from ${via}.`
            : deep.back
              ? `${last} has no unvisited neighbour left, so you go back to ${via}, and from there to ${n}.`
              : `${n} is the first unvisited neighbour of ${via}.`,
        rule: kind === "deep" && deep.back ? 1 : kind === "wide" ? 1 : 0,
        row: [n, kind === "wide" ? queue.join(" ") || "–" : path(n)],
      });
    }
    // A good problem has at least two moves where the other walk would go somewhere else.
    if (frames.filter((f) => f.slips.some((s) => s.idea === (kind === "wide" ? "deep" : "wide"))).length < 2) return null;
    return {
      cols: ["visit", kind === "wide" ? "waiting line afterwards" : "path from the start"],
      first: [start, kind === "wide" ? neighbours(g, start).map((e) => e.to).join(" ") : start],
      frames,
      end: draw(g, look("none")),
      endText: kind === "wide" ? "First everything one step away, then two steps, then three. That's why it finds the way with the fewest steps." : "One path as deep as it goes, then back to the last turn-off. Good for mazes, and for finding circles.",
      result: { g, seen, from: [...from], parent: [...parent] },
    };
  };
}

const JUMP = { name: "You jumped to one you haven't found yet.", fix: "You can only go along a line from one you've already visited." };
const ABC = { name: "You went by the alphabet.", fix: "The alphabet only decides between neighbours of the same letter." };

export const bfs: Topic = {
  id: "breadth-first",
  name: "Breadth-first search",
  group: "Graphs",
  does: "Visit everything, the nearest ones first.",
  rules: ["Visit the start. Its neighbours join the waiting line, in alphabetical order.", "Visit the first one in the line. Its new neighbours join at the end."],
  ideas: {
    deep: { name: "You went on from the last one you visited.", fix: "That's depth-first search. Here the ones that waited longer come first." },
    abc: ABC,
    jump: JUMP,
  },
  make: walk("wide"),
};

export const dfs: Topic = {
  id: "depth-first",
  name: "Depth-first search",
  group: "Graphs",
  does: "Follow one path to its end, then go back.",
  rules: ["Go on to the first unvisited neighbour, in alphabetical order.", "No unvisited neighbour? Go back one step on your path and look again."],
  ideas: {
    wide: { name: "You finished the older neighbours first.", fix: "That's breadth-first search. Here you go on from where you are now." },
    abc: ABC,
    jump: JUMP,
  },
  make: walk("deep"),
};

export const dijkstra: Topic = {
  id: "dijkstra",
  name: "Dijkstra's shortest paths",
  group: "Graphs",
  does: "Find the shortest way from one place to all others.",
  rules: ["Of all places that aren't fixed, fix the one with the smallest total from the start.", "Look at its neighbours: is the way through it shorter? Then write down the new total."],
  ideas: {
    prim: { name: "You took the shortest line.", fix: "That's Prim's algorithm, which builds a cheapest network. Dijkstra compares totals from the start." },
    follow: { name: "You went on from the last place.", fix: "The next one can be anywhere. Only the smallest total counts." },
    first: { name: "You took the one you found first.", fix: "That's breadth-first search. It counts steps, not lengths." },
    edge: { name: "You wrote down only the last line.", fix: "The total is the whole way from the start: the total of the fixed place plus the line." },
    worse: { name: "You wrote down a longer way.", fix: "The old total is smaller, so it stays." },
    keep: { name: "You kept the longer way.", fix: "The new way is shorter, so the total changes." },
  },
  make(rng) {
    const g = graph(rng, 7, 10, 9);
    const names = [...g.names].sort();
    const start = g.names[int(rng, 0, 1)];
    const dist = new Map<string, number>(names.map((n) => [n, Infinity]));
    const via = new Map<string, string>();
    const found: string[] = [];
    const fixed: string[] = [start];
    dist.set(start, 0);
    const show = (n: string) => (dist.get(n) === Infinity ? "∞" : String(dist.get(n)));
    const row = (label: string) => [label, ...names.map(show)];
    const used = () => new Set([...via].filter(([n]) => fixed.includes(n)).map(([n, v]) => eid(n, v)));
    const picture = (now: string | null, at: string | null, click: Look["click"], lit?: string): Board => {
      const [f, u, d] = [[...fixed], used(), new Map(names.map((n) => [n, show(n)]))];
      return draw(g, { click, weights: true, node: (n) => (n === now || n === at ? "now" : f.includes(n) ? "done" : "plain"), sub: (n) => d.get(n)!, edge: (id) => (id === lit ? "now" : u.has(id) ? "done" : "plain") });
    };
    for (const { to, w } of neighbours(g, start)) {
      dist.set(to, w);
      via.set(to, start);
      found.push(to);
    }
    const first = row(start);
    const frames: Frame[] = [];
    while (fixed.length < names.length) {
      const open = names.filter((n) => !fixed.includes(n) && dist.get(n)! < Infinity);
      const best = Math.min(...open.map((n) => dist.get(n)!));
      const ties = open.filter((n) => dist.get(n) === best);
      if (ties.length > 1) return null;
      const u = ties[0];
      const cheapest = (list: { to: string; w: number }[]) => list.filter((e) => !fixed.includes(e.to)).sort((x, y) => x.w - y.w)[0]?.to;
      const prim = cheapest(fixed.flatMap((n) => neighbours(g, n)));
      const last = fixed[fixed.length - 1];
      const follow = last === start ? undefined : cheapest(neighbours(g, last));
      const oldest = found.find((n) => !fixed.includes(n));
      const before = picture(null, null, "nodes");
      fixed.push(u);
      const hadOthers = open.length > 1;
      let lineStarted = hadOthers;
      if (hadOthers) {
        frames.push({
          board: before,
          ask: "Which place do you fix next?",
          answer: nid(u),
          slips: slips(nid(u), { prim: prim && nid(prim), follow: follow && nid(follow), first: oldest && nid(oldest) }),
          why: `${u} has the smallest total: ${best}. No other way can beat that any more.`,
          rule: 0,
          row: row(u),
        });
      } else if (frames.length) frames[frames.length - 1].why += ` Only ${u} is left to fix, so that happens by itself.`;
      for (const { to, w } of neighbours(g, u)) {
        if (fixed.includes(to)) continue;
        const old = dist.get(to)!;
        const sum = best + w;
        if (sum === old) return null;
        const board = picture(u, to, "none", eid(u, to));
        const better = sum < old;
        if (better) {
          dist.set(to, sum);
          via.set(to, u);
          if (old === Infinity) found.push(to);
        }
        const id = (v: number) => (v === Infinity ? "tinf" : `t${v}`);
        const options = [...new Set([old, sum, w])].sort((x, y) => x - y);
        const choices: Choice[] = options.map((v) => ({ id: id(v), label: v === old ? `${v === Infinity ? "∞" : v} (as before)` : String(v) }));
        const answer = id(Math.min(old, sum));
        frames.push({
          board,
          ask: `${lineStarted ? `You fixed ${u}.` : `Only ${u} can be fixed now, so that is done.`} What is the total of its neighbour ${to} now?`,
          answer,
          choices,
          slips: slips(answer, { edge: id(w), worse: better ? null : id(sum), keep: better ? id(old) : null }),
          why: better ? `${best} + ${w} = ${sum}${old === Infinity ? "." : `, and that's less than ${old}.`}` : `${best} + ${w} = ${sum}, and that's more than ${old}.`,
          rule: 1,
          row: row(u),
          sameRow: lineStarted,
        });
        lineStarted = true;
      }
    }
    if (frames.length < 8 || frames.length > 16) return null;
    if (!frames.some((f) => f.slips.some((s) => s.idea === "prim" || s.idea === "follow"))) return null;
    return { cols: ["fixed", ...names], first, frames, end: picture(null, null, "none"), endText: `The blue lines are the shortest ways from ${start}. Every total was fixed once and never changed again.`, result: { g, start, dist: [...dist] } };
  },
};

export const kruskal: Topic = {
  id: "kruskal",
  name: "Kruskal's cheapest network",
  group: "Graphs",
  does: "Connect everything with the shortest lines.",
  rules: ["Take the shortest line that's left.", "Would it close a loop? Skip it and take the next one.", "Stop when everything is connected."],
  ideas: {
    loop: { name: "You closed a loop.", fix: "Both ends are connected already, so this line adds nothing." },
    prim: { name: "You stayed next to the network you have.", fix: "That's Prim's algorithm. It finds a cheapest network too, but Kruskal takes the shortest line anywhere." },
    long: { name: "You skipped a shorter line.", fix: "There's a shorter one that doesn't close a loop." },
  },
  make(rng) {
    const g = graph(rng, 8, 12, 15);
    const sorted = [...g.edges].sort((a, b) => a.w - b.w);
    const root = new Map(g.names.map((n) => [n, n]));
    const find = (n: string): string => (root.get(n) === n ? n : find(root.get(n)!));
    const taken: typeof sorted = [];
    const skipped = new Set<string>();
    const frames: Frame[] = [];
    let total = 0;
    const picture = (click: Look["click"]) => {
      const t = new Set(taken.map((e) => eid(e.a, e.b)));
      const s = new Set(skipped);
      return draw(g, { click, weights: true, node: (n) => (taken.some((e) => e.a === n || e.b === n) ? "done" : "plain"), edge: (id) => (t.has(id) ? "done" : s.has(id) ? "off" : "plain") });
    };
    while (taken.length < 7) {
      const left = sorted.filter((e) => !taken.includes(e) && !skipped.has(eid(e.a, e.b)));
      const loops = left.filter((e) => find(e.a) === find(e.b));
      const ok = left.filter((e) => find(e.a) !== find(e.b));
      const e = ok[0];
      const home = taken.length ? find(taken[0].a) : null;
      const prim = home && ok.find((x) => (find(x.a) === home) !== (find(x.b) === home));
      const answer = eid(e.a, e.b);
      const before = picture("edges");
      const named = [...(prim && prim !== e ? [{ pick: eid(prim.a, prim.b), idea: "prim" }] : []), ...loops.map((x) => ({ pick: eid(x.a, x.b), idea: "loop" }))];
      const rest = ok.slice(1).filter((x) => x !== prim).map((x) => ({ pick: eid(x.a, x.b), idea: "long" }));
      const passed = loops.filter((x) => x.w < e.w);
      for (const x of passed) skipped.add(eid(x.a, x.b));
      taken.push(e);
      root.set(find(e.a), find(e.b));
      total += e.w;
      frames.push({
        board: before,
        ask: "Which line do you take next?",
        answer,
        slips: [...named, ...rest],
        why: `${e.a}–${e.b} is the shortest one left (${e.w}).${passed.length ? ` ${passed.map((x) => `${x.a}–${x.b} (${x.w})`).join(" and ")} would close a loop.` : ""}`,
        rule: passed.length ? 1 : 0,
        row: [`${e.a}–${e.b}`, String(e.w), String(total)],
      });
    }
    // Good problems tempt you into a loop: a closing line that is shorter than the next right one.
    if (!skipped.size) return null;
    return { cols: ["line", "length", "total"], frames, end: picture("none"), endText: `Everything is connected with a total of ${total}. No other choice of lines is shorter.`, result: { g, total } };
  },
};
