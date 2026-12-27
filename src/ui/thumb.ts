import type { Topic } from "../core";
import { problem } from "../topics/index";
import { drawBoard } from "./board";
import { h } from "./dom";
import { play, still } from "./play";

const SEED = 7; // everybody sees the same small pictures

/** A small picture of a real problem. It goes on by itself while you point at its card. */
export function thumb(topic: Topic): { el: HTMLElement; start: () => void; stop: () => void } {
  const run = problem(topic, SEED);
  const boards = [...run.frames.map((f) => f.board), run.end];
  const el = h("div", { class: "thumb", "aria-hidden": "true" });
  let k = 1;
  let timer = 0;
  const draw = (from: number | null) => {
    const svg = drawBoard(boards[k], {}, null, true);
    el.replaceChildren(svg);
    if (from === null) return 0;
    const f = from === k - 1 ? run.frames[from] : null;
    return play(svg, boards[from], boards[k], { hops: f?.hops, hint: f?.answer });
  };
  const next = () => {
    if (!el.isConnected) return;
    const from = k;
    k = (k + 1) % boards.length;
    timer = window.setTimeout(next, draw(from) + (k === boards.length - 1 ? 1600 : 520));
  };
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
  };
  const start = () => {
    if (!timer && !still()) next();
  };
  draw(null);
  // A phone can't point at a card, so there the picture moves for a while when it comes into view.
  if (matchMedia("(hover: none)").matches) {
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return stop();
        start();
        setTimeout(stop, 4500);
      },
      { threshold: 1 },
    );
    seen.observe(el);
  }
  return { el, start, stop };
}
