# swerve

Why a spinning ball curves. A spinning ball drags a thin layer of air round
with it, throws its wake to one side, and is pushed the other way: the Magnus
force. This page throws the same pitch twice, aimed at the middle of the
strike zone, once with spin and once without, and shows how far the spin
moved the ball by the time it reaches home plate.

**Live demo:** https://fushanbobfan.github.io/swerve/

No build step and no dependencies. The flight and the wording are plain ES
modules covered by a Node test suite; only `src/main.js` touches the page, and
the tests run it too against a stand-in for the DOM, driving the replay frame
by frame at different refresh rates.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the speed (50 to 105 mph), the spin (0 to 3500 rpm), the
  direction the spin pushes the ball as a clock hand seen by the catcher
  (12 is backspin, pushing up; 6 is topspin; 3 and 9 push sideways), and the
  share of the spin that pushes, the rest being gyro spin about the flight
  path. Jumps to a four-seam fastball, curveball, slider, changeup, a pitch
  with only gyro spin and one with no spin.
- **The pitch in words**: time to the plate, speed on arrival, the umpire's
  call, how far the spin moved the ball, and for a backspinning fastball how
  far it still fell below the line it was thrown along.
- **As the catcher sees it**, in perspective, with the strike zone, the
  spinless throw beside the real one, and a dial for the push.
- **From the side and from above**, with the short axis stretched so a few
  centimetres show, the launch line and the strike zone at the plate.
- **Why the break looks late**: the gap between the two balls against time,
  with the last 0.15 s shaded, roughly the length of a big-league swing, and
  how much of the break opens after the batter has to commit. For the
  fastball it is about 60%: 18 cm apart when the swing starts, 46 cm at the
  plate.
- Replays at full speed, a quarter or a tenth, looping.

## The model

- The ball is a baseball (145 g, radius 36.6 mm) released 1.8 m above the
  ground and 16.0 m from the front of home plate (the front of the plate is
  18.0 m from the pitching rubber, and the ball leaves the hand about 2 m in
  front of the rubber).
- Three forces act on it: gravity, drag ½ρAC<sub>D</sub>v² against the
  motion with C<sub>D</sub> = 0.35, and the Magnus force ½ρAC<sub>L</sub>v²
  along ω × v.
- The lift coefficient is the fit of Sawicki, Hubbard and Stronge (2003)
  against the spin parameter S = rω⊥/v: 1.5S up to S = 0.1 and 0.09 + 0.6S
  above it. Only spin across the flight path enters, so gyro spin adds no
  force where the path is straight.
- The spin vector stays fixed in space during the flight. As gravity bends
  the path down, some of a pitch's gyro spin ends up across the path and
  pushes a little, which is why a pitch with only gyro spin still drifts a
  few centimetres.
- Each pitch is aimed by bisection on the launch angle so the spinless throw
  crosses the plate 0.75 m up, the middle of the zone; the spinning throw
  leaves along the same line. Both are flown with a fourth-order Runge–Kutta
  step of 1 ms, and the crossing is interpolated onto the plate.
- The gap between the two balls is measured where each passes the same
  distance from the release, so a slower or faster arrival does not count as
  break.
- Left out: drag that changes with speed, spin that slows in flight, wind,
  and the seams' own effects that make a knuckleball flutter.

## Layout

```
index.html        page and controls
style.css
src/ball.js       forces on a spinning ball, the spin vector
src/flight.js     integration, aiming, the paired pitch
src/late.js       the gap between the two balls and how late it opens
src/story.js      readouts and the description of each pitch
src/draw.js       catcher's view, side and top profiles
src/main.js       wires the page together and loops the replay
test/             node:test suites
scripts/serve.js  static server for local use
```

## License

MIT
