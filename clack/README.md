# clack

Why a Newton's cradle sends out as many balls as you drop. One ball in at
speed v could, as far as momentum goes, send out two balls at v/2 or three
at v/3: each carries the same momentum. Energy rules them out. Momentum fixes the
speed of n balls leaving together at k v / n, and they then carry k / n of
the energy that came in, so only n = k keeps both. Real steel balls do nearly
that, and the page shows how nearly: the push runs through the row in about
two tenths of a millisecond and leaves a little motion behind.

**Live demo:** https://fushanbobfan.github.io/clack/

No build step and no dependencies. The cradle, the readout and the drawing
are plain ES modules covered by a Node test suite; only `src/main.js` touches
the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the number of balls (3 to 7), how they meet (real steel
  balls that squeeze, or instant bounces one pair at a time), what the
  left-hand ball is made of (steel, tungsten carbide or aluminium), the bounce
  (coefficient of restitution, 0.8 to 1), the space between the hanging balls
  (touching up to 2 mm) and the lift (5° to 60°), with real time, ¼ and 1/20
  speed. Nine set-ups to try: one, two or three balls, one from each side,
  balls hung apart, the textbook picture, balls that lose energy, and a heavy
  or a light striker.
- **The cradle**, side on. Drag any ball sideways to lift it together with
  every ball beyond it on that side, and let go.
- **What happened**: a sentence on the first impact after letting go, the
  incoming speed, the share of the starting energy still swinging, the
  number of impacts and the time.
- **Ball by ball**: each ball's speed just before and just after that first
  impact, as a fraction of the incoming speed.
- **The push**: the force between each pair of neighbours through that impact,
  in microseconds.
- **Where the energy goes**: each ball's share of the starting energy over
  the last 30 seconds, stacked, so the top edge is what is still swinging.
- **Why only k out?** For k balls in, every number of balls that could leave,
  the speed momentum would give them and the energy they would then carry.

## The model

- Each ball is a 25 mm steel sphere (7850 kg/m³, 64 g) on its own light, rigid
  20 cm string. Pivots are spaced one diameter apart plus the gap set, so the
  balls just touch when the gap is zero. Each string angle θ obeys
  m L² θ'' = −m g L sin θ + Q − c m L² θ', where Q is the turning effect of the
  contact forces and c = 0.01 s⁻¹ stands in for air.
- **Real steel balls**: neighbours that overlap by δ push apart along the line
  between their centres with the Hertz force F = K δ^{3/2}, where for two equal
  spheres K = (4/3) E* √(R/2) and E* = E / (2 (1 − ν²)), with E = 200 GPa and
  ν = 0.29 (K ≈ 1.15 × 10¹⁰ N/m^{3/2}). A bounce below 1 adds Hunt-Crossley
  damping, F = K δ^{3/2} (1 + α δ'), with α found by bisection so that two
  free balls meeting at 0.5 m/s separate at the restitution set; faster
  meetings lose a little more, as with real balls.
- **Other materials**: the left-hand ball can be tungsten carbide
  (15 600 kg/m³, E = 600 GPa, ν = 0.22, about twice the mass of steel) or
  aluminium (2700 kg/m³, E = 70 GPa, ν = 0.33, about a third of it), the same
  size. Each pair of neighbours gets its own Hertz constant, with
  1/E* = (1 − ν₁²)/E₁ + (1 − ν₂²)/E₂, and its own damping, calibrated for that
  pair's masses.
- **Instant bounces**: no contact force. Whenever touching neighbours are
  closing, an impulse along the line between their centres, sized for the
  restitution set, is applied to the pair; pairs are swept until none is
  closing. This is the usual "one collision after another" explanation.
- The equations are stepped with velocity Verlet. Free swinging uses
  steps of 0.5 ms; near and during a contact the step dt is cut so that
  ω dt stays below 0.01, with ω the contact's own angular frequency at the
  squeeze it is about to reach: about 0.2 µs at the peak of a 0.7 m/s impact.
- An impact starts when a pair pushes harder than 1 N (or bounces) and ends
  once nothing has pushed for 1 ms and no pair is about to meet at a tenth of
  the incoming speed or more. The page shows the first impact after letting
  go; later ones meet balls still moving from the last. Its duration is the
  end of the last burst of pushes carrying at least a tenth of the impulse,
  so the separate knocks of balls hung apart count and the light taps of
  jiggling balls do not.

## What it shows

- With instant bounces k balls in send exactly k balls out at the same speed,
  for any k.
- Touching steel balls do not quite: one ball in at 0.7 m/s sends the last
  ball off at about 99% of its speed while the next-to-last moves off at about
  13% and the striker bounces back slightly, leaving about 2% of the energy
  behind. The push is not a series of separate collisions but one compression
  wave crossing the row. With two balls in, the last ball leaves faster than
  they came in (about 1.14 v) and the next one slower.
- Over many swings, perfectly elastic touching balls keep swapping nearly all
  the energy between the end balls, while five balls with a bounce of 0.9
  drain to about a fifth of it within ten seconds, by which time the three
  middle balls carry about two fifths of what is left.
- The rule needs equal balls. An aluminium striker bounces back at about half
  its speed and the last steel ball leaves at about half; a carbide striker
  nearly stops after pushing several times, while the whole row moves off and
  the last ball leaves at about 1.36 v.
- Hang the balls a millimetre apart and each pair meets on its own: the result
  is the clean textbook one, over a few milliseconds instead of a fifth of one.

## Tests

- A 25 mm steel ball's mass and the Hertz constant; a free Hertz collision
  without damping gives back all its speed; the damping hits the restitution
  asked for at 0.5 m/s and loses more of faster meetings.
- One ball swung on its own keeps the period 2π √(L/g) (1 + θ²/16).
- Two steel balls swap speeds in the Hertz contact time 2.94 δ_max / v, with
  δ_max = (5 m* v² / 4K)^{2/5}.
- Instant bounces: k balls in, k out for k = 1 to 4; one from each side bounce
  both back; restitution e shares the speed as (1 − e)/2 and (1 + e)/2; a
  striker twice as heavy sends a ball off at 4/3 of its speed.
- Other materials: the Hertz constant for two materials, masses from density,
  each pair's damping hitting the restitution asked for, and carbide or
  aluminium striking steel sharing speed as (m₁ − m₂)/(m₁ + m₂) and
  2m₁/(m₁ + m₂).
- Steel balls hung apart behave like instant bounces; touching ones leave the
  last ball a little slow, move the next one and bounce the striker back; two
  in send the last ball off faster than v.
- Energy and momentum through an impact of perfectly elastic balls, in every
  mode; energy lost when they are not.
- The why table for 3 to 7 balls: momentum always balanced, energy only at
  n = k. Impact bursts: one push, separate knocks, light taps left out.
- Each ball's energy adds up to the total; the history samples once per
  interval, keeps only its span and averages a recent window; its bands stay
  inside the chart.
- Sentences for each case, chart lines inside their plots, every ball on the
  canvas at the widest lift, picking a ball and the angle under the pointer.
- The page script against a stand-in for the browser: the opening state,
  each preset, too many balls lifted, pause and resume, long frame gaps,
  dragging the second ball up, pulling an end ball into the row, a click
  that misses every ball, and the striker presets with the table's note.

## What it leaves out

The balls as three-dimensional bodies (they do not spin or twist on their
strings), the strings' stretch and the V-shaped double strings of real
cradles, friction between balls, plastic dents, sound, and air drag that
grows with speed.

## Files

- `src/physics.js` the balls, their contacts, the stepping and impact tracking
- `src/readout.js` units, the why table, impact summaries and sentences
- `src/history.js` each ball's share of the starting energy over time
- `src/draw.js` the cradle, the contact forces, the speed bars and the energy history
- `src/main.js` the page

## Licence

MIT. See [LICENSE](LICENSE).
