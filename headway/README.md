# headway

Why buses come in pairs. A bus that falls a little behind finds more people at
the next stop, since they have had longer to gather, and letting them on puts
it further behind. The bus after it finds fewer people and gains on it. Small
delays grow until the two run nose to tail, however carefully they were spaced
when they set out.

**Live demo:** https://fushanbobfan.github.io/headway/

No build step and no dependencies. The buses, the passengers, the drawing and
the sentences are plain ES modules covered by a Node test suite; only
`src/main.js` touches the page.

## Quick start

Open `index.html` through any static server, or run:

```bash
npm run serve
# then visit http://localhost:8080
```

Run the tests with `npm test` (Node 20 or later).

## What is on the page

- **Controls** for the number of buses (2 to 6), how often people turn up at
  each stop, how long one person takes to board, whether people come at random
  or like clockwork, and how fast to show it. Six set-ups to try.
- **The loop from above**, with a dot for everyone waiting and, on each bus,
  its number and how many people it carries. Click a bus, or pick it in the
  controls, to hold it up for a minute.
- **Where every bus has been** over the last two hours: time to the right,
  place on the loop upwards, one line for each bus. Bunches show as lines that
  close up and run on together.
- **The gap you turn up in**: the wait at one stop against the moment of
  turning up, a sawtooth with one tooth for each gap between buses, and a dot
  for every passenger; the average wait beside half the average gap.
- **Making early buses wait**: hold buses back at one, two, four or all twelve
  stops until a chosen share of the timetable's gap has passed. The rule can be
  brought in, changed or dropped while the buses run. A table sets the average
  wait and ride beside those of the same day with nobody held.
- **The numbers**: the timetable's gap, the shortest and longest gaps over the
  last lap, the emptiest and fullest bus, and how fast a delay grows.

## The model

Twelve stops on a one-way loop, 150 s of driving between neighbours. At every
stop each bus spends 8 s on its doors, lets people off at no extra cost, then
takes people on one at a time until nobody is waiting or 80 are on board.
Rides last one to six stops, evenly spread. Buses at the same stop share the
people there and may leave in either order.

Let `k` be the number of people who turn up at a stop in the time one person
takes to board. A bus that arrives `d` late finds `d` more seconds' worth of
people, and more come while those board, so it leaves `d / (1 - k)` late. The
delay is multiplied by `1 / (1 - k)` at each stop. With one person every 50 s
and 5 s to board, `k` is 0.1 and the delay doubles about every 6.6 stops,
until a bus fills up or is caught. G. F. Newell and R. B. Potts described this
in *Maintaining a bus schedule* (1964).

Even spacing is a balance point. The clockwork setting trims the driving time
so that a whole number of people comes in each gap; undisturbed, the buses
then keep their spacing for good, and one held-up bus is enough to break it.
With people coming at random (a Poisson stream at each stop) nobody has to be
held up.

Someone who turns up at any moment lands in a gap with a chance in proportion
to its length `g`, and waits half of it on average, so the mean wait is
`sum(g²) / (2 sum(g))`. For even gaps that is half the gap. For the ordinary
morning's setting it grows to about three times half the timetable's gap after
four hours and four times after eight, while the average gap ends up where it
started. The measured waits also count the doors and
the queue, and next to nothing for anyone who comes while a bus is still
taking people on.

The holding rule looks at when the last bus left a control stop. A bus that is
ready sooner than the chosen share of the gap after that stands with its doors
open, and people who turn up meanwhile get on. Holding can only slow a bus
down, so laps get longer and so do rides. In the ordinary morning's setting,
waiting for the full gap at four stops or more saves several times that in
waits once the buses left alone have bunched. A weak rule, such as half the gap
at one stop, can cost more than it saves, and so can the first hour or two after
the rule is brought in to pull a bunch apart. A second run with the same passengers and no rule goes on
beside the one on the page for the comparison.

When far more people turn up than the buses have room for, nearly every bus
runs full, so calls take about equal time and the buses can stay spaced while
the queues grow. Just over the limit they still bunch.

## Files

- `src/riders.js`: seeded streams of people for each stop
- `src/timetable.js`: the even service and the growth of a delay
- `src/waits.js`: the waits measured and predicted from the gaps
- `src/route.js`: the buses and the holding rule, run from event to event
- `src/draw.js`: the loop and the time-distance diagram
- `src/readout.js`: the sentences and numbers
- `src/main.js`: the page

## License

MIT
