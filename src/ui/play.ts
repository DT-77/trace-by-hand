import { type Change, changes } from "../changes";
import type { Board } from "../core";
import { U } from "./board";

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const EASE = "cubic-bezier(.45,0,.2,1)";

/**
 * Moves the numbers on a freshly drawn board from where they were. The board is finished and can be
 * clicked from the first moment, so nobody has to wait for the film.
 * Returns how long it takes, in milliseconds.
 */
export function play(root: SVGElement, prev: Board, next: Board, o: { hops?: string[]; hint?: string | null; speed?: number } = {}): number {
  if (still()) return 0;
  const speed = o.speed ?? 1;
  const all = changes(prev, next, o.hops, o.hint);
  const at = (i: number) => root.querySelector<SVGElement>(`[data-i="${i}"]`)!;
  const run = (el: Element | null, frames: Keyframe[], duration: number, delay = 0, easing = EASE) => {
    if (!el) return null;
    end = Math.max(end, duration + delay);
    return el.animate(frames, { duration: duration / speed, delay: delay / speed, easing, fill: "backwards" });
  };
  let end = 0;
  const drawn = all.some((c) => c.kind === "draw");
  const shift = (dx: number, dy: number) => `translate(${dx * U}px, ${dy * U}px)`;

  let late = 0; // when several numbers are copied, they go one after the other
  for (const c of all) {
    const s = next.shapes[c.i];
    const g = at(c.i);
    if (c.kind === "move") move(c);
    else if (c.kind === "cross") run(g.querySelector(".strike"), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 200, 60 + c.far * 45, "ease-out");
    else if (c.kind === "fade") run(g, [{ opacity: 0 }, { opacity: 1 }], 260, 180);
    else if (c.kind === "draw") {
      const line = g.querySelector<SVGElement>(".body")!;
      const under = line.cloneNode() as SVGElement; // the thin line stays while the pen goes over it
      under.setAttribute("class", "under");
      line.before(under);
      line.setAttribute("pathLength", "1");
      line.style.strokeDasharray = "1";
      run(line, [{ strokeDashoffset: c.back ? -1 : 1 }, { strokeDashoffset: 0 }], 380, 0, "ease-in-out");
    } else if (c.what === "sub") run(g.querySelector(".total"), [{ transform: "translate(0, -9px)", opacity: 0 }, { transform: "none", opacity: 1 }], 280, 60);
    else {
      const body = g.querySelector<SVGElement>(".body");
      if (body) body.style.transformOrigin = `${s.x * U}px ${s.y * U}px`;
      run(body, [{ transform: "scale(.72)" }, { transform: "scale(1.14)", offset: 0.6 }, { transform: "none" }], 320, drawn ? 300 : 0);
    }
  }
  return end / speed;

  function move(c: Extract<Change, { kind: "move" }>) {
    const s = next.shapes[c.i];
    const g = at(c.i);
    const parts = [g.querySelector(".value"), c.whole ? g.querySelector(".body") : null];
    if (!c.from) {
      // New on the paper: it drops in, and hops over every place it has to pass.
      const stops = [...c.via, { x: s.x, y: s.y }];
      const frames: Keyframe[] = [{ transform: shift(stops[0].x - s.x, stops[0].y - s.y - 1.6), opacity: 0 }];
      stops.forEach((p, k) => {
        const lift = s.kind === "cell" ? 0.95 : 0;
        if (k && lift) frames.push({ transform: shift((stops[k - 1].x + p.x) / 2 - s.x, p.y - s.y - lift - 0.35), opacity: 1 });
        frames.push({ transform: shift(p.x - s.x, p.y - s.y - (k < stops.length - 1 ? lift : 0)), opacity: 1 });
      });
      lift(g, [g.querySelector(".value")], frames, 260 + 260 * (stops.length - 1), 0, "ease-in-out");
      return;
    }
    const [dx, dy] = [c.from.x - s.x, c.from.y - s.y];
    const near = c.whole && s.kind === "cell" && Math.abs(dx) <= 2;
    if (near) {
      for (const p of parts) run(p, [{ transform: shift(dx, dy) }, { transform: "none" }], 300, 90);
      return;
    }
    // The one that goes far is lifted over the others: to the left above them, to the right below.
    const up = dy ? 0 : dx > 0 ? -1.1 : 1.1;
    lift(g, parts, [{ transform: shift(dx, dy) }, { transform: shift(dx / 2, dy / 2 + up) }, { transform: "none" }], 460, c.whole ? 0 : late);
    if (!c.whole) late += 110;
  }

  /** Animates copies on top of everything else, while the real ones wait unseen in their place. */
  function lift(g: SVGElement, parts: (Element | null)[], frames: Keyframe[], duration: number, delay: number, easing = EASE) {
    const top = document.createElementNS("http://www.w3.org/2000/svg", "g");
    top.setAttribute("class", `${g.getAttribute("class")} flying`.replace(/\bpick\b/, ""));
    top.setAttribute("aria-hidden", "true");
    for (const p of [...parts].reverse()) {
      if (!p) continue;
      const copy = p.cloneNode(true) as SVGElement;
      top.append(copy);
      run(p, [{ opacity: 0 }, { opacity: 0 }], duration, delay, "linear");
      const film = run(copy, frames, duration, delay, easing);
      if (film) film.onfinish = () => top.remove();
    }
    root.append(top);
  }
}
