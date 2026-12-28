# corbel

How far a stack of bricks can lean past the edge of a table without glue. Push the bricks
one by one, see where the weight acts at every seam, and watch the stack come down when
one of them gives way.

**Live demo:** https://fushanbobfan.github.io/corbel/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **A stack of up to 20 bricks** at the edge of a table. Drag a brick to push it with
  everything on top of it, or use the sliders.
- **A dot at every seam**, where the weight of everything above it acts.
- **One slider that leans them all**, up to the furthest lean and a little beyond.
- **The collapse**, and a button that puts back the last stack that stood.
- **The price of reach**: how many bricks each further brick length takes.

## The furthest lean

The top `k` bricks stand if their centre of mass lies over the brick below. Pushed to the
limit from the top down, the first brick sticks out by 1/2 of its length, the next by 1/4,
then 1/6, and brick `k` by `1 / 2k`. With `n` bricks the reach is half a harmonic number:

```
reach = (1 + 1/2 + 1/3 + ... + 1/n) / 2
```

That sum has no limit, but it grows like a logarithm. Each further brick length takes
about `e² = 7.4` times as many bricks.

No stack with one brick to a row does better. If brick `j` from the top is the furthest,
the bricks on it can pull it out by at most `(1 - 1/j) / 2`, less than the
`1/4 + 1/6 + ... + 1/2j` those bricks give when leaned (the same for `j` = 2).

## The collapse

`src/fall.js` is a small rigid-body simulation: boxes with contact points found by cutting
one side against another, and pushes solved by repeated impulses with friction, 480 steps
to a second. It only runs once the balance of the stack has failed.

## Files

- `src/stack.js`: balance and reach
- `src/fall.js`: the collapse
- `src/draw.js`: the picture
- `src/readout.js`: the sentences
- `src/main.js`: the page

## License

MIT
