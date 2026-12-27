import { type Board, type Frame, type Shape, type Tone, type Topic, cells, distinct, slips, text } from "../core";

// ── heap ─────────────────────────────────────────────────────────────────────
const nid = (i: number) => `n${i}`;
const STAY = { id: "stay", label: "It stays here" };

/** The same heap twice: as a tree and as the list it really is. */
function heapBoard(a: (number | null)[], tone: (i: number) => Tone): Board {
  const depth = (i: number) => Math.floor(Math.log2(i + 1));
  const at = (i: number) => {
    const d = depth(i);
    return { x: ((i - (2 ** d - 1) + 0.5) * 22) / 2 ** d, y: 1.5 + d * 3 };
  };
  const shapes: Shape[] = [];
  a.forEach((_, i) => {
    if (i) shapes.push({ kind: "edge", ...at(Math.floor((i - 1) / 2)), x2: at(i).x, y2: at(i).y, label: "" });
  });
  a.forEach((v, i) => shapes.push({ kind: "node", id: nid(i), ...at(i), label: v === null ? "" : String(v), tone: v === null ? "empty" : tone(i) }));
  return { w: 22, h: 17, shapes: [...shapes, ...cells(a, 13, tone, { id: nid, x: 1 })] };
}

export const heap: Topic = {
  id: "heap",
  name: "Heap",
  group: "Trees",
  does: "Take the biggest number out, then put a new one in.",
  rules: [
    "A parent is never smaller than its children.",
    "Take out: the last number moves to the top. Then it swaps down with its bigger child, for as long as that child is bigger.",
    "Put in: the new number starts at the first free place. Then it swaps up for as long as its parent is smaller.",
  ],
  ideas: {
    pull: { name: "You pulled the bigger child up into the gap.", fix: "Then the gap wanders down and can end in the middle of the last row. The last number fills it, so the list has no hole." },
    small: { name: "You swapped with the smaller child.", fix: "Then the smaller child would be the parent of the bigger one." },
    early: { name: "You stopped too early.", fix: "Compare again: a parent would still be smaller than its child." },
    late: { name: "You kept swapping.", fix: "The order is already right here, so it can stay." },
    top: { name: "You put the new number at the top.", fix: "It starts at the bottom, at the first free place, and works its way up." },
  },
  make(rng) {
    const pool = distinct(rng, 11, 5, 99);
    const extra = pool.pop()!;
    // Build a heap out of the first ten.
    const a: number[] = [];
    for (const v of pool) {
      a.push(v);
      for (let i = a.length - 1; i > 0 && a[(i - 1) >> 1] < a[i]; i = (i - 1) >> 1) [a[i], a[(i - 1) >> 1]] = [a[(i - 1) >> 1], a[i]];
    }
    const start = [...a];
    const cols = a.map((_, i) => String(i));
    const show = (l: (number | null)[]) => cols.map((_, i) => (l[i] === undefined || l[i] === null ? "" : String(l[i])));
    const frames: Frame[] = [];

    // Take out the top.
    const top = a[0];
    const lastV = a[a.length - 1];
    const holed: (number | null)[] = [null, ...a.slice(1)];
    const bigKid = a[1] > a[2] ? 1 : 2;
    const answer = nid(a.length - 1);
    a[0] = a.pop()!;
    frames.push({
      board: heapBoard(holed, () => "plain"),
      ask: `${top} was taken out. Which number moves to the top first?`,
      answer,
      slips: slips(answer, { pull: nid(bigKid), small: nid(3 - bigKid) }),
      why: `${lastV} is the last number, so taking it leaves no hole.`,
      rule: 1,
      row: show(a),
    });
    for (let i = 0; ; ) {
      const [l, r] = [2 * i + 1, 2 * i + 2];
      if (l >= a.length) break;
      const big = r < a.length && a[r] > a[l] ? r : l;
      const small = r < a.length ? (big === l ? r : l) : null;
      const swap = a[big] > a[i];
      const before = heapBoard([...a], (k) => (k === i ? "now" : "plain"));
      const [v, kid] = [a[i], a[big]];
      if (swap) [a[i], a[big]] = [a[big], a[i]];
      const ans = swap ? nid(big) : STAY.id;
      frames.push({
        board: before,
        ask: `Does ${v} swap with a child? With which one?`,
        answer: ans,
        choices: [STAY],
        slips: slips(ans, swap ? { small: small === null ? null : nid(small), early: STAY.id } : { late: nid(big), small: small === null ? null : nid(small) }),
        why: swap ? `${kid} is the bigger child, and it's bigger than ${v}.` : `${v} is bigger than its ${small === null ? "child" : "children"}, so it stays.`,
        rule: 1,
        row: show(a),
      });
      if (!swap) break;
      i = big;
    }

    // Put a new number in.
    let i = a.length;
    const free = [...a, null];
    frames.push({
      board: heapBoard(free, () => "plain"),
      ask: `Now ${extra} comes in. Where does it start?`,
      answer: nid(i),
      slips: slips(nid(i), { top: nid(0) }),
      why: `Place ${i} is the first free one.`,
      rule: 2,
      row: show([...a, extra]),
    });
    a.push(extra);
    while (i > 0) {
      const up = (i - 1) >> 1;
      const swap = a[up] < a[i];
      const at = i;
      const before = heapBoard([...a], (k) => (k === at ? "now" : "plain"));
      const parent = a[up];
      if (swap) [a[i], a[up]] = [a[up], a[i]];
      const ans = swap ? nid(up) : STAY.id;
      frames.push({
        board: before,
        ask: `Does ${extra} swap with its parent?`,
        answer: ans,
        choices: [STAY],
        slips: slips(ans, swap ? { early: STAY.id, top: nid(0) } : { late: nid(up), top: nid(0) }),
        why: swap ? `${parent} is smaller than ${extra}, so they swap.` : `${parent} is bigger than ${extra}, so it stays.`,
        rule: 2,
        row: show(a),
      });
      if (!swap) break;
      i = up;
    }
    if (frames.length < 6) return null;
    return { cols, first: start.map(String), frames, end: heapBoard([...a], () => "done"), endText: "A heap again. Each time, the number only had to walk one path, never through the whole tree.", result: { start, a, top, extra } };
  },
};

// ── search tree ──────────────────────────────────────────────────────────────
interface T {
  v: number;
  l: T | null;
  r: T | null;
}
const inorder = (t: T | null): number[] => (t ? [...inorder(t.l), t.v, ...inorder(t.r)] : []);
const height = (t: T | null): number => (t ? 1 + Math.max(height(t.l), height(t.r)) : 0);
function put(t: T | null, v: number): T {
  if (!t) return { v, l: null, r: null };
  if (v < t.v) t.l = put(t.l, v);
  else t.r = put(t.r, v);
  return t;
}
function* levels(root: T): Generator<{ t: T; l: string; r: string }> {
  const q = [root];
  while (q.length) {
    const t = q.shift()!;
    yield { t, l: `g${t.v}l`, r: `g${t.v}r` };
    if (t.l) q.push(t.l);
    if (t.r) q.push(t.r);
  }
}

function treeBoard(root: T, tone: (v: number) => Tone, free: boolean, note = ""): Board {
  const order = inorder(root);
  const step = 22 / (order.length + 1);
  const pos = new Map<T, { x: number; y: number }>();
  const shapes: Shape[] = [];
  const gaps: Shape[] = [];
  const place = (t: T, d: number, up: { x: number; y: number } | null) => {
    const p = { x: (order.indexOf(t.v) + 1) * step, y: 1.5 + d * 2.75 };
    pos.set(t, p);
    if (up) shapes.push({ kind: "edge", ...up, x2: p.x, y2: p.y, label: "" });
    for (const [side, kid] of [["l", t.l], ["r", t.r]] as const) {
      if (kid) place(kid, d + 1, p);
      else if (free) {
        const g = { x: p.x + (side === "l" ? -step / 2 : step / 2), y: p.y + 2.4 };
        shapes.push({ kind: "edge", ...p, x2: g.x, y2: g.y, label: "", tone: "empty" });
        gaps.push({ kind: "node", id: `g${t.v}${side}`, ...g, label: "", sub: `${side === "l" ? "left" : "right"} of ${t.v}`, tone: "empty" });
      }
    }
  };
  place(root, 0, null);
  const nodes = [...pos].map(([t, p]): Shape => ({ kind: "node", id: `v${t.v}`, ...p, label: String(t.v), tone: tone(t.v) }));
  return { w: 22, h: 17, shapes: [...shapes, ...gaps, ...nodes, ...(note ? [text(0.5, 16.4, note)] : [])] };
}

export const searchTree: Topic = {
  id: "search-tree",
  name: "Search tree",
  group: "Trees",
  does: "Put numbers in, then take out one that has two children.",
  rules: [
    "Start at the top. Smaller goes left, bigger goes right, until a place is free.",
    "Take out a number with two children: the next bigger one takes its place. That's the smallest on its right side.",
  ],
  ideas: {
    heap: { name: "You filled the next free place, row by row.", fix: "That's how a heap grows. In a search tree, the comparisons on the way down decide the place." },
    side: { name: "You hung it on the wrong side.", fix: "Smaller numbers go left, bigger ones right." },
    turn: { name: "You took a wrong turn on the way down.", fix: "Compare with every number on the path, starting at the top." },
    child: { name: "You moved the right child up.", fix: "It may have smaller numbers on its left. Those would end up on the wrong side." },
    before: { name: "You took the next smaller number.", fix: "That works too, and some books do it. This tree always takes the next bigger one." },
    leaf: { name: "You took the last number of the tree.", fix: "That's what a heap does. Here the order from left to right has to stay intact." },
  },
  make(rng) {
    const pool = distinct(rng, 10, 5, 99);
    const news = pool.splice(7);
    let root: T | null = null;
    for (const v of pool) root = put(root, v);
    let tree = root!;
    if (height(tree) > 4) return null;
    const first = ["", "", inorder(tree).join(" ")];
    const frames: Frame[] = [];
    for (const v of news) {
      const path: T[] = [];
      for (let t: T | null = tree; t; t = v < t.v ? t.l : t.r) path.push(t);
      const parent = path[path.length - 1];
      const answer = `g${parent.v}${v < parent.v ? "l" : "r"}`;
      let gap: string | null = null;
      for (const n of levels(tree)) {
        if (!n.t.l) gap = n.l;
        else if (!n.t.r) gap = n.r;
        if (gap) break;
      }
      const other = v < parent.v ? parent.r : parent.l;
      const b = treeBoard(tree, () => "plain", true);
      const known = slips(answer, { side: other ? null : `g${parent.v}${v < parent.v ? "r" : "l"}`, heap: gap });
      const rest = b.shapes.flatMap((s) => (s.id?.startsWith("g") && s.id !== answer && !known.some((k) => k.pick === s.id) ? [{ pick: s.id, idea: "turn" }] : []));
      put(tree, v);
      frames.push({
        board: b,
        ask: `Put ${v} into the tree. Click the free place where it belongs.`,
        answer,
        slips: [...known, ...rest],
        why: `${v} is ${path.map((t) => `${v < t.v ? "smaller" : "bigger"} than ${t.v}`).join(", ")}.`,
        rule: 0,
        hops: path.map((t) => `v${t.v}`),
        row: [`put in ${v}`, path.map((t) => t.v).join(" → "), inorder(tree).join(" ")],
      });
    }
    if (height(tree) > 5) return null;
    for (let round = 0; round < 2; round++) {
      const two = [...levels(tree)].map((n) => n.t).filter((t) => t.l && t.r);
      // The interesting ones: the next bigger number isn't simply the right child.
      const good = two.filter((t) => t.r!.l);
      const pick = (good.length ? good : two)[0];
      if (!pick || (round === 0 && !good.length)) {
        if (round === 0) return null;
        break;
      }
      const out = pick.v;
      const order = inorder(tree);
      const next = order[order.indexOf(out) + 1];
      const prev = order[order.indexOf(out) - 1];
      const leaf = [...levels(tree)].at(-1)!.t.v;
      const b = treeBoard(tree, (v) => (v === out ? "now" : "plain"), false);
      const answer = `v${next}`;
      const s = slips(answer, { child: `v${pick.r!.v}`, before: `v${prev}`, leaf: leaf === out ? null : `v${leaf}` });
      const drop = (t: T | null, v: number): T | null => {
        if (!t) return null;
        if (v < t.v) t.l = drop(t.l, v);
        else if (v > t.v) t.r = drop(t.r, v);
        else return t.r; // the next bigger number never has a left child
        return t;
      };
      pick.r = drop(pick.r, next);
      pick.v = next;
      frames.push({
        board: b,
        ask: `Take out ${out}. Which number takes its place?`,
        answer,
        slips: s,
        why: `${next} is the smallest number on the right side of ${out}.`,
        rule: 1,
        row: [`take out ${out}`, `${next} moves up`, inorder(tree).join(" ")],
      });
    }
    return { cols: ["step", "way", "read from left to right"], first, frames, end: treeBoard(tree, () => "done", false), endText: "Read from left to right, the numbers were in order after every single step. That's the whole idea of this tree.", result: { left: inorder(tree), pool, news } };
  },
};
