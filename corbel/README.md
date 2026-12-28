# corbel

How far a stack of bricks can lean past the edge of a table without glue. Push the bricks
one by one, see where the weight acts at every seam, and watch the stack come down when
one of them gives way. Then put several to a row and reach further with fewer.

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
- **A free pile** of up to 16 bricks, any number to a row. Drag a brick or move it with the
  buttons; dots show how hard bricks push on each other. Start from the best three, four or
  five, a diamond of 16, or a triangle that cannot stand.
- **A search** that shuffles the bricks of your pile for a longer reach, beside the best reach
  known for as many bricks.
- **A link** that holds a pile.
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

## Several bricks to a row

A brick beside another can hold down the far end of the one below, and then the centre of
mass no longer settles whether a pile stands. `src/balance.js` looks for pushes between the
bricks, none of them pulling, that carry every brick without turning it. Two bricks that
share a stretch need only a push at each end of it, so this is a least squares problem with
no negative answers, solved by the method of Lawson and Hanson. If it leaves a remainder,
the pile falls. Where many sets of pushes would do, it settles on the one with the smallest.
Friction is left out of the balance, and out of the collapse until bricks have tipped.

Three bricks reach 1 this way, four reach `(15 - 4√2) / 8 = 1.168` and five 1.305, against
0.917, 1.042 and 1.142 in single file. These are the best found in the exhaustive search of
M. Paterson and U. Zwick, [Overhang](https://arxiv.org/abs/0710.2357), who also show that
the triangle of three rows falls and that `n` bricks can reach a distance that grows like
the cube root of `n`.

## The search

No pile stands with its centre of mass past the edge. So `src/search.js` slides each pile out
until its centre of mass is there, or failing that until it no longer stands, and compares
the reach. It nudges a few bricks, moves one elsewhere or lines one up with another, and accepts
losses that shrink from about 0.12 to nothing over a round of at least 6,000 tries (simulated
annealing). It
stops after 12 rounds or at the best known reach.

## The collapse

`src/fall.js` is a small rigid-body simulation: boxes with contact points found by cutting
one side against another, and pushes solved by repeated impulses with friction, 480 steps
to a second. It only runs once the balance of the stack has failed.

## Files

- `src/stack.js`: balance and reach
- `src/balance.js`: the pushes in a free pile
- `src/pile.js`: where a brick lands, and the piles to start from
- `src/search.js`: the search, and the best known reaches
- `src/link.js`: a pile in the page's address
- `src/fall.js`: the collapse
- `src/draw.js`: the picture
- `src/readout.js`: the sentences
- `src/main.js`: the single file, `src/yard.js`: the free pile, `src/page.js`: what they share

## License

MIT
