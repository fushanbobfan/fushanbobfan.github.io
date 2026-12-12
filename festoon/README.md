# festoon

The curve of a hanging chain. Hang a chain between two posts and it falls
into a catenary, y = a cosh((x − x₀) / a) + c. It looks like a parabola, and
was long taken for one, but every link holds up the weight of the chain
below it, so the slope grows in step with the length of chain hanging from
the lowest point rather than with the horizontal distance. The chain comes
out flatter at the bottom and steeper at the sides than a parabola of the
same length.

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

## Licence

MIT. See [LICENSE](LICENSE).
