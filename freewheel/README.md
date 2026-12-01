# freewheel

Why a moving bicycle stays up on its own. Set a bicycle rolling with a rider
who sits perfectly still, hands off the handlebars, give it a shove sideways,
and at the right speed it catches itself: as it starts
to lean, its front wheel turns the same way and steers the wheels back under it.
Too slow and it overcorrects into a growing wobble; too fast and it barely
steers, and slowly tips over.

This page rides the benchmark bicycle of Meijaard, Papadopoulos, Ruina and
Schwab (2007) forward in time after a push, and shows the four growth rates
that decide its fate at every speed.

**Live demo:** https://fushanbobfan.github.io/freewheel/

No build step and no dependencies. The mechanics and the wording are plain ES
modules covered by a Node test suite; only `src/main.js` touches the page, and
the tests run it too against a stand-in for the DOM.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the speed (0 to 10 m/s), how hard the push is (it sets the
  bike leaning at 5 to 60 degrees per second), a button to push the bike again,
  pause, a switch that locks the handlebars, and jumps to five speeds.
- **The verdict in words**: whether the bike falls, weaves, rights itself or
  slowly capsizes at this speed, with how fast a lean doubles or halves and how
  long one swing of a weave takes.
- **From behind**: the bike leaning, its handlebars turning, and the front
  wheel showing beside the frame as it steers.
- **From above**: the track of the rear wheel, following the bike, which bends
  the way the bike leaned.
- **Lean and steer against time** over the last eight seconds.
- **Which speeds are self-stable**: the real parts of the four eigenvalues
  against speed, with the band where all are negative shaded, and the swing
  rates of the wobbling motions. Click to pick a speed.
- **Change the bike**: sliders for the trail (−40 to 200 mm) and for the
  wheels' spin as a share of a real wheel's (0 to 200%, which scales the
  gyroscopic effect), with jumps to the benchmark bike, no trail, wheels with
  no gyroscopic effect and a 150 mm trail. The stable band, the chart and the
  verdict follow.

## The model

- The bike is the Whipple model: two rigid frames (the rear frame with a rider
  fixed rigidly to it, and the front fork with handlebars) joined at a tilted
  steering axis, two knife-edge wheels rolling without slipping on flat ground,
  and no steering or leaning by the rider.
- For small lean φ and steer δ at forward speed v the motion obeys

  M q̈ + v C₁ q̇ + (g K₀ + v² K₂) q = 0,  q = (φ, δ),

  with the 2 × 2 benchmark matrices M, C₁, K₀ and K₂ from the paper and
  g = 9.81 m/s². Positive lean and steer are to the rider's right.
- The matrices are built from the bike's masses, lengths and inertias by the
  formulas of the paper's Appendix A (`src/geometry.js`); the benchmark values
  reproduce the paper's matrices to 1e-11. Changing the trail moves the steering
  axis with the front tyre's contact point fixed; the spin share multiplies
  both wheels' spin angular momentum and leaves their masses and other
  inertias alone.
- Trying q = q₀ e^{λt} gives det(M λ² + v C₁ λ + g K₀ + v² K₂) = 0, a quartic in
  λ whose roots are found by the Durand–Kerner iteration. The bike is
  self-stable where all four roots have negative real part.
- The ride is integrated with fourth-order Runge–Kutta in steps of 5 ms. The
  heading ψ turns at ψ̇ = (v δ + c δ̇) cos λ_s / w, with wheelbase w = 1.02 m,
  trail c = 0.08 m and steer-axis tilt λ_s = π/10, and the rear wheel moves at
  speed v along it.
- With the handlebars locked only the lean is left: M₁₁ φ̈ + g K₀,₁₁ φ = 0, an
  inverted pendulum falling at the rate √(−g K₀,₁₁ / M₁₁) ≈ 3.13 per second.
- The equations hold for small angles. A bike that leans past 45°, or whose
  front wheel swings past 60°, is drawn as fallen and stops.
- In the words, a growing wobble counts as a weave only when it grows less than
  about six times per swing; faster than that the bike falls before it is seen
  to swing.

## What the tests check

- The eigenvalues standing still, ±3.1316 and ±5.5309 per second, and at
  5 m/s, −14.078, −0.775 ± 4.465i and −0.323, as tabulated in the paper.
- The weave and capsize speeds, 4.292 m/s and 6.024 m/s, to eight decimals.
- That a pushed bike settles at 5 m/s, weaves at 4 m/s, falls standing still
  at the rate of the largest eigenvalue, decays at 5 m/s at the rate of the
  slowest, steers the way it leans, and falls at any speed with the
  handlebars locked.
- The wording of the verdict in each speed band, and for bikes that are
  never self-stable.
- That the benchmark parameters give the benchmark matrices; that without the
  gyroscopic effect no speed up to 30 m/s is self-stable; that with no trail
  only 2.9 to 3.1 m/s is left and 40 mm of negative trail leaves nothing; that
  more trail moves the band up and widens it, and more spin moves it down.
- The page script itself, run against a stand-in for the DOM: every element it
  looks up exists, sliders and jumps sit on their steps, the bike settles at
  5 m/s and falls at walking pace, pause freezes it and a theme change still
  redraws it, the simulated time is the same at 50, 60 and 144 frames a
  second, locking the handlebars and changing the bike update the words, a
  click on the chart picks the speed under it, and a push too hard for a
  stable bike is called out.

## Reference

J. P. Meijaard, J. M. Papadopoulos, A. Ruina and A. L. Schwab, "Linearized
dynamics equations for the balance and steer of a bicycle: a benchmark and
review", *Proceedings of the Royal Society A* 463 (2007).

J. D. G. Kooijman, J. P. Meijaard, J. M. Papadopoulos, A. Ruina and
A. L. Schwab, "A bicycle can be self-stable without gyroscopic or caster
effects", *Science* 332 (2011).

## License

MIT
