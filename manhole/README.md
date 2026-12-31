# manhole

Covers that cannot fall into their own hole, and are not round. Stand one on its edge, look for
a way in, and then roll a plank on two of them.

**Live demo:** https://fushanbobfan.github.io/manhole/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **A cover** with 3, 5, 7 or 9 corners, sharp or rounded all the way to a circle, and a square
  to compare it with.
- **Its hole from above**, with the cover standing on its edge over it. Turn the cover, or the
  way it points; the page says whether it falls in.
- **A plank on two rollers** of the same shape, with the way their middles go.

## Equal widths

The edge is written as arcs, in order of the direction they face; a corner is an arc of radius 0.
The width in a direction is the same everywhere if arcs that face opposite ways share a centre and
their radii add up to the width. `src/shape.js` builds half a turn of arcs that way, and the
other half follows. Because the two radii always add up to the width, so do the lengths of opposite
arcs over a given angle, and the whole edge is π widths long (Barbier's theorem). The areas run
from `(π - √3) / 2 = 0.705` for three sharp corners, the least possible, to `π / 4 = 0.785` for
the circle.

A thin cover on its edge passes through the hole if some straight line across the hole is longer than
the cover is wide. The longest line in a direction is the smallest value of `width(a) / |cos(a - direction)|`
over all directions `a`. For equal widths that is the width again.

## Files

- `src/shape.js`: the shapes, their widths, edges and areas
- `src/cover.js`: the cover over its hole
- `src/roll.js`: rolling without slipping
- `src/draw.js`: the pictures
- `src/readout.js`: the sentences
- `src/main.js`: the page, `src/page.js`: canvas, dragging and playing

## License

MIT
