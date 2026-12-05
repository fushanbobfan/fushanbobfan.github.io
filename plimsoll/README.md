# plimsoll

Why a ship stays upright. Its centre of gravity G is usually well above the
water, so weight down low is not what keeps it up. When the ship heels, the
side that goes down pushes more water aside and the side that comes up pushes
less, so the centre of buoyancy B slides towards the low side. Buoyancy then
pushes up a little to one side of where weight pulls down, and the pair turns
the ship back. How far B moves sets the righting lever GZ, and the GZ curve
shows how far the ship can heel before that lever turns against it.

**Live demo:** https://fushanbobfan.github.io/plimsoll/

No build step and no dependencies. The geometry, the hydrostatics, the roll
and the wording are plain ES modules covered by a Node test suite; only
`src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the hull (a box barge, a round-bilged cargo ship, a
  V-bottomed boat or a catamaran, each 10 m wide and 6 m deep), the draft
  (1 to 5 m), the height of G above the keel (1 to 6 m), how far cargo
  moved to one side has shifted G off the centreline (up to 1 m either way)
  and the heel (−180° to 180°), with six loadings to try: heavy cargo low
  down, containers stacked on deck, G above M so the ship lolls, far too
  top-heavy, a catamaran, and an inclining experiment.
- **Let go** releases the ship from its heel and lets it roll, at real time,
  2× or 4×, until it comes to rest upright, at its angle of loll or upside
  down.
- **The ship end on**, heeled in the water, with G, B, weight pulling down
  through G, buoyancy pushing up through B, the lever GZ (green when it rights
  the ship, red when it heels it further) and, near upright, the metacentre M.
  Drag across it to heel the ship.
- **The figures**: displacement per metre of length, KB, BM, KM, GM, GZ at the
  heel shown, the righting moment, the largest GZ and its heel, the angle of
  loll, the angle of vanishing stability, the period of small rolls, the list
  G off the centreline gives, and the GM read back from that list.
- **The GZ curve** from upright to upside down, for the side the ship leans
  to (with G off the centreline the two sides differ), shaded where it rights the
  ship and where it does not, with the tangent of slope GM at upright. Click
  or drag on it to pick a heel. A dotted line marks the 0.20 m lever the
  rules ask for from 30°.
- **Does it meet the rules?** The ship against the six general criteria of
  the 2008 Intact Stability Code, each with what it needs, what the ship has
  and whether it passes, and the highest G that meets every rule at the draft
  set, with a button that puts G there.

## The model

- The ship is a long hull of constant cross-section, so everything is worked
  out per metre of length on the section. Points are in metres with the keel
  K at the origin; G sits on the centreline at height KG.
- Heel turns the section about G. At each heel the waterline is the level
  below which the section's area equals its upright displaced area, found by
  Newton steps on the waterline width inside a bisection bracket. The part
  below is cut from the polygon (one half-plane clip, which keeps the two
  hulls of a catamaran right) and B is its centroid.
- GZ is B's sideways distance from G, signed so that it is positive when
  buoyancy and weight turn the ship back towards upright. Righting moment per
  metre is ρ g A GZ with sea water at 1.025 t/m³.
- Upright figures come from the waterline, not from GZ: KB is the height of
  the upright B, BM = I / A with I the second moment of the waterline about
  the centreline, KM = KB + BM and GM = KM − KG.
- The angle of loll and the angle of vanishing stability are the heels where
  GZ changes sign, found on a 1° sampling and refined by bisection. The
  largest GZ is looked for up to the vanishing angle.
- G moved t metres to the right puts it off the centreline; floating the hull
  about that G adds t cos φ to GZ, so the lever grows on the side away from
  the cargo and shrinks on its own side. Upright the ship then heels towards
  the cargo and rests where the lever on that side first turns back to
  righting it: its list. The inclining experiment reads GM = t / tan(list),
  which assumes GZ = GM sin φ and so is shown only for lists of 10° or less.
  The stability rules are checked with G on the centreline.
- The rules: the area under GZ up to 30° at least 0.055 m·rad, up to 40° at
  least 0.09 m·rad and from 30° to 40° at least 0.03 m·rad; GZ at least
  0.20 m at some heel of 30° or more; the largest GZ at 25° or more; and an
  initial GM of at least 0.15 m. The section has no openings, so the angle of
  flooding never cuts the areas short of 40°.
- GZ for G at height KG is KN − KG sin φ, where KN is GZ with G at the keel.
  KN is worked out every 0.25° whenever the hull or draft changes, so the
  rules are checked for any KG without floating the hull again. Areas use
  the trapezium rule on those samples; the heel of the largest GZ is refined
  by a parabola through the top three. The highest passing G is found by
  walking down from the deck a centimetre at a time, since the heel of the
  largest GZ need not fall steadily as G rises.
- Rolling: φ'' = −g GZ(φ) / k² − c φ', with radius of gyration k = 0.4 × beam
  (a common rule of thumb is 0.35 to 0.45) and linear damping c = 0.1 s⁻¹,
  stepped with fourth-order Runge-Kutta at 1/240 s. The ship is taken to rise
  and sink to its new waterline at once. Small rolls take T = 2π k / √(g GM).

## Tests

- Polygon area, centroid, rotation, clipping (including a U shape cut below
  its notch) and waterline crossings.
- The box barge's KB, BM and GM; the catamaran's BM from both hulls.
- Every hull displaces the same area at every heel; upright, B is under G at
  KB; GZ is odd in the heel and zero upside down.
- At small heels GZ = GM sin φ for every hull; a wall-sided box follows
  GZ = sin φ (GM + ½ BM tan² φ) until its deck edge goes under, and lolls
  at tan φ = √(−2 GM / BM) when GM is negative.
- A stiff ship has a peak and a vanishing angle; one with G at the deck has
  GZ negative everywhere.
- Rolling: the small-roll period with damping's correction; back upright
  from 20°; to the angle of loll on the side it was heeled; over and upside
  down past the vanishing angle; capsize from a nudge when top-heavy.
- The rules: GZ from KN matches floating the hull with G in place; the area
  to 30° of a wall-sided box matches the integral of its formula,
  GM (1 − cos φ) + ½ BM (sec φ + cos φ − 2); the peak is found between
  samples; a cargo ship loaded low passes and one with deck cargo fails; for
  every hull the highest passing G passes and a centimetre higher fails.
- G off the centreline: GZ grows by exactly t cos φ for every hull; the
  right-hand lever with G at t is the left-hand lever with G at −t; the list
  is where GZ is zero, mirrored when G moves the other way; a wall-sided box
  lists where tan φ (GM + ½ BM tan² φ) = t; GM read from a small list is
  within 1% of the GM from the hull; on the page the inclining experiment
  comes to rest at that list.
- Wording and units; every hull on the canvas at every draft, height of G and
  heel; the metacentre at a small heel matches GM; the curve stays inside its
  canvas.
- The page script against a stand-in for the browser: the opening state, a
  heel to the right reading as righting, hull defaults, each loading doing
  what its label says once let go, Stop and slider moves halting the roll,
  long frame gaps ignored, dragging the ship and picking on the curve.

## What it leaves out

Water coming in through the deck or hatches once they go under; the ship's
length, trim and the ends of the hull; liquids sloshing in tanks; waves and
wind, and so the rules' weather criterion; the added mass of the water that rolls with the hull; and damping that
grows with the roll.

## Files

- `src/geometry.js` polygon area, centroid, rotation and clipping
- `src/hulls.js` the four cross-sections
- `src/hydrostatics.js` the waterline, B, GZ, the upright figures and the curve
- `src/roll.js` the ship rolling after it is let go
- `src/criteria.js` KN, the stability rules and the highest passing G
- `src/draw.js` the ship in the water and the GZ curve
- `src/readout.js` units, labels and sentences
- `src/main.js` the page

## Licence

MIT. See [LICENSE](LICENSE).
