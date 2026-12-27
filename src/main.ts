import type { Run, Topic } from "./core";
import { load, nextMixup } from "./progress";
import "./style.css";
import { MAX_SEED, TOPICS, parseOwn, pickSeed, problem, topicById } from "./topics/index";
import { h, s } from "./ui/dom";
import { exercise } from "./ui/exercise";
import { thumb } from "./ui/thumb";

const app = document.getElementById("app")!;
const progress = load();

/** Addresses: "#dijkstra/4821" is a problem, "#insertion-sort/own/7-3-9-1" has the learner's own numbers. */
function read(hash: string): { topic: Topic; run: Run; own: boolean } | null {
  const [id, a, b] = hash.replace(/^#/, "").split("/");
  const topic = topicById(id);
  if (!topic) return null;
  if (a === "own" && b) {
    const numbers = parseOwn(topic, b.replaceAll("-", ","));
    if ("numbers" in numbers) {
      const run = topic.make(() => 0.5, numbers.numbers);
      if (run) return { topic, run, own: true };
    }
  }
  const seed = /^\d{1,5}$/.test(a ?? "") ? Math.min(Number(a), MAX_SEED) : null;
  if (seed === null) {
    // An address without a problem gets one, without adding a step to the browser's history.
    history.replaceState(null, "", `#${topic.id}/${pickSeed(topic, null)}`);
    return read(location.hash);
  }
  return { topic, run: problem(topic, seed), own: false };
}
const go = (topic: Topic, idea: string | null) => {
  location.hash = `${topic.id}/${pickSeed(topic, idea)}`;
};

function status(t: Topic): HTMLElement | null {
  const r = progress[t.id];
  const open = Object.keys(r.mixups).length;
  if (open) return h("span", { class: "status red" }, `${open} to fix`);
  if (r.clean) return h("span", { class: "status" }, "✓ no mistakes");
  if (r.done) return h("span", { class: "status" }, "tried");
  return null;
}

function home(): HTMLElement {
  const groups = [...new Set(TOPICS.map((t) => t.group))];
  const toFix = TOPICS.flatMap((t) => Object.keys(progress[t.id].mixups).map((idea) => ({ t, idea })));
  const warm = topicById("binary-search")!;
  const seed = pickSeed(warm, null);
  const card = (t: Topic) => {
    const picture = thumb(t);
    return h(
      "li",
      {},
      h(
        "button",
        { class: "topic", onclick: () => go(t, nextMixup(progress[t.id])), onpointerenter: picture.start, onpointerleave: picture.stop, onfocus: picture.start, onblur: picture.stop },
        picture.el,
        h("span", { class: "topic-name" }, t.name),
        h("span", { class: "topic-does" }, t.does),
        status(t),
      ),
    );
  };
  return h(
    "main",
    { class: "home" },
    h(
      "div",
      { class: "top" },
      h(
        "div",
        {},
        h("h1", {}, "Trace", h("br"), "by Hand", s("svg", { class: "pen", viewBox: "0 0 320 22", "aria-hidden": "true" }, s("path", { d: "M4 13C70 5 150 4 214 8c40 2 74 5 101 3c-48 1-118 3-168 8", pathLength: 1 }))),
        h("p", { class: "lede" }, "You make every move of the algorithm yourself. If a move is wrong, you find out which idea you mixed up."),
        toFix.length > 0 &&
          h(
            "div",
            { class: "tofix" },
            h("h2", {}, toFix.length === 1 ? "One mix-up to fix" : `${toFix.length} mix-ups to fix`),
            h("ul", {}, ...toFix.slice(0, 3).map(({ t, idea }) => h("li", {}, h("button", { class: "link-btn", onclick: () => go(t, idea) }, t.name), " ", t.ideas[idea].name))),
          ),
      ),
      h("div", { class: "warm" }, h("p", { class: "hint" }, "Warm up here. Click a number:"), exercise(warm, problem(warm, seed), { progress, small: true, link: address(`${warm.id}/${seed}`), next: (idea) => go(warm, idea) })),
    ),
    ...groups.map((g) => h("section", { class: "group" }, h("h2", {}, g), h("ul", { class: "topics" }, ...TOPICS.filter((t) => t.group === g).map(card)))),
  );
}
const address = (hash: string) => `${location.href.split("#")[0]}#${hash}`;

function ownForm(t: Topic): HTMLElement | null {
  const own = t.own;
  if (!own) return null;
  const input = h("input", { id: "own", class: "link", value: own.example, maxlength: "60", autocomplete: "off", inputmode: "text" });
  const error = h("p", { class: "red", role: "alert" });
  return h(
    "details",
    { class: "own" },
    h("summary", {}, "Use your own numbers"),
    h(
      "form",
      {
        onsubmit: (e: Event) => {
          e.preventDefault();
          const r = parseOwn(t, input.value);
          if ("error" in r) error.textContent = r.error;
          else {
            const to = `#${t.id}/own/${r.numbers.join("-")}`;
            if (location.hash === to) render();
            else location.hash = to;
          }
        },
      },
      h("label", { for: "own" }, own.label),
      h("div", { class: "row" }, input, h("button", { class: "btn" }, "Start")),
      error,
    ),
  );
}

function render() {
  const at = location.hash.length > 1 ? read(location.hash) : null;
  document.title = at ? `${at.topic.name} · Trace by Hand` : "Trace by Hand";
  if (!at) {
    app.replaceChildren(home(), footer());
    return;
  }
  const { topic, run } = at;
  app.replaceChildren(
    h(
      "main",
      { class: "problem" },
      h("nav", {}, h("a", { href: "#" }, "Trace by Hand"), h("span", {}, "/"), h("h1", {}, topic.name)),
      h("p", { class: "lede" }, topic.does),
      exercise(topic, run, { progress, link: location.href, next: (idea) => go(topic, idea) }),
      ownForm(topic),
    ),
    footer(),
  );
  window.scrollTo(0, 0);
}
const footer = () => h("footer", {}, "No account and no tracking. Your progress stays in this browser.");

window.addEventListener("hashchange", render);
render();
