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
  drag anywhere else to roll the toy. "Put it at rest" moves it straight to
  the rest it is heading for; "Move the weight to the middle" puts the weight
  at the shape's own centre, where it no longer changes the rests.
- **Let go**, **push** it either way or **hold it still**, with a slider for
  rolling resistance (see below).
- **The height of the centre of mass** over a full turn, with every rest
  (filled dot) and balance point (open ring). Click the plot to roll the toy
  to that angle.
- **A map of the shape** coloured by how many ways it can rest for each
  place of its centre of mass, with the evolute drawn in (see below).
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

## Letting it go

"Let go" releases the toy from where it is held, and each press of "Push it
left" or "Push it right" adds 6 radians per second of spin. The toy
rolls along the floor without sliding, and the picture follows it. The
rolling resistance slider (0 to 3 per second) sets how quickly the rocking
dies away. On the plot, a level line shows the highest its centre of mass can
still climb: its energy divided by g. Where the curve rises above that line,
the toy turns back; push it hard enough to clear the next hump and it rolls
over into another rest.

The motion uses the normal angle φ of the contact point as its one
coordinate. The centre of mass is ρ = √(h² + h′²) from the contact point,
which does not slide, so the energy per unit mass is

    E = ½ (k² + ρ²) φ′² + g h(φ)

with k the radius of gyration about the centre of mass. Lagrange's equation
gives

    (k² + ρ²) φ″ + h′ (h + h″) φ′² + g h′ = 0

and rolling resistance adds −β φ′. The page steps this with fourth-order
Runge–Kutta at 1 ms. The contact point moves along the floor at (h + h″) φ′,
the outline's radius of curvature times the turn rate.

Small rocks about a rest last

    T = 2π √((k² + h²) / (g (R − h)))

with R the radius of curvature at the contact point and h the height of the
centre of mass: the lower the weight sits below the centre of curvature, the
faster the toy rocks. The page times each swing and sets it beside this.

From the acceleration of the centre of mass come the floor's push and the
sideways grip it must give to stop the toy sliding. The page reports the
smallest push, in multiples of the toy's weight, and the largest ratio of
grip to push, the least friction coefficient the floor needs. If the push
would fall below zero the toy would leave the floor, and the page says so.

## Where the centre of mass sets the count

The last picture stands the shape upright and colours every place inside it
by how many ways the toy could rest with its centre of mass there. Click or
drag in it to move the centre of mass; the weight inside moves to put it
there (given half the toy's mass if it had less than 5%), and the page says
so when the weight cannot reach far enough.

The toy rests where the normal to the outline at the contact point passes
through its centre of mass, so the count of rests and balance points is the
number of normals to the outline through that point. The count changes only
where the point crosses the evolute, the curve of the outline's centres of
curvature

    e(φ) = c(φ) − (p + p″) n = p′ t − p″ n

and each branch crossed adds or removes one rest and one balance point
together. Where two branches lie on top of each other, as on the rounded
triangle's middle line, crossing there changes two of each at once.
For the ellipse the evolute is the astroid with cusps at (a² − b²)/a on the
long axis and (a² − b²)/b on the short one, and the centre of mass inside it
gives two rests. For a disc it shrinks to the centre, so any weight off the
centre leaves one. The page counts on a 160-column grid, sampling h′ at 360
angles per cell, and reports the share of the shape's area for each count.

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
- with no rolling resistance the energy of a rolling toy stays constant to
  one part in ten million over two seconds, and with resistance it only falls;
- a disc weighted below its centre rocks with the textbook period
  2π √((k² + (R − d)²) / (g d)), and the egg's timed small swings match the
  formula above;
- a rolling disc moves forward by its turn times its radius, and the floor
  forces match the acceleration of the centre of mass found by differencing
  its path;
- a toy spun hard with its weight near the rim is flagged as leaving the
  floor;
- the evolute of a disc is its centre and that of the ellipse is the astroid
  with the expected cusps, and each evolute point lies one radius of
  curvature from its contact point;
- the map's count of stable rests agrees with the rest finder at points all
  over each shape, and crossing the ellipse's evolute changes it by one;
- the page's presets land on slider steps and keep the weight inside, and the
  page reports one rest for the roly-poly toy and two or more once the weight
  moves to the middle, and the roly-poly toy, let go, rocks still upright.

## Reference

G. Domokos, J. Papadopulos and A. Ruina, "Static equilibria of planar, rigid
bodies: is there anything new?", *Journal of Elasticity* 36 (1994), 59–66.

## License

MIT
