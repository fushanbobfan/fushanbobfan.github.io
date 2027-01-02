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

## How the wheels push each other

A tooth is given by its half width, an angle, at every distance from the centre of its wheel. Seen from the
right wheel, each point on the side or the end of a driving tooth lies at some distance and some angle. The tooth of the
right wheel has to be out of the way at that distance, so the right wheel has turned at least as far as the
largest of these demands, over all points and all pairs of teeth. That works for teeth of any shape,
and `src/mesh.js` does nothing special for curved ones. That they turn the wheel evenly is a result.

The load is taken to keep the wheels pressed together, so the right wheel never flies ahead. Friction and the
bending of teeth are left out.

## Files

- `src/gear.js`: a wheel and the shape of its teeth
- `src/mesh.js`: where the right wheel rests, its speed, and how far it rattles
- `src/draw.js`: the pictures
- `src/readout.js`: the sentences
- `src/main.js`: the page, `src/page.js`: canvas, dragging and playing

## License

MIT
