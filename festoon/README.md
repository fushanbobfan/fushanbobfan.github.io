# festoon

The curve of a hanging chain. Hang a chain between two posts and it falls
into a catenary, y = a cosh((x − x₀) / a) + c. It looks like a parabola, and
was long taken for one, but every link holds up the weight of the chain
below it, so the slope grows in step with the length of chain hanging from
the lowest point rather than with the horizontal distance. The chain comes
out flatter at the bottom and steeper at the sides than a parabola of the
same length.

Turned upside down, the chain's curve becomes the best shape for a stone
arch, as Robert Hooke put it in 1675: as hangs the flexible line, so but
inverted will stand the rigid arch. The second part of the page builds
arches of four shapes and finds whether a line of thrust fits inside their
stones. The third hangs a road from the chain, as in a suspension bridge,
and shows the cable turning from a catenary into a parabola as the road
takes over the weight.

**Live demo:** https://fushanbobfan.github.io/festoon/

No build step and no dependencies. The curves, the chain, the readouts and
the drawing are plain ES modules covered by a Node test suite; only
`src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the distance between the posts (2 to 16 m), the height
  of the right post against the left (6 m either way), the chain's length
  (2.5 to 40 m) and the number of links (10 to 80). Six set-ups to try,
  from a washing line pulled nearly straight to a 20 m loop between posts
  2 m apart.
- **The chain** falls from a V into shape and comes to rest. Drag either
  post to move it; the chain follows. A post cannot be pulled farther than
  the chain reaches, and a chain made shorter than the gap draws the posts
  together. "Shake" kicks the links and "Drop it again" starts over.
  "Pause" holds the chain still; it keeps hanging from the posts if they
  move. The chain falls at the same pace whatever the screen's frame rate.
- **Over the chain**, the catenary of the same length (dashed) and the
  parabola through the same posts with the same length (dotted), and an
  arrow at each post for the chain's pull on it, in multiples of the
  chain's weight W.
- **What it does**: how close the chain is to the catenary, how far the
  parabola strays from it, and how hard the chain pulls; the sag below the
  lower post, the parabola's sag, the largest gap between the two curves,
  the horizontal pull, and the pull and angle at each post.

- **Turn it upside down**: a stone arch 10 m across, shaped like the
  hanging chain upside down, a parabola, a semicircle or an equilateral
  pointed arch, with its height at the crown (1 to 9 m, where the shape
  leaves it free) and the thickness of its ring (5 cm to 2 m). The blocks
  are drawn with the line of thrust that keeps farthest inside them,
  orange where it has to leave the stone and dotted where it just touches
  a face. A sentence says whether the arch stands and how thin a ring of
  that shape could be; "Copy the chain's sag" gives the arch the shape of
  the chain above.

- **Hang a road from it**: a suspension bridge with towers 100 m apart,
  its cable sagging 5 to 50 m, and the share of the weight carried by the
  road from none to all. The cable is drawn with its hangers and road, and
  with the catenary and the parabola through the same towers and lowest
  point; readouts give the largest gap to each, the horizontal pull, the
  pull and angle at the towers and the cable's length.

## The model

- The catenary through the posts (x₁, y₁) and (x₂, y₂) with length L has
  a from √(L² − v²) = 2a sinh(h / 2a), where h and v are the horizontal and
  vertical distances between the posts, solved by bisection on h / 2a. The
  lowest point is at x₀ = (x₁ + x₂)/2 − a asinh(v / √(L² − v²)).
- With weight w per metre, the horizontal pull is H = w a everywhere along
  the chain, and the pull along the chain at height y is w (y − c), so it
  grows with height and the higher post carries more. The two posts'
  upward pulls add up to the chain's weight. When the chain is shallow,
  H ≈ w s² / (8 d) for span s and sag d: halve the sag and the pull doubles.
- The parabola for comparison is y = chord + k (x − x₁)(x − x₂), with k
  found by bisection so its arc length, in closed form, equals L.
- The chain is N stiff links with equal weights at the joints. Each step
  moves the joints by position Verlet under gravity with a little damping,
  then puts the links back to their length: the length errors, linearised,
  give a tridiagonal system for corrections along the links, solved
  directly (Thomas algorithm) and repeated until every link is within a
  ten-millionth of its length. All links are corrected at once, so even a
  chain 0.2% longer than the gap keeps its length and settles onto the
  catenary instead of stretching.
- The tests check the catenary against numerical arc length and the force
  balance at the posts, that the parabola and catenary nearly coincide for
  a shallow chain and part for a deep one, and that the simulated chain
  settles within a few millimetres of the catenary for slack, uneven and
  nearly taut chains.

## The arch

- The ring has the same thickness all round, measured square to the
  centre line, and is cut into 32 blocks of equal length along it by
  joints square to the line; the crown joint is vertical. Each block's
  weight acts at the centroid of its four-sided outline.
- By symmetry the two halves press on each other at the crown with a
  horizontal force H at some height y₀. Down the right half, the thrust
  past each joint is H together with the weight S of the blocks above it;
  it crosses that joint at a fraction t of the way from the inner face to
  the outer one. With z = H y₀, each condition d ≤ t ≤ 1 − d is linear in
  (H, z), as is the condition that the thrust crosses each joint outwards,
  so whether a line fits is a linear program in two unknowns, solved
  exactly by checking the corners where two conditions meet.
- The arch stands when a line fits with d = 0 (Heyman's safe theorem: if
  any line of thrust lies within the masonry, the arch will not collapse,
  with stone taken as strong in compression, unable to take tension, and
  not sliding). Bisection on d gives the line kept farthest from both
  faces: d ≥ 1/3 means it can keep to the middle third. A negative d says
  how far even the best line must run outside the stone. Bisection on the
  thickness gives the thinnest ring that stands.
- The tests check the semicircle against the classical answer with each
  block's weight at its true centroid, Milankovitch's solution: a ring
  0.107478 of the radius thick, with the line touching the inner face
  54.48° from the crown (as tabulated by Rizzi, Rusconi and Cocchetti,
  2014). Hinges can only form at the joints here, so a ring of 160 blocks
  needs 0.10745 and the value climbs towards 0.107478 as the blocks get
  finer. An arch shaped like the hanging chain carries its thrust close
  to its centre line: one 4 m high still stands at 1 mm, the thinnest ring
  the page tries, while one 9 m high needs about 2.5 mm.
- At a pointed arch's sharp crown the two faces of the ring are arcs about
  the same centres as the centre line, and the crown joint runs between
  the points where they meet, so the ring keeps its thickness there. A
  ring too thick for its blocks would have joints reaching across the
  axis; the search for the thinnest ring starts below that thickness.

## The bridge

- The cable weighs w_c per metre of its length and the road w_d per metre
  of span, hung on vertical hangers. With the towers level the horizontal
  pull H is the same all along, and H y'' = w_c √(1 + y'²) + w_d. From the
  lowest point (slope zero, depth equal to the sag) this is integrated
  with fourth-order Runge–Kutta to the tower, and H is found by bisection
  so the cable reaches the tower's top. The road's share q of the whole
  weight fixes w_d and w_c once the cable's length is known; the length
  in turn depends on the shape, so the two are iterated together.
- With q = 0 the cable is the catenary through the same points; with
  q = 1 it is the parabola, with H = W s / (8 d) for whole weight W,
  span s and sag d. The tests check both ends, that
  the towers together hold up the whole weight, and that the gap to the
  catenary grows steadily as the road takes more of the weight.

## Licence

MIT. See [LICENSE](LICENSE).
