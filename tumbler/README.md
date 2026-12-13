# tumbler

Why a roly-poly toy always stands back up. A body on a flat floor can rest
only where its centre of mass sits straight above the point it touches the
floor, and it rests stably where rolling either way would lift that centre.
Roll a shape through a full turn, plot the height of its centre of mass, and
every dip in the curve is a way the shape can lie still; every hump is a
balance point it holds only if placed perfectly.

A roly-poly toy has one dip. An evenly weighted shape cannot manage that in
the plane: Domokos, Papadopulos and Ruina (1994) proved that a uniform,
smooth, convex plane body always has at least two stable resting positions.
The toy gets down to one with a heavy weight low inside it.

**Live demo:** https://fushanbobfan.github.io/tumbler/

No build step and no dependencies. The shapes, the mass properties, the
resting positions and the sentences are plain ES modules covered by a Node
test suite; only `src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the shape (egg, disc, ellipse, rounded triangle, pebble),
  whether it is a hollow shell or a solid plate, the share of the toy's mass
  in the weight inside (0 to 90%) and how far it is rolled over. Six set-ups
  to try, from the roly-poly toy to the same egg weighted at the top.
- **The toy on the floor**, with its centre of mass, a plumb line from it, the
  point it stands on and an arrow for the way its weight turns it. Drag the
  dark weight to move it (or use the arrow keys with the picture focused);
  drag anywhere else to roll the toy. "Let it settle" rolls it gently into the
  rest it is heading for; "Move the weight to the middle" puts the weight at
  the shape's own centre, where it no longer changes the rests.
- **The height of the centre of mass** over a full turn, with every rest
  (filled dot) and balance point (open ring). Click the plot to roll the toy
  to that angle.
- **What it does**: how many ways it can rest, what happens if it is let go
  where it is, and the angle and height of every rest and balance point.

## How it works

Each outline is described by its support function p(φ): the distance from
the shape's own centre to the tangent line whose outward normal points in
direction φ. The point of contact with that line is p n + p′ t, with n and t
the unit normal and tangent, and p + p″ is the radius of curvature there, so
a support function with p + p″ > 0 everywhere is a smooth, strictly convex
outline. The disc, egg, rounded triangle and pebble are short Fourier series;
the ellipse uses its closed form √(a² cos² φ + b² sin² φ).

Rolled so that the floor touches the point with normal φ, a toy with centre
of mass G stands with G at height

    h(φ) = p(φ) − G · n(φ)

The sideways distance from the contact point to G is h′(φ), so the toy rests
where h′ = 0, stably where h″ > 0. Because h + h″ = p + p″, the test for a
stable rest is that G lies below the centre of curvature of the outline at
the contact point.

The mass properties come from the outline sampled at 1440 points: a solid
plate uses the polygon formulas for area, centroid and second moment, and a
shell treats the outline as a thin uniform wire. The weight inside is a point
mass; the toy's total mass is 1, so its share is its mass.

The resting positions are found by sampling h′ at 2048 angles and bisecting
every sign change. A disc weighted exactly at its centre has h′ = 0
everywhere and is reported as balanced in every position.

## Checks

The test suite checks, among other things:

- every outline is strictly convex, and the support functions' derivatives
  match finite differences;
- the contact point is the outermost point in its direction, and the radius
  of curvature is the arc length per turn of the normal;
- a solid disc has k² = R²/2, a ring k² = R², a solid ellipse k² = (a² + b²)/4;
- a disc weighted below its centre rests upright with G at R − d and balances
  upside down with G at R + d;
- a uniform ellipse, solid or hollow, rests on its flat sides and balances on
  its ends, and every uniform shape on the page has at least two rests, with
  as many balance points as rests;
- at each rest G lies straight above the contact point, and the outline,
  posed on the floor, touches it at one point and never sinks below it;
- the page's presets land on slider steps and keep the weight inside, and the
  page reports one rest for the roly-poly toy and two or more once the weight
  moves to the middle.

## Reference

G. Domokos, J. Papadopulos and A. Ruina, "Static equilibria of planar, rigid
bodies: is there anything new?", *Journal of Elasticity* 36 (1994), 59–66.

## License

MIT
