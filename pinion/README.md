# pinion

Why gear teeth are curved. One toothed wheel turns another: with straight teeth the second wheel jerks
at every tooth, with the right curve it turns evenly.

**Live demo:** https://fushanbobfan.github.io/pinion/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Two wheels** with 12 to 40 teeth each, and a closer look at the teeth that touch. The teeth are
  curved (involutes with a pressure angle of 25°), straight and pointed, or square pegs.
- **The speed of the right wheel** against its average while three teeth go by.
- **The distance between the axles**, which curved teeth forgive and straight ones do not.
- **A rack that cuts a wheel** with 6 to 40 teeth, and one tooth from close by with all the lines along which
  the rack has passed.
- **Which teeth ever meet**, as a table of all pairs, and the teeth that one chipped tooth strikes.

## How the wheels push each other

A tooth is given by its half width, an angle, at every distance from the centre of its wheel. Seen from the
right wheel, each point on the side or the end of a driving tooth lies at some distance and some angle. The tooth of the
right wheel has to be out of the way at that distance, so the right wheel has turned at least as far as the
largest of these demands, over all points and all pairs of teeth. That works for teeth of any shape,
and `src/mesh.js` does nothing special for curved ones. That they turn the wheel evenly is a result.

The load is taken to keep the wheels pressed together, so the right wheel never flies ahead. Friction and the
bending of teeth are left out.

## Cutting with straight teeth

`src/cut.js` has the cut tooth in closed form. The sides of the rack leave the involute, and the corners at
the ends of its teeth leave a second curve; at each distance from the centre the deeper cut counts. A test slides
the rack past the blank in small steps and compares. The corners dig into the involute below
`2 · 1.25 / sin² 25° = 14.0` teeth, 1.25 being the depth of the rack in units of the 10 mm that set the size of the teeth.

| Teeth | Carved off the start of the curve | Neck against the middle |
|---|---|---|
| 6 | 0.72 mm | 69% |
| 8 | 0.37 mm | 87% |
| 10 | 0.15 mm | 98% |
| 14 | nothing | no neck |

## Who meets whom

With `a` and `b` teeth and `g` their greatest common divisor, `a · b / g` different pairs meet, after which
everything repeats. One tooth of the left wheel strikes `b / g` teeth of the right one, in the order
of a star polygon.

## Files

- `src/gear.js`: a wheel and the shape of its teeth
- `src/mesh.js`: where the right wheel rests, its speed, and how far it rattles
- `src/cut.js`: the rack and what it leaves, `src/cutter.js`: its picture and sentence, `src/workshop.js`: its controls
- `src/hunt.js`: which teeth meet, `src/wear.js`: its picture, `src/pairs.js`: its controls
- `src/draw.js`: the pictures of the two wheels
- `src/readout.js`: the sentences
- `src/main.js`: the page, `src/page.js`: canvas, dragging and playing

## License

MIT
