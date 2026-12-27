import type { Board, Shape } from "../core";
import { s } from "./dom";

export const U = 20; // one square of the paper

export interface Marks {
  /** Red pen: moves that were wrong. */
  wrong?: Set<string>;
  /** Blue ring: the move that is being shown. */
  show?: string | null;
}

/** What a screen reader says for a shape that can be clicked. */
function spoken(x: Shape): string {
  if (x.kind === "cell") return x.label ? `${x.label}${x.sub ? `, place ${x.sub}` : ""}` : `free place ${x.sub ?? ""}`;
  if (x.kind === "edge") return `line ${x.id!.slice(1, 2)} to ${x.id!.slice(2)}, length ${x.label}`;
  return [x.label || "free place", x.sub].filter(Boolean).join(", ");
}

/** Draws a board on squared paper. Without onPick, it's only a picture. */
export function drawBoard(b: Board, marks: Marks, onPick: ((id: string) => void) | null, small = false): SVGElement {
  const pid = `squares-${Math.random().toString(36).slice(2, 8)}`;
  const root = s("svg", { viewBox: `0 0 ${b.w * U} ${b.h * U}`, class: "board", ...(small ? { "aria-hidden": "true" } : { role: "group", "aria-label": "the board" }) });
  root.append(
    s("defs", {}, s("pattern", { id: pid, width: U, height: U, patternUnits: "userSpaceOnUse" }, s("path", { d: `M${U} 0H0V${U}`, class: "square" }))),
    // The squares go on past the edge of the board, as far as the paper goes.
    s("rect", { x: -60 * U, y: -60 * U, width: (b.w + 120) * U, height: (b.h + 120) * U, fill: `url(#${pid})` }),
  );
  const rings: SVGElement[] = [];
  const seen = new Set<string>(); // a shape drawn twice needs only one stop for the keyboard
  // Lines first, so that the circles cover their ends.
  for (const x of [...b.shapes].sort((p, q) => Number(q.kind === "edge") - Number(p.kind === "edge"))) {
    const g = s("g", { class: `${x.kind} ${x.tone ?? "plain"}`, "data-i": b.shapes.indexOf(x) });
    const [px, py] = [x.x * U, x.y * U];
    let ring: SVGElement | null = null;
    if (x.kind === "cell") {
      g.append(s("rect", { x: px, y: py, width: 2 * U, height: 2 * U, class: "body" }));
      if (x.tone === "off") g.append(s("path", { d: `M${px + 5} ${py + 2 * U - 5}L${px + 2 * U - 5} ${py + 5}`, class: "strike", pathLength: 1 }));
      g.append(s("text", { x: px + U, y: py + U + 6, class: "value" }, x.label));
      if (x.sub !== undefined) g.append(s("text", { x: px + U, y: py + 2 * U + 14, class: "place" }, x.sub));
      ring = s("ellipse", { cx: px + U, cy: py + U, rx: 25, ry: 22, class: "ring", pathLength: 1 });
    } else if (x.kind === "node") {
      const free = x.tone === "empty";
      const r = free ? 12 : 18;
      if (free && x.id) g.append(s("circle", { cx: px, cy: py, r: 18, class: "hit" }));
      g.append(s("circle", { cx: px, cy: py, r, class: "body" }), s("text", { x: px, y: py + 6, class: "value" }, x.label));
      if (x.sub && !free) g.append(s("text", { x: px, y: py + 34, class: "total" }, x.sub));
      ring = s("ellipse", { cx: px, cy: py, rx: r + 7, ry: r + 5, class: "ring", pathLength: 1 });
    } else if (x.kind === "edge") {
      const [qx, qy] = [x.x2! * U, x.y2! * U];
      const [mx, my] = [(px + qx) / 2, (py + qy) / 2];
      if (x.id) g.append(s("line", { x1: px, y1: py, x2: qx, y2: qy, class: "hit" }));
      g.append(s("line", { x1: px, y1: py, x2: qx, y2: qy, class: "body" }));
      if (x.label) g.append(s("circle", { cx: mx, cy: my, r: 12, class: "tag" }), s("text", { x: mx, y: my + 5, class: "weight" }, x.label));
      ring = s("ellipse", { cx: mx, cy: my, rx: 19, ry: 16, class: "ring", pathLength: 1 });
    } else g.append(s("text", { x: px, y: py, class: "note" }, x.label));

    if (x.id && ring) {
      const id = x.id;
      if (marks.wrong?.has(id)) g.classList.add("wrong");
      if (marks.show === id) g.classList.add("shown");
      // The pen goes over everything, also over the box next door.
      if (marks.wrong?.has(id) || marks.show === id) rings.push(s("g", { class: marks.wrong?.has(id) ? "wrong" : "shown" }, ring));
      if (onPick) {
        g.classList.add("pick");
        g.dataset.id = id;
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", spoken(x));
        g.setAttribute("tabindex", seen.has(id) ? "-1" : "0");
        g.addEventListener("click", () => onPick(id));
        g.addEventListener("keydown", (e) => {
          const key = (e as KeyboardEvent).key;
          if (key === "Enter" || key === " ") {
            e.preventDefault();
            onPick(id);
          } else if (key === "ArrowRight" || key === "ArrowLeft") {
            const all = [...root.querySelectorAll<SVGElement>(".pick[tabindex='0']")];
            const to = all[all.indexOf(g) + (key === "ArrowRight" ? 1 : -1)];
            if (to) {
              e.preventDefault();
              to.focus();
            }
          }
        });
        seen.add(id);
      }
    }
    root.append(g);
  }
  root.append(...rings);
  return root;
}
