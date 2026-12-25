# comma

Why no piano is ever in tune. Twelve pure fifths ought to equal seven octaves
and miss by 23.5 cents, almost a quarter of the step between two keys. Every
tuning is a decision about which intervals give that up.

**Live demo:** https://fushanbobfan.github.io/comma/

No build step and no dependencies. The tunings, the drawing and the sentences
are plain ES modules covered by a Node test suite; `src/main.js` runs the page
and `src/sound.js` plays the notes.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Twelve steps that miss**: pure fifths stacked one at a time on a dial of the
  octave, and the gap left when the twelfth should be back at C. Play the climb,
  or the first and last C together.
- **Who puts up with it**: the circle of fifths in six tunings, with the error of
  every fifth on the ring and of every chord's major third on the discs. Click
  either to hear it.
- **Hear the difference**: any major chord, its third or its fifth, as tuned and
  pure, and a table of all twelve.
- **Why it throbs**: the overtones of two notes side by side, the pair that
  should fall together, and its loudness over two seconds. Hold the notes and
  slide them to pure.
- **The same three chords in every key**: how far from pure the major
  thirds of each key's home chord and its two neighbours are, and a four-chord cadence to hear in any key.
- **Share it out yourself**: set eleven fifths by hand and see what is left for
  the twelfth. The page's address holds the tuning.

## The arithmetic

A cent is 1/1200 of an octave: a ratio `r` is `1200 log2(r)` cents. A pure fifth
(3/2) is 701.955 and a pure major third (5/4) is 386.314.

- Twelve fifths less seven octaves is 23.460 cents, the Pythagorean comma.
- Four fifths less two octaves is a major third 21.506 cents too wide, the
  syntonic comma.

A tuning is stored as twelve numbers, how far each fifth falls short of pure, and
they always add up to the Pythagorean comma. The major third on a note is wide by
21.506 less what the four fifths above that note give up between them.

Every fifth is part of four major thirds, so the twelve thirds together are
12 × 21.506 − 4 × 23.460 cents wide. That is 13.7 each on average, whatever the
tuning.

| Tuning | Fifths that give way |
|---|---|
| Equal temperament | all twelve, 1/12 of the comma each |
| Pythagorean | G♯–E♭ takes all of it |
| Quarter-comma meantone | eleven by 1/4 syntonic comma; G♯–E♭ ends up 35.7 cents wide |
| Werckmeister III | C–G, G–D, D–A and B–F♯, 1/4 of the comma each |
| Kirnberger III | C–G, G–D, D–A and A–E by 1/4 syntonic comma, F♯–C♯ by the 2 cents left |
| Vallotti | F–C, C–G, G–D, D–A, A–E and E–B, 1/6 of the comma each |

The tests compare Werckmeister, Kirnberger and Vallotti with published tables of
cents. Vallotti is given in its usual modern form; he divided the syntonic comma.

The notes keep one name each, so the third above F♯ is called B♭ and not A♯.
On these keyboards they are the same key.

## Beats

In a ratio of `p` to `q`, overtone `p` of the lower note and overtone `q` of the
upper one coincide. Mistuned, they are `|p f1 - q f2|` Hz apart, and their sum
swells that many times a second. From middle C in equal temperament the fifth
beats 0.9 times a second and the major third 10.4 times. The picture shows only
the first such pair. The sound has ten overtones per note, each `1/n` as loud as
the note itself, so a major third has a second pair beating twice as fast, and a
fifth a third pair as well, three times as fast.

## Files

- `src/tuning.js`: the tunings, their pitches and their errors
- `src/wheel.js`: the dial and the circle of fifths
- `src/beats.js`: which overtones meet, and how fast they beat
- `src/scope.js`: the pictures of the overtones and the beat
- `src/keys.js`: a cadence in any key, and setting one fifth at the last one's cost
- `src/chart.js`: the columns for the twelve keys
- `src/link.js`: a tuning in the page's address
- `src/readout.js`: the sentences and the table
- `src/sound.js`: sustained tones with ten overtones
- `src/main.js`: the page

## License

MIT
