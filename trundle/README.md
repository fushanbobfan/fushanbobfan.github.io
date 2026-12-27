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

The same sum describes flat ground, with `r(t)` replaced by the height of the axle above
the lowest point of the rim.

A road that fits at the point of contact can still be in the way elsewhere. The page
checks the front and back of the wheel against the road through a whole turn. A
triangle's corner cuts into the hump beside its dip, by about a tenth of the distance
from the axle to a side.

## Files

- `src/wheel.js`: the wheels, as 1440 distances from axle to rim
- `src/road.js`: the level road, and the ride on flat ground
- `src/clearance.js`: where a wheel would cut into its road
- `src/draw.js`: the cart and the pictures on the buttons
- `src/readout.js`: the sentences
- `src/main.js`: the page

## License

MIT
