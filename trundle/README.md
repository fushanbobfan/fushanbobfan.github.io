# trundle

Why a square wheel can roll smoothly. Every wheel has a road on which its axle rides
dead level: upside-down hanging chains for a square, a sine wave for an ellipse held at
its focus.

**Live demo:** https://fushanbobfan.github.io/trundle/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **A cart with a glass of water** on two wheels of the shape you pick. Let it roll,
  drag it, or place it with a slider.
- **Its own road or a flat one**, with the path of the axle dashed in. The blue line
  joins the axle to the point where the wheel touches the ground.
- **Nine wheels**: regular polygons, ellipses, a round wheel with its axle off centre and
  a clover. The triangle cannot use its road, and red rings show where it is caught.
- **Start from the road**: waves, zigzags, humps or hollows, one to six or eight in a turn,
  and the wheel whose axle stays level over them.
- **Draw your own wheel** by dragging its rim, or spoke by spoke from the keyboard.
- **Bend the road into a ring**: the partner that turns with your wheel on fixed axles,
  once for every one, two or three turns, with a chart of its speed.
- **A link** that holds the wheel, the ground and the partner.
- **Stripes** of equal length on rim and road, which meet as the wheel rolls.

## The road for a wheel

A rolling wheel turns about the point where it touches the ground. If that point is
straight below the axle, the axle moves level. With `r(t)` the distance from axle to rim
at angle `t`, the road is therefore

```
depth below the axle = r(t)      dx = r(t) dt
```

For the flat side of a polygon, `r = a / cos t` gives `depth = a cosh(x / a)`, a catenary.
For an ellipse about its focus, with half-axes `A` and `B` and eccentricity `e`, it gives
`depth = A (1 - e cos(x / B))`.

It also runs backwards. Over a road that lies `d(x)` below the axle the wheel turns by
`dx / d(x)`. The wheel closes only if each bump takes a whole share of a turn, and the
page raises or lowers the axle until it does. Straight slopes then give logarithmic
spirals, and one sine wave a turn gives the ellipse back.

The same sum describes flat ground, with `r(t)` replaced by the height of the axle above
the lowest point of the rim.

A road that fits at the point of contact can still be in the way elsewhere. The page
checks the front and back of the wheel against the road through a whole turn. A
triangle's corner cuts into the hump beside its dip, by about a tenth of the distance
from the axle to a side.

## The partner on a second axle

Two wheels on fixed axles a distance `D` apart touch on the line between them, so their
radii there add up to `D`. While the first turns by `dt`, the second turns by
`r / (D - r) dt`. The page finds the `D` for which one turn of the first is exactly one
turn, a half or a third of the second. At one turn each, an ellipse about its focus
has the same ellipse for a partner, and `D` is its longer axis.

## Files

- `src/wheel.js`: the wheels, as 1440 distances from axle to rim
- `src/road.js`: the level road, and the ride on flat ground
- `src/shapes.js`: the wheel for a given row of bumps
- `src/gears.js`: the partner on a second axle
- `src/own.js`: a wheel drawn by hand, as 24 spokes
- `src/clearance.js`: where a wheel would cut into its road
- `src/draw.js`: the cart and the pictures on the buttons
- `src/link.js`: the page's address
- `src/readout.js`: the sentences
- `src/main.js`: the page

## License

MIT
