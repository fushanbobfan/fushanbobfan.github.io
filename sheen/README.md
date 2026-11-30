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

- **Controls** for the film's thickness (0 to 1500 nm), the viewing angle
  (straight on to 70°) and the film's refractive index (1.25 to 1.60; soapy
  water is about 1.33), with jumps to seven thicknesses of a soap film seen
  straight on, from the black film to a washed-out one.
- **Colour against thickness**: the colour of the film at every thickness from
  0 to 1500 nm. Click or drag on it to pick a thickness.
- **The reason in words**: how far the light off the back face falls behind
  the light off the front, and which colours cancel and which add.
- **The film's colour** as a swatch and an sRGB value, with that lag (the
  optical path difference 2 n d cos θ₁) and the most the film can reflect at
  any thickness.
- **The reflectance spectrum**: the share of the light reflected at each
  wavelength, with the colours where the two reflections are opposite and
  those where they are in step marked.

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
- The colour table, the strip's coordinates, the tick spacing and the
  sentences shown.

## What it leaves out

Dispersion (the film's index is the same at every wavelength); the colour of
real daylight or lamps, which is not equal-energy; light that reaches the
film from behind; and the soap molecules' own layers at the faces.

## Files

- `src/optics.js` Fresnel coefficients, the Airy reflectance and the dark and
  bright wavelengths
- `src/colour.js` colour matching, sRGB, exposure and the colour table
- `src/draw.js` the colour strip and the spectrum chart
- `src/readout.js` labels and the sentence under the strip
- `src/main.js` the page

## Licence

MIT. See [LICENSE](LICENSE).
