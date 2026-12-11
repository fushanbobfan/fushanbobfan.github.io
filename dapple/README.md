# dapple

Why sunlight under a tree falls in round spots. The gaps between leaves are
triangles, slits and ragged holes, but each spot on the ground is not a
shadow of its gap: every point of the gap lets through light from the whole
disc of the Sun, so it casts a small picture of the Sun. The spot is the gap
with each of its points replaced by that picture. Near the ground the
picture is tiny and the spot keeps the gap's shape; high up the picture is
several times the gap and the spot becomes the Sun: round, an oval when the
Sun is low, a crescent during a partial eclipse.

**Live demo:** https://fushanbobfan.github.io/dapple/

No build step and no dependencies. The optics, the readouts and the drawing
are plain ES modules covered by a Node test suite; only `src/main.js` touches
the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the gap's shape (triangle, square, long slit, star, two
  small gaps, a ragged gap, or your own drawing), the size of the drawing
  square (1 to 10 cm), the gap's height above the ground (2 cm to 20 m), the
  Sun's height in the sky (10° to 90°) and a partial eclipse (up to 95% of
  the Sun's width covered). Seven set-ups to try, from a gap just above the
  ground to a star-shaped gap 16 m up.
- **The gap**, a 40 × 40 grid seen from above. Click or drag to open or
  close cells.
- **The spot** on the ground, seen from above with the side towards the Sun
  at the top, with the gap's outline dashed at its true size and a scale
  bar. The view zooms out as the spot grows. It can be shaded relative to its
  own brightest point or as bright as it really is next to open sunlight.
- **What it is**: a sentence on the size of the Sun's picture against the
  gap, which of the two wins, and how high the gap would have to be for the
  spot to turn round; the Sun as you face it, with the Moon over it during
  an eclipse; the size of the Sun's picture, the size of the spot, its
  brightest point and the height at which it turns round.
- **The same gap at six heights**, side by side: the heights at which the
  Sun's picture is 1/8, 1/2, 1, 2, 4 and 8 times the gap's larger side, each
  panel on its own scale with the gap dashed inside it. The panel nearest the
  chosen height is outlined, and a click moves the gap to that height, held
  between 2 cm and 20 m (a note names a last rung above 20 m). With true brightness the
  panels show how the spot dims as it grows.
- **Under a whole tree**: a metre-wide patch of canopy with about forty
  gaps, most of them 1 to 4 cm across, and the floor beneath it, lit by the
  same height, Sun and eclipse. The patch repeats in every direction, so the
  floor is lit as under a wide tree. A sentence compares the Sun's picture
  with the gaps and counts the patches lit to at least half the brightest
  point; "Grow other leaves" scatters a new set of gaps.

## The model

- The Sun is a uniform disc of angular radius α = 0.2665° (0.533° across).
  Rays from a single point of the gap at height h spread over the ground into
  an ellipse with semi-axes h α / sin e across the Sun's direction and
  h α / sin² e along it, for the Sun at elevation e: a disc 1/108 of the
  height across when the Sun is overhead.
- The light at a point of the ground, as a share of the light on open
  ground, is the share of the Sun's disc it sees through the gap. That is the
  convolution of the gap with the Sun's picture, divided by the picture's
  area. The gap is a patch of canopy parallel to the ground, so its shape
  lands unstretched; the sideways shift of the whole spot, h / tan e, is
  left out.
- The ground sees the sky mirrored left to right: the top of the Sun lands
  towards the Sun and its right-hand side, as you face it, lands on the left.
  The Moon is a disc the same size as the Sun, placed up and to the right of
  its centre so that it covers the chosen share of the Sun's width.
- The convolution runs row by row over the Sun's picture: each row of the
  picture is one or two stretches (two when the Moon cuts it), and the light
  from a stretch is a difference of running sums along a row of the gap,
  blended between neighbouring rows. The ground grid is 160 × 160 over a view
  sized to hold the whole spot.
- The canopy is the same calculation over a 240 × 240 mask of the whole
  patch, with the view taken as one tile of an endless repeat: rows and
  running sums wrap round, so light thrown past one edge comes in at the
  other and the floor's average is always the canopy's open share times the
  share of the Sun left uncovered. The gaps are random polygons of three to
  six corners from a seeded generator, kept off the patch's edge.
- The tests check the limits: close to the ground the spot is the gap in full
  sunlight; far from it every gap gives a spot the size of the Sun's picture
  whose brightest point is the gap's area over the picture's area. The total
  light always equals the gap's area times the share of the Sun left
  uncovered, and a low Sun stretches a far spot by 1 / sin e.

## Licence

MIT. See [LICENSE](LICENSE).
