# windward

How a sailboat sails into the wind. The sail is a wing standing on end and the
keel a second wing in the water; between them a boat can sail towards the wind
that pushes it, and an iceboat can cross the wind several times faster than the
wind blows. Point a dinghy, a keelboat or an iceboat anywhere and see the speed
it settles at, the wind it feels on board, and the speeds on every heading.

**Live demo:** https://fushanbobfan.github.io/windward/

No build step and no dependencies. The sailing model and the wording are plain
ES modules covered by a Node test suite; only `src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the craft (a sailing dinghy, a 9 m keelboat, an iceboat),
  its heading off the true wind from 0° to 180°, and the wind from 1 to 12 m/s.
- **The boat in words**: its point of sail, the speed it settles at, the wind
  on board, how far the boom is out and how hard the sail pushes forwards and
  sideways. Inside the no-go zone, how far it has to bear away.
- **The boat from above**, the wind blowing down the picture, with the no-go
  zone, the sail at its trim, and the sail's push split into drive and side
  force. Beside it, the triangle of the true wind, the headwind of the boat's
  own motion and the apparent wind they make.
- **A polar diagram**: the steady speed on every heading, on both tacks, in
  multiples of the wind's speed, with the wind's own speed as a ring once the
  craft can beat it, and the headings of best progress up and down wind.
- **A race to a mark** 1000 m straight upwind or straight downwind: three
  copies of the boat sail the same two-leg zigzag, one at the angle of best
  progress and one either side of it (10° closer to the wind and 15° freer
  upwind; 15° deeper and 20° wider downwind). The race plays in eight seconds,
  or jumps to the finish when the system asks for reduced motion, with each
  boat's speed, progress towards the mark and finishing time.

On a screen narrower than 600 px the pictures switch to taller canvases, with
the wind triangle and the race table under the picture, so the labels stay
readable on a phone. Each polar takes a noticeable moment to work out, so a
web worker does it while the page keeps showing the last one, one job at a
time; without a worker it is worked out on the page.

## The model

- The sail is a wing of aspect ratio 3 (4 for the iceboat). Below its stall at
  18° the lift rises with the angle of attack at the thin-wing slope
  2π/(1 + 2/AR), and the drag is a skin drag plus CL²/(π·e·AR). Past the
  stall it acts as a flat plate, CL = sin 2α and CD = 2 sin²α, joined to the
  wing by a smooth step 2° wide. Hull, mast and crew add a drag area in the
  apparent wind.
- The boom swings between 10° from the centreline (4° for the iceboat) and
  square across the boat, and is always set for the most drive.
- In the water the hull's drag grows with the square of its speed, and for the
  keelboat steeply near its hull speed of 3.75 m/s. A keel holding a side force
  F at speed V adds F²/(½ρ·A·π·AR·e·V²) of drag, so a slow boat cannot resist
  much side force. The iceboat's runners hold any side force at a drag angle of
  1° and slide with a friction of 15 N.
- The steady speed on a heading is the fastest speed at which the best trim
  still drives as hard as the water and ice hold back: a scan up to eight
  times the wind, then bisection. Near the edge of the no-go zone the speeds
  that balance shrink to a band narrower than a step of the scan, so a
  golden-section search looks for one there before giving up. The edge itself
  is found to the whole degree. The boat never heels, so in strong wind it
  carries more sail than a real crew would.
- Because the keel needs speed to hold the sail's side force, the speed does
  not fade to nothing at the edge of the no-go zone: within a degree it drops
  to zero from about a fifth of the wind's speed for the dinghy and a quarter
  for the keelboat. The iceboat's runners have a fixed friction, so a 1.5 m/s
  wind only blows it downwind, while at 1.8 m/s it can cross the wind.

In this model a dinghy cannot point closer than about 26° to the wind, is
fastest across it at about two thirds of the wind's speed and gets upwind best
at about 46°. An iceboat in a 5 m/s wind reaches about 4.6 times the wind
across it, and downwind makes about 13 m/s of progress by gybing at 138°,
against 3.7 m/s running straight before the wind.

In the race a dinghy in a 5 m/s wind reaches a mark 1000 m upwind in about
10 minutes at 46°; pinching at 36° costs it about a minute and sailing free
at 61° nearly two. Downwind, an iceboat gybing at 138° gets there in 1 min 15 s,
11 s ahead of one at 153° and 23 s ahead of one at 118°.

## Layout

```
index.html        page structure and the explanations
style.css         layout, light and dark colours
src/sail.js       sail coefficients, apparent wind, forces, steady speed, polar
src/story.js      the paragraphs about the boat and the polar
src/draw.js       the scene and the polar diagram on a 2D canvas
src/race.js       zigzag legs, race times, positions and the three-boat fleet
src/race-draw.js  the race course and its table
src/polar-worker.js  works out polars off the page's thread
src/shown.js      what the page may take from a polar that may be another wind's
src/main.js       controls and rendering
test/             node:test suites for the model, the wording and the drawing
```

## License

MIT
