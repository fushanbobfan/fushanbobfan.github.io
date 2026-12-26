# kirigami

Why one snip makes six holes. Fold a round sheet into a wedge, cut it with the
mouse and open it out into a paper snowflake. A cut turns up once, once per arm or
once per layer, depending only on the folds it touches.

**Live demo:** https://fushanbobfan.github.io/kirigami/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **The folded packet**: drag a line across the paper to cut it. Whatever the line
  frees falls off, and the largest bit stays. A line that stops inside the paper
  leaves a slit that a later cut can meet.
- **Opened out**: the same sheet unfolded, with every cut repeated. Watch the packet
  open, or hold it part of the way. Rest the pointer on the packet to mark every
  place that point lands.
- **Snips to try**: hearts, fir trees, petals and notches to place on either fold,
  the rim or the tip, from the keyboard if you like.
- Five finished designs, one of which falls apart, for sheets of 4, 5, 6 or 8 arms.
- **Make it out of paper**: a pattern to print at full size, with its folds and the
  parts to cut away, the finished sheet as an SVG, and a link that holds your cuts.

## The rule

A sheet folded for `n` arms has `2n` layers, each a mirror image of its neighbours,
and layers are joined only along the folds. So a scrap comes off

- `2n` times if it touches neither fold,
- `n` times if it touches one, each opening into its own mirror image,
- once if it touches both, as a disc or a ring round the centre.

The paper that is left follows the same rule, which is why a sheet falls into `n`
pieces when one fold is cut away from tip to rim.

## How the cutting works

The paper is a set of outlines with the paper on their left. A cut adds its line to
the outlines, breaks every segment where it meets another, and walks round the
regions this makes. A stretch of the cut with the same region on both sides frees
nothing and is kept as a slit. Opening the sheet drops the edges that lie on folds
and joins the rest across them, so the result is made of true outlines, not a
picture of `2n` wedges.

The tests make 480 random cuts and check that no paper is lost and that the number
of outlines found by opening each piece is the number the rule gives.

## How it unfolds

The page opens the packet like a fan. Crease `k` is a ray at angle `k s` round the
centre, alternately above and below the table, and `s` grows from 0 to the wedge
angle `a`. The creases rise by `f`, where `cos² f = (1 + cos a) / (1 + cos s)`, which
keeps every pair of neighbours exactly `a` apart, so each layer moves as a stiff
sheet. The view swings from the side to straight above meanwhile.

## Files

- `src/cut.js`: cutting a piece of paper along a line
- `src/sheet.js`: the folded wedge, its folds and the opened sheet
- `src/fan.js`: the packet part of the way open
- `src/paper.js`: the packet in hand, snip by snip
- `src/snips.js`: ready-made snips and designs
- `src/draw.js`: the two pictures
- `src/pattern.js`: the pattern to print, the folding steps and the SVG
- `src/link.js`: a sheet in the page's address
- `src/readout.js`: the sentences
- `src/main.js`: the page

## License

MIT
