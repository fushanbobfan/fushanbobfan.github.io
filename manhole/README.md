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

- **A drill bit** of the same shape that turns inside a square, with what it has cut, the way its
  middle goes, and one corner of the square from close by.

- **Your own shape** with 5, 7 or 9 corners that you drag, taken over by the rest of the page.
- **A file to print**, with the cover 8 cm wide and its hole, and a link that holds the shape.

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

## Corners where you like

Join each corner to the two ends of the arc across from it. The lines form a closed star, and each is one
width long because it is the radius of an arc. So the corners are the joints of a chain of equal rods.
`src/own.js` moves one joint, lets its two neighbours follow and keeps the others in place. A move counts
only if the arcs still face round once in order, no arc shorter than 2°. Three rods leave nothing to move.

A link keeps all directions of the rods but two; the star must close, and that settles them.

## Square holes

A square is as wide as the bit both ways, so the bit touches all four sides at every angle. If its
corners are evenly spread, a turn from one to the next cuts all it ever will; otherwise that takes up
to a whole turn.

| Sharp corners | Cut |
|---|---|
| 3 | 98.8% |
| 5 | 87.9% |
| 7 | 82.3% |
| 9 | 81.2% |
| round | 78.5% |

`src/drill.js` measures this by keeping, for each of 500 columns of one corner, the lowest point the bit
has reached. For three corners the exact share is `2√3 + π/6 - 3 = 0.98770`.

## Files

- `src/shape.js`: the shapes, their widths, edges and areas
- `src/cover.js`: the cover over its hole
- `src/roll.js`: rolling without slipping
- `src/drill.js`: the bit in its square, and how much it cuts
- `src/own.js`: moving corners, `src/editor.js`: the picture to drag them in
- `src/link.js`: a shape in the page's address, `src/sheet.js`: the file to print
- `src/draw.js`: the pictures
- `src/readout.js`: the sentences
- `src/main.js`: the cover and the rollers, `src/bench.js`: the drill, `src/page.js`: canvas, dragging and playing

## License

MIT
