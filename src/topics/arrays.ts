import { type Board, type Frame, type Tone, type Topic, cellId, cells, distinct, int, slips, text } from "../core";

const board = (values: (number | null)[], tone: (i: number) => Tone, extra: Board["shapes"] = [], h = 5): Board => ({
  w: values.length * 2 + 2,
  h,
  shapes: [...cells(values, 1, tone), ...extra],
});

export const binarySearch: Topic = {
  id: "binary-search",
  name: "Binary search",
  group: "Lists",
  does: "Find a number by cutting the list in half.",
  rules: [
    "Look at the middle of the part that is left. With two in the middle, take the left one.",
    "Too small? Drop it and everything before it. Too big? Drop it and everything after it.",
    "Nothing left? Then the number isn't in the list.",
  ],
  ideas: {
    half: { name: "You kept the wrong half.", fix: "Compare again: if the number you looked at is too small, the one you want is further right." },
    keep: { name: "You counted the last number again.", fix: "You already know it isn't the one, so it drops out together with its half." },
    up: { name: "You took the right one of two middles.", fix: "Rounding up works too, but you have to do it the same way every time. Here the rule is: take the left one." },
    walk: { name: "You went to the number next door.", fix: "That way you check them one by one. The trick is to jump to the middle of what is left." },
    early: { name: "You stopped too early.", fix: "There are still numbers you haven't ruled out." },
  },
  own: { label: "Your list (it gets sorted)", example: "3, 8, 12, 20, 31, 44, 57", min: 4, max: 11, top: 99, distinct: true },
  make(rng, own) {
    const a = (own ?? distinct(rng, 11, 2, 98)).slice().sort((x, y) => x - y);
    const missing = rng() < 0.25;
    let t = a[int(rng, 0, a.length - 1)];
    if (missing) do t = int(rng, 1, 99); while (a.includes(t));
    const none = "none";
    const frames: Frame[] = [];
    let [lo, hi, last] = [0, a.length - 1, -1];
    let [oldLo, oldHi] = [lo, hi];
    const tone = (i: number): Tone => (i < lo || i > hi ? "off" : "plain");
    const choices = [{ id: none, label: `${t} isn't in the list` }];
    const mid = (l: number, h: number) => (l > h ? null : Math.floor((l + h) / 2));
    const id = (i: number | null) => (i === null || i < 0 || i >= a.length ? null : cellId(i));
    for (;;) {
      const b = board(a, tone);
      if (lo > hi) {
        frames.push({ board: b, ask: `${a[last]} is too ${t > a[last] ? "small" : "big"} for ${t}. What now?`, answer: none, choices, slips: slips(none, { walk: id(last) }), why: `Nothing is left, so ${t} isn't in the list.`, rule: 2, row: ["–", "–", "nothing"] });
        break;
      }
      const m = mid(lo, hi)!;
      const right = last >= 0 && t > a[last];
      frames.push({
        board: b,
        ask: last < 0 ? `You look for ${t}. Which number do you check first?` : `${a[last]} is too ${right ? "small" : "big"} for ${t}. Which number do you check next?`,
        answer: cellId(m),
        choices,
        slips: slips(cellId(m), {
          half: last < 0 ? null : id(right ? mid(oldLo, last - 1) : mid(last + 1, oldHi)),
          up: id(Math.ceil((lo + hi) / 2)),
          keep: last < 0 ? null : id(right ? mid(last, hi) : mid(lo, last)),
          walk: last < 0 ? id(0) : id(right ? last + 1 : last - 1),
          early: none,
        }),
        why: a[m] === t ? `Found it at place ${m}.` : `The middle of places ${lo} to ${hi} is place ${m}. ${a[m]} is too ${a[m] < t ? "small" : "big"}.`,
        rule: last < 0 ? 0 : 1,
        row: [String(m), String(a[m]), a[m] === t ? "found" : a[m] < t ? (m + 1 > hi ? "nothing" : `${m + 1} to ${hi}`) : m - 1 < lo ? "nothing" : `${lo} to ${m - 1}`],
      });
      last = m;
      [oldLo, oldHi] = [lo, hi];
      if (a[m] === t) break;
      if (a[m] < t) lo = m + 1;
      else hi = m - 1;
    }
    if (!own && frames.length < 3) return null;
    const found = a[last] === t && lo <= hi;
    return {
      cols: ["place", "number", "left to search"],
      first: ["", "", `0 to ${a.length - 1}`],
      frames,
      end: board(a, (i) => (found && i === last ? "done" : "off")),
      endText: `${frames.length} ${frames.length === 1 ? "look" : "looks"} for ${a.length} numbers. A list of a million needs about 20.`,
      result: { a, t, at: found ? last : -1 },
    };
  },
};

export const insertionSort: Topic = {
  id: "insertion-sort",
  name: "Insertion sort",
  group: "Lists",
  does: "Take the next number and slide it into place on the left.",
  rules: ["Take the next number.", "Bigger numbers on its left move one place right. It lands where they stop.", "Numbers further right don't exist for you yet."],
  ideas: {
    whole: { name: "You put it where it belongs in the finished list.", fix: "Insertion sort hasn't seen the numbers on the right yet. It only finds the place among those on the left." },
    neighbour: { name: "You moved it only one place.", fix: "It keeps going for as long as the number on its left is bigger." },
    front: { name: "You sent it to the very front.", fix: "It stops at the first smaller number it meets on the way." },
    stay: { name: "You left it where it was.", fix: "The number on its left is bigger, so it has to move." },
  },
  own: { label: "Your numbers", example: "7, 3, 9, 1, 5", min: 4, max: 10, top: 99, distinct: true },
  make(rng, own) {
    const a = own ? [...own] : distinct(rng, 8, 1, 60);
    const cols = a.map((_, i) => String(i));
    const first = a.map(String);
    const frames: Frame[] = [];
    for (let i = 1; i < a.length; i++) {
      const key = a[i];
      let p = i;
      while (p > 0 && a[p - 1] > key) p--;
      const whole = a.filter((v) => v < key).length;
      const before = board([...a], (k) => (k === i ? "now" : k < i ? "done" : "plain"));
      a.splice(i, 1);
      a.splice(p, 0, key);
      frames.push({
        board: before,
        ask: `Take ${key}. At which place does it land?`,
        answer: cellId(p),
        slips: slips(cellId(p), { stay: cellId(i), whole: cellId(whole), neighbour: cellId(i - 1), front: cellId(0) }),
        why: p === i ? `${a[i - 1]} is smaller, so ${key} stays.` : p === 0 ? `Everything on the left is bigger, so ${key} goes to the front.` : `${a[p - 1]} is smaller, so ${key} stops right after it.`,
        rule: p === i ? 0 : 1,
        row: a.map(String),
      });
    }
    return { cols, first, frames, end: board([...a], () => "done"), endText: "Sorted. After every line, the left part was already in order.", result: a };
  },
};

export const partition: Topic = {
  id: "partition",
  name: "Quicksort: one split",
  group: "Lists",
  does: "Get the small numbers in front of the pivot.",
  rules: [
    "The last number is the pivot. Go through the others from left to right.",
    "Smaller than the pivot? It swaps into the first place of the big part.",
    "Bigger? Leave it. The big part grows by one.",
    "At the end, the pivot swaps into the first place of the big part.",
  ],
  ideas: {
    leave: { name: "You left a small number behind.", fix: "It stands among the big ones now, so it has to swap to the front part." },
    big: { name: "You moved a big number to the front.", fix: "Only numbers smaller than the pivot go there." },
    neighbour: { name: "You swapped it with its neighbour.", fix: "It swaps with the first big number, so that the big ones stay together." },
    start: { name: "You put it at the very front.", fix: "Small numbers are already standing there. The first place after them is the one you want." },
    middle: { name: "You put the pivot in the middle of the list.", fix: "Its place depends on how many smaller numbers there are, not on the length of the list." },
  },
  own: { label: "Your numbers (the last one is the pivot)", example: "9, 2, 7, 4, 8, 1, 5", min: 4, max: 10, top: 99, distinct: true },
  make(rng, own) {
    const a = own ? [...own] : distinct(rng, 8, 1, 60);
    const n = a.length;
    const p = a[n - 1];
    const cols = a.map((_, i) => String(i));
    const first = a.map(String);
    const frames: Frame[] = [];
    const leave = [{ id: "leave", label: "Leave it" }];
    const extra = (small: number) => [text(1, 5.2, small ? `Small part: places 0 to ${small - 1}` : "Small part: still empty")];
    let i = 0;
    for (let j = 0; j < n - 1; j++) {
      const v = a[j];
      const small = v < p;
      if (small && i === j) {
        i++; // already at the front, there is nothing to decide
        continue;
      }
      const before = board([...a], (k) => (k === n - 1 ? "pivot" : k === j ? "now" : k < i ? "done" : "plain"), extra(i), 6);
      const answer = small ? cellId(i) : "leave";
      const s = slips(answer, small ? { leave: "leave", neighbour: cellId(j - 1), start: cellId(0) } : { big: i === j ? null : cellId(i), start: i === 0 && j === 0 ? null : cellId(0) });
      if (small) {
        [a[i], a[j]] = [a[j], a[i]];
        i++;
      }
      frames.push({
        board: before,
        ask: `Next is ${v}, and the pivot is ${p}. Which place does ${v} swap into, or do you leave it?`,
        answer,
        same: small ? [] : [cellId(j)],
        choices: leave,
        slips: s,
        why: small ? `${v} is smaller than ${p}. It swaps into place ${i - 1}, the first one of the big part.` : `${v} is bigger than ${p}, so it stays in the big part.`,
        rule: small ? 1 : 2,
        row: a.map(String),
      });
    }
    const before = board([...a], (k) => (k === n - 1 ? "now" : k < i ? "done" : "plain"), extra(i), 6);
    const answer = cellId(i);
    [a[i], a[n - 1]] = [a[n - 1], a[i]];
    frames.push({
      board: before,
      ask: `Last step: which place does the pivot ${p} swap into?`,
      answer,
      slips: slips(answer, { middle: cellId(Math.floor(n / 2)), start: cellId(0), neighbour: cellId(n - 2) }),
      why: `Place ${i} is the first one of the big part. Now ${p} stands where it stays for good.`,
      rule: 3,
      row: a.map(String),
    });
    if (!own && (frames.length < 5 || i < 2 || i > n - 3)) return null;
    return { cols, first, frames, end: board([...a], (k) => (k === i ? "pivot" : k < i ? "done" : "plain")), endText: `Everything before ${p} is smaller, everything after it is bigger. Quicksort now does the same with both parts.`, result: { a, at: i } };
  },
};

export const merge: Topic = {
  id: "merge",
  name: "Merge",
  group: "Lists",
  does: "Make one sorted list out of two.",
  rules: ["Compare the front numbers of both lists.", "Take the smaller one and write it down.", "One list empty? Copy the rest of the other."],
  ideas: {
    turns: { name: "You took turns between the lists.", fix: "One list can go several times in a row. Only the smaller front number counts." },
    bigger: { name: "You took the bigger front number.", fix: "Then the smaller one would come too late, and the result isn't sorted." },
    inside: { name: "You took a number from inside a list.", fix: "Both lists are sorted, so the smallest one left is always at one of the two fronts." },
  },
  make(rng) {
    const all = distinct(rng, 10, 1, 99);
    const lists = [all.slice(0, 5), all.slice(5)].map((l) => l.sort((x, y) => x - y));
    const at = [0, 0];
    const out: (number | null)[] = Array(10).fill(null);
    const frames: Frame[] = [];
    let last = -1;
    const draw = (end = false): Board => ({
      w: 22,
      h: 10,
      shapes: [
        ...lists.flatMap((l, s) => cells(l, 1, (i) => (i < at[s] ? "off" : i === at[s] && !end ? "now" : "plain"), { x: 1 + s * 10 + (s ? 0.6 : -0.2), places: false, id: (i) => (i < at[s] ? undefined : `${s}-${i}`) })),
        text(1, 5, "The new list"),
        ...cells([...out], 6, () => "plain", { id: null }).map((c) => (c.label ? { ...c, tone: "done" as const } : c)),
      ],
    });
    let k = 0;
    while (at[0] < 5 && at[1] < 5) {
      const s = lists[0][at[0]] < lists[1][at[1]] ? 0 : 1;
      const [win, lose] = [lists[s][at[s]], lists[1 - s][at[1 - s]]];
      const answer = `${s}-${at[s]}`;
      const wrong = `${1 - s}-${at[1 - s]}`;
      const b = draw();
      const inside = b.shapes.flatMap((x) => (x.id && x.id !== answer && x.id !== wrong ? [x.id] : []));
      out[k++] = win;
      frames.push({
        board: b,
        ask: "Which number goes into the new list next?",
        answer,
        slips: [...slips(answer, last === s ? { turns: wrong } : { bigger: wrong }), ...inside.map((pick) => ({ pick, idea: "inside" }))],
        why: `${win} is smaller than ${lose}.`,
        rule: 1,
        row: out.map((v) => (v === null ? "" : String(v))),
      });
      at[s]++;
      last = s;
    }
    const s = at[0] < 5 ? 0 : 1;
    const rest = lists[s].slice(at[s]);
    for (const v of rest) out[k++] = v;
    at[s] = 5;
    frames[frames.length - 1].why += ` One list is empty now, so the rest (${rest.join(", ")}) is copied over.`;
    frames[frames.length - 1].row = out.map(String);
    if (rest.length > 3) return null;
    return { cols: out.map((_, i) => String(i)), frames, end: draw(true), endText: "One pass, and every number was moved once. Merge sort does this again and again with longer lists.", result: { lists, out } };
  },
};

export const hashTable: Topic = {
  id: "hash-table",
  name: "Hash table",
  group: "Tables",
  does: "Put numbers into a table, and cope when a place is taken.",
  rules: ["The home place is the remainder after dividing by the size of the table.", "Taken? Try the next place on the right, until one is free.", "After the last place comes place 0."],
  ideas: {
    home: { name: "You put it on top of another number.", fix: "That place is taken. The number that was there would be lost." },
    front: { name: "You took the first free place in the table.", fix: "Start looking at the home place. Otherwise nobody finds the number again." },
    back: { name: "You looked to the left.", fix: "Searching goes to the right, so the number has to go that way too." },
    skip: { name: "You skipped a free place.", fix: "The first free place counts. A search stops there and would miss your number." },
  },
  own: { label: "Your numbers, put in from left to right", example: "15, 26, 4, 37, 12, 48", min: 4, max: 9, top: 999, distinct: true },
  make(rng, own) {
    const N = 11;
    const keys = own ?? distinct(rng, 8, 10, 99);
    const slot: (number | null)[] = Array(N).fill(null);
    const frames: Frame[] = [];
    let bumps = 0;
    for (const k of keys) {
      const home = k % N;
      let at = home;
      while (slot[at] !== null) at = (at + 1) % N;
      let next = (at + 1) % N;
      while (slot[next] !== null && next !== at) next = (next + 1) % N;
      let back = home;
      while (slot[back] !== null) back = (back - 1 + N) % N;
      const crowded = at !== home;
      if (crowded) bumps++;
      const before = { ...board([...slot], () => "plain", [text(1, 5.2, `The table has ${N} places.`)], 6) };
      slot[at] = k;
      frames.push({
        board: before,
        ask: `Put ${k} into the table. Where does it land?`,
        answer: cellId(at),
        slips: slips(cellId(at), { home: crowded ? cellId(home) : null, back: crowded ? cellId(back) : null, front: cellId(slot.findIndex((v, i) => v === null || i === at)), skip: crowded ? cellId(next) : null }),
        why: `${k} = ${Math.floor(k / N)} × ${N} + ${home}, so its home is place ${home}.${crowded ? ` That's taken, and the next free one is place ${at}.` : ""}`,
        rule: !crowded ? 0 : at < home ? 2 : 1,
        hops: Array.from({ length: ((at - home + N) % N) + 1 }, (_, i) => cellId((home + i) % N)),
        row: [String(k), String(home), String(at)],
      });
    }
    if (!own && (bumps < 3 || bumps > 5)) return null;
    return { cols: ["number", "home", "lands at"], frames, end: board([...slot], () => "plain"), endText: `${bumps} of ${keys.length} numbers couldn't have their home place. The fuller the table, the more often that happens.`, result: { keys, slot } };
  },
};
