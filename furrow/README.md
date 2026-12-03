# furrow

Why a boat's wake keeps the same angle at any speed. On deep water the wake
of anything moving steadily spreads to about 19.5° on each side of its track,
whether it is a duck or a ferry, because long waves run faster than short
ones. This page works the wake out wave by wave behind a moving hull, marks
the edge of Kelvin's wedge, and shows why fast boats still seem to leave
narrower wakes.

**Live demo:** https://fushanbobfan.github.io/furrow/

No build step and no dependencies. The wave sums, the measurement of the
brightest arms and the wording are plain ES modules covered by a Node test
suite; only `src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the hull length (20 cm to 200 m) and its speed for its
  length, the Froude number U/√(gL), from 0.5 to 3, with the speed in m/s,
  km/h and knots. Jumps to a duck, a rowing boat, a fast ferry, a speedboat
  and a jet ski.
- **The wake in words**: the speed, the length of the waves square across the
  track, the edge of the wedge and where the waves stand tallest.
- **The wake from above**, ten transverse wavelengths long (closer up for fast
  boats, so that waves as long as the hull still span six cells), light for crests
  and dark for troughs, with the Kelvin edge dashed and the brightest arms in
  colour. It fills in from the track outwards.
- **A profile across the wake**: how much the water moves along each straight
  line out from the boat, over the far part of the picture.
- **Faster boats, narrower arms**: the angle of the brightest arms against
  the Froude number from 0.5 to 3, with the Kelvin angle, the curve a/Fr
  fitted from 1.5 up, and the boat now on screen. It is worked out once, in a
  web worker when the browser has one, since it is the same for every hull.
- **Where 19.47° comes from**: the circle construction. For a point P the
  boat passed, the crests of every wave P sent out lie on the circle through P
  and the boat, and their energy, at half the speed, on a circle whose radius
  is a quarter of the distance to P, centred three quarters of the way back. Every such circle fits between
  the same two lines from the boat, at sin⁻¹(1/3). A slider turns one wave's
  crests and follows it from P to its crest and its energy.

## The model

- Deep water, small waves, and a hull that is a smooth bump of pressure
  exp(−(2r/L)²) moving at a steady speed U.
- Each steady wave of the wake has its crests turned by some angle θ from
  square across the track and runs at U cos θ, so its wavenumber is
  g/(U² cos² θ). Its weight is sec⁴θ times the bump's Fourier transform,
  exp(−(kL/4)²), and the height of the water is the sum over θ of these
  waves, written in t = tan θ and summed at 1201 points. Only the waves left
  behind are drawn; the heap of water right under the hull is left out.
- Along a row of the picture each wave's phase grows by the same step from
  cell to cell, so the sum rotates a unit vector instead of calling `sin`
  for every cell. Waves under four cells long are faded out so they blur
  rather than draw false patterns.
- The brightest arms are the ray, between 3° and 30° off the track, along
  which the mean square height over the far part of the picture, from 60% of
  its length to its end, is largest, computed from the same faded waves as the
  picture so the marked arms are the ones drawn. Below a Froude number of about 0.5 the waves square across
  the track outweigh everything else for so smooth a bump, so the page starts
  there.
- Everything depends on the length and speed only through the Froude number:
  the same Froude number gives the same picture at a different scale.

In this model the arms stay between about 17° and 18°, just inside the Kelvin
angle, up to a Froude number of 1.3. Between 1.3 and 1.4 they jump in by about
4°, where a ridge nearer the track overtakes the one at the edge, and from
there on they close in roughly as 18°/Fr: about 12.4° at 1.5, 8.5° at 2 and
5.7° at 3, with small wiggles where neighbouring ridges trade places. The
angles on the chart are the tops of parabolas through the brightest sample and
its neighbours; the sentence above the picture gives the brightest sample
itself, on a half-degree grid.

## References

- W. Thomson, "On ship waves", *Proc. Inst. Mech. Eng.* (1887).
- M. Rabaud and F. Moisy, "Ship wakes: Kelvin or Mach angle?",
  *Phys. Rev. Lett.* 110, 214503 (2013).
- A. Darmon, M. Benzaquen and E. Raphaël, "Kelvin wake pattern at large
  Froude numbers", *J. Fluid Mech.* 738, R3 (2014).

## License

MIT, see [LICENSE](LICENSE).
