# askance

Pictures that make sense from one place only. Draw something, see the smear it becomes on a sheet
of paper, and watch a round mirror standing on the sheet turn the smear back into your drawing.

**Live demo:** https://fushanbobfan.github.io/askance/

No build step and no dependencies.

## Quick start

Open the folder through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **The picture**, to draw on in five colours, or to fill with a cat, some words, a grid or a
  parcel.
- **The view**: the sheet with the mirror on it, from wherever you stand. Drag to walk around,
  or use the sliders for the angle, the distance and the height of your eye.
- **The mirror**, from 3 cm across to the 6.6 cm of a drinks can.
- **The sheet from above**, with the path that light takes from one spot on the paper to an
  eye in the right place.
- **The same picture without a mirror**, stretched out flat so that from one place it seems to
  stand upright on the desk. Choose how low the eye is that it is drawn for, and cut the paper away.
- **Both drawings to print** at true size on A4 or Letter paper, or to save as SVG.

## How the smear is made

The picture should seem to stand upright inside the mirror, across its axis. For each point of
it, follow the line of sight from the eye until it meets the mirror. The normal of an upright
cylinder is horizontal, so the line keeps its slope and only its direction seen from above turns.
Where it comes down on the paper, the point belongs. `src/shapes.js` cuts every outline into
steps of a fiftieth of the picture's width, and each corner is sent that way.

The eye is meant to be 40 cm away from the axis and 40 cm above the paper. On the paper the top
edge of the picture becomes about eight times as long as it looks.

Without a mirror there is less to do. For an eye at height `h`, a spot at height `z` of a standing
card hides the desk `d * z / (h - z)` behind the card, where `d` is how far the eye is in front of it
(`src/slant.js`). A card 10.7 cm tall drawn for an eye 25 cm up and 50 cm away is 37 cm long.

## How the view is made

`src/view.js` follows a line of sight for every pixel and looks up the colour of the sheet where
the line ends. It uses none of the above, only the sheet, so it also shows what goes wrong from
any other place. In the mirror the smear is squeezed together, so pixels there take the average of
several lines.

## Files

- `src/optics.js`: the path of light
- `src/slant.js`: the picture without a mirror
- `src/shapes.js`: pictures and strokes as outlines
- `src/draw.js`: the picture and the sheet
- `src/print.js`: the pages to print
- `src/view.js`: the view
- `src/readout.js`: the sentences
- `src/main.js`: the picture and the mirror, `src/floor.js`: the desk, `src/page.js`: what they share

## License

MIT
