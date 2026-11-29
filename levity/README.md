# levity

Why the bottom of a dropped coil spring hangs in the air. Hang a soft, heavy
coil spring from your hand and let go: the top shoots down, the coils close up
one after another into a falling lump, and the bottom stays exactly where it
was until the lump reaches it. Only then does the whole spring fall. The
bottom coil feels the same two forces as before, its weight and the pull of
the coil above, and that pull cannot change until the coil above moves.

This page drops a spring of 80 coils worked out from Newton's laws, next to a
ball let go at the same moment, and plots both against the same spring treated
as a smooth rope of mass, which has an exact solution.

**Live demo:** https://fushanbobfan.github.io/levity/

No build step and no dependencies. The physics and the wording are plain ES
modules covered by a Node test suite; only `src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the spring's mass (100 to 400 g), the stiffness of the
  whole spring (0.5 to 3 N/m) and its length with every coil closed (2 to
  15 cm), and playback from real time down to 25 times slower. The whole drop
  takes about 0.4 s.
- **The spring** hanging from a hand, then falling beside a ball let go from
  the hand's height. A dashed line marks where the bottom hung and a diamond
  marks the centre of mass of the spring and any weight on it.
- **Readouts**: the hanging length, how long the bottom hangs still (from the
  smooth-rope formula and as measured in the coil simulation), the top's speed
  just after letting go in the smooth rope, and how far the top falls in that time compared with
  the ball.
- **Depth against time** for the top, the bottom, the centre of mass and the
  ball, over the smooth-rope solution.

## The model

- The spring is 80 point masses joined by 79 pieces of spring. A piece pulls
  with k (n − 1) times its stretch past its closed length, so the whole spring
  has stiffness k. A piece cannot be squeezed shorter than closed and has no
  pull once closed. Coils that meet lose their closing speed, as in a
  perfectly inelastic collision, without bouncing; nothing glues them, so the
  spring below can pull a coil away again. Early in the fall, coils just
  behind the lump's edge part again before the lump catches them for good: by
  up to 4 mm for the page's starting spring and 17 mm for the heaviest,
  softest one.
- Hanging at rest, each piece carries the weight of everything below it, so it
  is stretched by that weight divided by its stiffness. The top pieces are
  stretched most and the bottom ones hardly at all.
- After release, each step adds gravity and the spring pulls to the
  velocities, then applies the smallest change in velocity (measured by
  kinetic energy) that keeps every pair of neighbours from ending the step
  closer than closed. Written as v[i+1] − v[i] ≥ (closed gap − gap) / h and
  shifted by the running sum of the right-hand sides, the constraints become a
  plain ordering, and the closest ordered fit, weighted by mass, is found by
  pooling adjacent violators. Pooling keeps each block's mean velocity, so
  momentum is kept exactly.
- The step is a twentieth of the period scale √(m / k_piece) of one piece, and
  simulated time carries over between frames, so playback holds its speed at
  any frame rate down to two frames a second. A longer gap between frames,
  such as a hidden browser tab, pauses the drop instead of jumping ahead.
- The smooth rope: with ξ the mass between the top and a point, the hanging
  rope puts that point at depth x(ξ) = L ξ / M + g (M ξ − ξ² / 2) / (k M),
  where M is the mass, k the stiffness and L the closed length. After release,
  the part below the lump has felt nothing and hangs still, so all the
  momentum, M g t, sits in the lump. Its edge is at x(ξ_f), which gives
  M ξ_f² / 2 − ξ_f³ / 3 = k M² t² / 2. The lump reaches the bottom at
  t_c = √(M / 3k), about 0.26 s for the toy spring, whatever its closed
  length. In that time the top falls g M / (2k), three times as far as a ball.
  The rope's top jumps to the speed g √(M / k) at once. The chain's top
  coil has mass, so it takes a few hundredths of a second to reach that
  speed; the readout says which is which.
- The page's spring is 200 g, 1 N/m and 6 cm closed unless changed, which
  hangs 1.04 m long.

## Tests

- The pooling fit is ordered, keeps the weighted sum, and no random ordered
  sequence fits better.
- The hanging chain is at rest: one step after release only the top two coils
  have moved. Its length equals the smooth rope's to 1e-12 m.
- The collapse-time formula, the front reaching the whole mass at t_c, and the
  top falling three times as far as the ball.
- The chain's bottom first moves (by 0.1 mm) and the chain closes up within
  1.5% of the smooth rope's t_c, for three different springs.
- The chain's top follows the smooth rope more closely as the coils get finer
  (40, 80, 160), to within 1 cm at 160.
- Momentum grows as M g t exactly; the centre of mass moves exactly as the
  integrator predicts.
- No two coils ever pass closer than closed, the lump only grows, and once
  closed every coil moves together.
- Simulated time follows the clock at 30, 60 and 144 frames a second, and a
  run stops when the bottom reaches the floor, within 5 ms of the smooth
  rope's landing time.

## What it leaves out

Air drag; any pre-tension in the coils (a real coil spring often needs a small
pull before its coils open at all, so its bottom part, which carries the least weight, hangs closed); coils that
bounce; the spring tilting or swinging; and the 3D shape of the coils.

## Files

- `src/spring.js` the chain, its step, and the smooth-rope solution
- `src/run.js` one drop: exact playback time and the landing check
- `src/draw.js` the spring beside the ball, and the depth-time chart
- `src/readout.js` labels and the sentence under the controls
- `src/main.js` the page

## Licence

MIT. See [LICENSE](LICENSE).
