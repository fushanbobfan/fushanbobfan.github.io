# sheen

Why soap films are coloured. A soap film is clear, but light reflects from
both its faces, and the two reflections meet again. For some colours their
waves line up and add; for others they cancel. Which ones depends on the
film's thickness, a few hundred nanometres, so a film of uneven thickness
shows bands of colour.

This page works out the colour of a film of any thickness from the Fresnel
equations and the colour matching functions of the eye, and shows the
reflectance spectrum behind it.

**Live demo:** https://fushanbobfan.github.io/sheen/

No build step and no dependencies. The optics, the colour science and the
wording are plain ES modules covered by a Node test suite; only `src/main.js`
touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the kind of film (a soap film in air, oil on water, or a
  coating on a glass lens), its thickness (0 to 3000 nm), the viewing angle
  (straight on to 70°) and the film's refractive index (1.25 to 1.60; soapy
  water is about 1.33; each kind starts at its usual index), with jumps to seven thicknesses of a soap film seen
  straight on, from the black film to a washed-out one.
- **Colour against thickness**: the colour of the film at every thickness from
  0 to 1500 nm; a thicker film is marked by a pointer at its right end.
  Click or drag on it to pick a thickness.
- **The reason in words**: how far the light off the back face falls behind
  the light off the front, and which colours cancel and which add.
- **The film's colour** as a swatch and an sRGB value, with that lag (the
  optical path difference 2 n d cos θ₁) and the most the film can reflect at
  any thickness.
- **The reflectance spectrum**: the share of the light reflected at each
  wavelength, with the colours where the two reflections are opposite and
  those where they are in step marked.
- **Oil on water and a coated lens**: why oil colours are paler, and why a
  quarter-wave magnesium fluoride coating gives a lens its purple glint.
- **A film draining in a frame**: an upright soap film whose colour bands
  slide down and spread as it thins, until black film spreads from the top.
  A slider sets how fast it drains, a time-lapse plays it, and pointing at
  the film sends the thickness at that height to the strip and spectrum,
  following it while the film plays (and switching the strip back to a soap
  film). Readouts give the film's age, the
  thickness at its foot and how far down the black film reaches.

## The model

- The film has index n between two media (air on both sides for a soap film).
  Each face reflects a share of the light given by the Fresnel equations, for
  the s and p polarizations separately. Light that enters the film bounces back
  and forth; adding every bounce gives the Airy formula
  R = (r₀₁² + r₁₂² + 2 r₀₁ r₁₂ cos φ) / (1 + r₀₁² r₁₂² + 2 r₀₁ r₁₂ cos φ),
  with the round-trip phase φ = 4π n d cos θ₁ / λ, where d is the thickness and
  θ₁ the angle of the ray inside the film. Unpolarized light gets the mean of
  the s and p reflectances.
- For a soap film in air r₁₂ = −r₀₁: one reflection is turned over and the
  other is not. A film much thinner than a wave reflects almost nothing, and
  wavelengths λ = 2 n d cos θ₁ / m, for whole m, are cancelled exactly. At
  normal incidence the most a soap film can reflect is about 7.7%. When the
  media on the two sides differ, the two reflections are unequal and the
  darkest wavelengths still reflect a little; the most the film can reflect
  is then found by searching the round-trip phase, since the s and p
  polarizations need not peak together.
- Colour: the reflectance at every wavelength from 380 to 780 nm in 1 nm steps
  is weighed by the CIE 1931 colour matching functions, using the fit of
  Wyman, Sloan and Shirley (2013), under white light of equal energy at every
  wavelength. The result goes to linear sRGB, each channel divided by what a
  perfect white reflector gives, so white paper is white on screen.
- Exposure: a film reflects only a few percent of the light, so the colour is
  brightened until the brightest reflection the film can give at any
  thickness would be the display's white. A film several micrometres thick
  then shows as the pale grey it is, about half that brightness.
- The three films: a soap film (index 1.33) with air on both sides; oil
  (1.47) on water (1.33); and a magnesium fluoride coating (1.38) on glass
  (1.52). Oil turns over its front reflection only, as a soap film does, but
  its back reflection is weak; the coating turns over both, so at zero
  thickness it shows bare glass. A quarter-wave coating, 100 nm, reflects
  1.3% of 550 nm light where bare glass reflects 4.3%.
- Draining: liquid flowing down between two faces that do not slip carries
  q = ρ g h³ / (12 μ) per unit width. With mass conservation
  ∂h/∂t + ∂q/∂z = 0 and z measured down from the top, the film has the
  similarity solution h = 2 √(μ z / (ρ g t)). For water in a 5 cm frame the
  foot would still be 2.4 µm thick after an hour; real films drain faster, by an amount
  that depends on the soap, so the page keeps the shape h ∝ √(z / t) and sets
  the rate by the time τ for the foot to thin to 500 nm:
  h = 500 nm · √((z / Z) (τ / t)), with Z the frame's height.
- Where that profile falls below 30 nm the film is black film, 8 nm thick (a
  real black film is a few nanometres: two layers of soap molecules with
  almost no water between). Its edge moves down in proportion to time.
- A run starts when the foot is 3 µm thick and stops when the black film is
  three quarters of the way down. The film thins ever more slowly, so the
  time-lapse multiplies the film's age by the same factor each second; a gap
  between frames longer than half a second pauses it.
- Thin-film colours are often more saturated than a screen can show. A colour
  out of range is moved towards the grey of the same luminance only as far as
  needed.

## Tests

- Fresnel coefficients at normal incidence, energy conservation at an
  interface for s and p at four angles, and no p reflection at Brewster's
  angle.
- The Airy formula equals the sum of 60 bounces worked out one by one.
- A film of zero thickness reflects nothing; a very thin one reflects as the
  square of its thickness; the film is exactly dark at the wavelengths it
  should cancel and at its peak where it should add; tilting moves the dark
  wavelengths by the cosine of the angle inside.
- The colour matching fit peaks at 1 near 555 nm and has the CIE areas;
  equal-energy white comes out white and narrow bands come out the right hue.
- The gamut step keeps luminance and stays in range.
- A soap film runs through Newton's sequence: black at 10 nm, white at 100,
  yellow at 150, purple at 207, blue at 250 and green at 500, and a 5 µm film
  is a neutral grey at half brightness.
- The draining profile satisfies the drainage equation (by finite
  differences) and has the water solution's ratios at any two heights and
  times; the black film edge sits where the profile meets 30 nm and moves in
  proportion to time; a band of one thickness moves down in proportion to
  time; a run starts at a 3 µm foot, multiplies its time steadily, ignores
  long gaps, stops at three quarters black and keeps its stage when the
  rate changes.
- Oil on water leaves the water's own reflection where there is no oil and
  peaks below a soap film; the quarter-wave coating matches the textbook
  formula ((n₀n₂ − n₁²) / (n₀n₂ + n₁²))² and glints purple.
- The page script runs against a small stand-in for the browser: every
  colour jump shows the colour of a soap film seen straight on, whatever was
  set before; choosing a film sets its index and the sentence; the strip
  answers only the main button; the probe reads the soap film's foot at
  3000 nm and lets go beside the film; playback follows the probed height,
  ignores long gaps and holds on Pause; quick pause and resume leave one
  animation loop; a run ends three quarters black; a new rate keeps the
  film's stage.
- The colour table, the strip's and frame's coordinates, the tick spacing,
  durations and the sentences shown.

## What it leaves out

Dispersion (the film's index is the same at every wavelength); the colour of
real daylight or lamps, which is not equal-energy; light that reaches the
film from behind; the soap molecules' own layers at the faces; the swirls and thinner patches
that rise through a real draining film; and the film's evaporation.

## Files

- `src/optics.js` Fresnel coefficients, the Airy reflectance and the dark and
  bright wavelengths
- `src/colour.js` colour matching, sRGB, exposure and the colour table
- `src/films.js` the three kinds of film
- `src/drain.js` the draining film and its time-lapse
- `src/draw.js` the colour strip and the spectrum chart
- `src/frame.js` the film in its frame
- `src/readout.js` labels and the sentence under the strip
- `src/main.js` the page

## Licence

MIT. See [LICENSE](LICENSE).
