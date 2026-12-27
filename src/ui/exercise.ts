import type { Frame, Run, Topic } from "../core";
import { type Progress, finish, nextMixup, save } from "../progress";
import { drawBoard } from "./board";
import { h } from "./dom";

export interface ExerciseOptions {
  progress: Progress;
  /** Where to go for another problem, with a trap for this idea if there is one. */
  next: (idea: string | null) => void;
  /** The address of exactly this problem. */
  link: string;
  /** The warm-up on the first page is shorter. */
  small?: boolean;
}

const HOW = "Click it on the paper. A wrong move costs nothing.";

/** One problem: the board, the question, the red pen and the trace table. */
export function exercise(topic: Topic, run: Run, o: ExerciseOptions): HTMLElement {
  let at = 0; // the move we're on
  let looking: number | null = null; // an earlier move, chosen in the table
  let wrong = new Set<string>();
  let shown = false;
  let firstTry = 0;
  const made = new Map<string, number>(); // wrong ideas in this problem
  const lines: { cells: string[]; move: number }[] = [];

  const ask = h("h2", { class: "ask", tabindex: "-1" });
  const paper = h("div", { class: "paper" });
  const choices = h("div", { class: "choices" });
  const say = h("div", { class: "say", role: "status" });
  const showBtn = h("button", { class: "btn quiet", onclick: show }, "Show me this move");
  const table = h("table", { class: `trace${run.cols.length > 3 ? "" : " words"}` });
  const rules = h("ol", { class: "rules" });
  const end = h("div", { class: "end" });
  const count = h("span", { class: "count" });

  const tell = (tone: "good" | "bad" | "plain", head: string, body: string) => {
    say.className = `say ${tone}`;
    say.replaceChildren(h("b", {}, head), " ", body);
  };

  function pick(id: string) {
    const f = run.frames[at];
    if (looking !== null || !f) return;
    if (id === f.answer || f.same?.includes(id)) {
      if (!wrong.size && !shown) firstTry++;
      tell("good", "Right.", f.why);
      const line = { cells: f.row, move: at };
      if (f.sameRow && lines.length) lines[lines.length - 1] = line;
      else lines.push(line);
      at++;
      wrong = new Set();
      shown = false;
      if (at === run.frames.length) done();
      render();
      if (at === run.frames.length) end.querySelector("button")?.focus({ preventScroll: true });
      else focusOn(id);
      return;
    }
    wrong.add(id);
    const slip = f.slips.find((s) => s.pick === id);
    if (slip) {
      made.set(slip.idea, (made.get(slip.idea) ?? 0) + 1);
      const idea = topic.ideas[slip.idea];
      tell("bad", idea.name, idea.fix);
    } else tell("bad", "Not this one.", topic.rules[f.rule]);
    render();
    focusOn(id);
  }

  /** Drawing again replaces the button that had the focus, so give it back. */
  function focusOn(id: string) {
    const el = [...paper.querySelectorAll<SVGElement>("[tabindex='0']"), ...choices.querySelectorAll<HTMLElement>("button")].find((e) => e.dataset.id === id);
    (el ?? ask).focus({ preventScroll: true });
  }

  function show() {
    const f = run.frames[at];
    shown = true;
    tell("plain", "It's the one with the blue ring.", f.why);
    render();
    focusOn(f.answer);
  }

  function done() {
    const n = run.frames.length;
    const record = o.progress[topic.id];
    const trapped = new Set(run.frames.flatMap((f) => f.slips.map((s) => s.idea)));
    const fixed = finish(record, { made: new Set(made.keys()), trapped, clean: firstTry === n });
    save(o.progress);
    const idea = nextMixup(record);
    const item = (id: string, note: string) => h("li", {}, h("b", {}, topic.ideas[id].name), " ", note);
    const copy = h("button", {
      class: "btn quiet",
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(o.link);
          copy.textContent = "Link copied";
        } catch {
          copy.replaceWith(h("input", { class: "link", readonly: true, value: o.link, "aria-label": "link to this problem", onfocus: (e: Event) => (e.target as HTMLInputElement).select() }));
        }
      },
    }, "Copy the link to this one");
    const parts = h(
      "div",
      { class: "end-parts" },
      h("h2", {}, firstTry === n ? `All ${n} right at the first try.` : `${firstTry} of ${n} right at the first try.`),
      h("p", {}, run.endText),
      made.size > 0 && h("div", {}, h("h3", {}, made.size === 1 ? "Your mix-up" : "Your mix-ups"), h("ul", { class: "mixups" }, ...[...made].map(([id, k]) => item(id, k > 1 ? `(${k} times)` : "")))),
      fixed.length > 0 && h("div", {}, h("h3", {}, "Fixed"), h("ul", { class: "mixups good" }, ...fixed.map((id) => item(id, "The trap was there twice, and you didn't step in.")))),
      h(
        "div",
        { class: "row" },
        h("button", { class: "btn", onclick: () => o.next(idea) }, idea ? "Next one, with a trap for your mix-up" : "Next one"),
        h("button", { class: "btn quiet", onclick: restart }, "Same one again"),
        copy,
      ),
    );
    end.replaceChildren(parts);
  }

  function restart() {
    [at, firstTry, looking, shown] = [0, 0, null, false];
    wrong = new Set();
    made.clear();
    lines.length = 0;
    tell("plain", "Your move.", HOW);
    render();
    ask.focus({ preventScroll: true });
  }

  function render() {
    const over = at === run.frames.length;
    const f: Frame | undefined = run.frames[at];
    const board = looking !== null ? (run.frames[looking + 1]?.board ?? run.end) : (f?.board ?? run.end);
    const live = looking === null && !over;
    paper.replaceChildren(drawBoard(board, live ? { wrong, show: shown ? f.answer : null } : {}, live ? pick : null));
    ask.textContent = looking !== null ? `This is how it looked after move ${looking + 1}.` : over ? "Done." : f.ask;
    count.textContent = over ? `${run.frames.length} moves` : `Move ${at + 1} of ${run.frames.length}`;
    choices.replaceChildren(
      ...(live
        ? (f.choices ?? []).map((c) =>
            h("button", { class: `btn choice${wrong.has(c.id) ? " wrong" : ""}${shown && c.id === f.answer ? " shown" : ""}`, "data-id": c.id, onclick: () => pick(c.id) }, c.label),
          )
        : []),
      looking !== null ? h("button", { class: "btn", onclick: () => ((looking = null), render()) }, over ? "Back to the end" : "Back to your move") : "",
    );
    showBtn.hidden = !live || shown;
    say.hidden = looking !== null;
    rules.replaceChildren(...topic.rules.map((r, i) => h("li", { class: live && i === f.rule && (wrong.size > 0 || shown) ? "on" : "" }, r)));
    end.hidden = !over || looking !== null;

    const wide = run.cols.length > 3;
    let before = run.first;
    table.replaceChildren(
      h("caption", {}, "Your trace"),
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "move"), ...run.cols.map((c) => h("th", { scope: "col" }, c)))),
      h(
        "tbody",
        {},
        run.first ? h("tr", {}, h("td", {}, "start"), ...run.first.map((c) => h("td", {}, c))) : null,
        ...lines.map((l) => {
          const row = h(
            "tr",
            { class: looking === l.move ? "on" : "" },
            h("td", {}, h("button", { class: "step", "aria-label": `look at move ${l.move + 1} again`, onclick: () => ((looking = looking === l.move ? null : l.move), render()) }, String(l.move + 1))),
            ...l.cells.map((c, i) => h("td", { class: wide && before && c !== before[i] ? "new" : "" }, c)),
          );
          before = l.cells;
          return row;
        }),
        !over && h("tr", { class: "blank" }, h("td", {}, String(at + 1)), ...run.cols.map(() => h("td", {}, ""))),
      ),
    );
  }

  // Give the text above the board the room of its longest message, so the board never moves under the pointer.
  const talk = h("div", {}, ask, say);
  let width = 0;
  const reserve = () => {
    if (talk.clientWidth === width || !talk.clientWidth) return;
    width = talk.clientWidth;
    const [a, b] = [h("h2", { class: "ask" }), h("div", { class: "say" })];
    const probe = h("div", { class: "probe", style: `width:${width}px` }, a, b);
    talk.append(probe);
    let most = 0;
    run.frames.forEach((f, i) => {
      a.textContent = f.ask;
      const ideas = f.slips.map((s) => `${topic.ideas[s.idea].name} ${topic.ideas[s.idea].fix}`);
      for (const text of new Set([i ? `Right. ${run.frames[i - 1].why}` : HOW, `It's the one with the blue ring. ${f.why}`, `Not this one. ${topic.rules[f.rule]}`, ...ideas])) {
        b.textContent = text;
        most = Math.max(most, probe.offsetHeight);
      }
    });
    a.textContent = "Done.";
    b.textContent = `Right. ${run.frames[run.frames.length - 1].why}`;
    most = Math.max(most, probe.offsetHeight);
    probe.remove();
    talk.style.minHeight = `${most + 14}px`;
  };
  queueMicrotask(reserve); // by then the page has put this section on the screen
  new ResizeObserver(reserve).observe(talk);
  document.fonts?.ready.then(() => {
    width = 0; // the real font can be wider than the first one
    reserve();
  });

  tell("plain", "Your move.", HOW);
  render();
  return h(
    "section",
    { class: `exercise${o.small ? " small" : ""}`, "aria-label": topic.name },
    h("div", { class: "sheet" }, h("div", { class: "sheet-top" }, h("span", {}, o.small ? topic.name : ""), count), talk, paper, choices, end, h("div", { class: "row" }, showBtn)),
    h("div", { class: "beside" }, o.small ? null : h("div", {}, h("h3", {}, "The rules"), rules), h("div", { class: "table-box", tabindex: "0", role: "region", "aria-label": "your trace" }, table)),
  );
}
