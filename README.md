# Trace by Hand

Most algorithm websites show you a film. Here **you make every move yourself**, and the film at the end shows what you did. If a move is wrong, you don't just see "wrong": you find out which idea you mixed up.

![Dijkstra's algorithm: the wrong place is circled in red, and the text explains that this is Prim's idea](docs/dijkstra.jpg)

## What's in it

| Group | Algorithms |
|---|---|
| Lists | Binary search, insertion sort, one split of quicksort, merge |
| Tables | Hash table with taken places |
| Trees | Heap, search tree |
| Graphs | Breadth-first, depth-first, Dijkstra, Kruskal |

## What makes it different

- **It names your mix-up.** Each algorithm knows the typical wrong ideas and what they would do next. If your move fits one, it tells you.
- **It sets a trap.** The next problem is one where the same wrong idea fails again. Avoid the trap in two problems, and the mix-up counts as fixed.
- **You can watch your own trace.** Every move happens on the paper: numbers slide, swap and hop. At the end you can play it all again, with your wrong moves circled in red.
- **It fills in a trace table.** Every move adds a line, like on paper in an exam. Click a line to see that moment again.
- **Every problem has a link.** Send it to a friend, and both of you get the same one.
- **It works on a phone** and with the keyboard. No account, no tracking.

![A film of your own trace: numbers slide into place, and a wrong move is circled in red](docs/film.gif)

For binary search, insertion sort, quicksort and the hash table, you can also type in your own numbers.

## Why it works this way

- A [review of 24 studies](https://www.academia.edu/15636659/A_Meta_Study_of_Algorithm_Visualization_Effectiveness) found that what students *do* with an algorithm picture matters more than what the picture shows.
- Researchers in Finland [watched 14 students](https://icer2024.acm.org/details/icer-2024-papers/6/Students-Struggle-with-Concepts-in-Dijkstra-s-Algorithm) work through Dijkstra's algorithm and found that they mix up its basic ideas. In a [thesis from the same university](https://aaltodoc.aalto.fi/items/d81f9b00-9674-4d2d-a1fe-ca6a9fd2f7c0), some students' steps looked like a different graph algorithm.

Nobody has tested yet whether this website helps people learn.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm ci
npm run dev
```

`npm test` plays 400 problems of each algorithm. It checks that every question has exactly one right move, and compares the results with a second method.

## Good to know

- **Would you rather watch first?** [VisuAlgo](https://visualgo.net/en) is very good at that, and covers far more algorithms. No code, text or picture here comes from it.
- The font is [National Park](https://github.com/benhoepner/National-Park), under the [Open Font License](public/national-park-OFL.txt).
- An AI model helped to build this project and to write the texts.

The code is under the [MIT License](LICENSE).
