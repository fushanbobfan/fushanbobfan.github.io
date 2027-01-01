# buttered

Why toast lands butter side down. Let a slice tip over the edge of a table and see how far it turns
before it meets the floor.

**Live demo:** https://fushanbobfan.github.io/buttered/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **The fall**, drawn every 40 ms, slowed down or at its real pace, with a dial for the turn.
- **Sliders** for the height of the table, the overhang, a push, the length of the slice and friction.
- **A map** of every fall: the height of the table against the overhang, the push or the length of the slice.
  Pick a spot to see that fall, and read below it where the butter stays up.
- **Two hundred slices** knocked off at random, with the share that lands on its butter at every height.

## On the edge

The slice is a thin stiff plate of length `2a`. With its middle a distance `s` past the edge and tipped by
`θ`, three equations hold, per kilogram, with `N` the push of the edge and `F` its friction:

```
s'' - s θ'^2        = g sin θ - F
s θ'' + 2 s' θ'     = g cos θ - N
(a^2 / 3) θ''       = N s
```

At first friction holds the slice and only `θ` changes. It gives out when `tan θ = μ / (1 + 9 s²/a²)`. From
then on `F = μN` and the slice slides, until its end passes the edge or the edge no longer pushes. In the air
the spin stays as it is. The side that counts is the one that faces down when the first edge meets the floor.

`src/fall.js` takes steps of 1/2500 s with the midpoint rule, and a shorter one up to the moment when friction or the edge lets go. The tests compare it with the formula above,
with the spin that energy gives a slice that cannot slide, and with conservation of energy without friction.

## Two hundred breakfasts

`src/breakfasts.js` draws the overhang (1% to 40% of the length), the push (up to the hardest one set) and friction (0.15 to
0.5) at random, each evenly, and counts how many slices land on their butter from every height. These ranges are a
choice, not a measurement of real breakfasts. For 10 cm slices 75 cm up, the mean of five draws is:

| Hardest push | Butter down |
|---|---|
| none | 51% |
| 50 cm/s | 86% |
| 2 m/s | 30% |

## The map

What happens on the edge does not depend on the height of the table, so one fall serves a whole column: each floor is
met when the lowest edge of the slice first gets that deep. `src/map.js` also finds where the side changes along
the line at the chosen height, by halving the gap between two neighbouring columns. For a 10 cm slice let go 75 cm up
with friction 0.25, the butter stays up with

- its middle 0.95 to 2.63 cm past the edge, or
- a push of at least 90 cm/s with the middle 0.5 cm out.

Left out: bouncing, air, the thickness of the slice and the weight of the butter.

## Files

- `src/fall.js`: tipping, sliding, flying and landing
- `src/map.js`: landings for every height at once, `src/chart.js`: their picture
- `src/breakfasts.js`: two hundred random falls, `src/table.js`: their picture
- `src/draw.js`: the kitchen
- `src/readout.js`: the sentences
- `src/main.js`: the controls, `src/page.js`: canvas and playing

## Further reading

R. A. J. Matthews, "Tumbling toast, Murphy's Law and the fundamental constants", *European Journal of Physics*
16 (1995), 172-176. https://doi.org/10.1088/0143-0807/16/4/005

## License

MIT
