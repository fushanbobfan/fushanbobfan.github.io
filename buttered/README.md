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

`src/fall.js` takes steps of 1/20000 s with the midpoint rule. The tests compare it with the formula above,
with the spin that energy gives a slice that cannot slide, and with conservation of energy without friction.

Left out: bouncing, air, the thickness of the slice and the weight of the butter.

## Files

- `src/fall.js`: tipping, sliding, flying and landing
- `src/draw.js`: the picture
- `src/readout.js`: the sentences
- `src/main.js`: the controls, `src/page.js`: canvas and playing

## Further reading

R. A. J. Matthews, "Tumbling toast, Murphy's Law and the fundamental constants", *European Journal of Physics*
16 (1995), 172-176. https://doi.org/10.1088/0143-0807/16/4/005

## License

MIT
