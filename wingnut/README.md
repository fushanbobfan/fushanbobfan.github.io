# wingnut

Why a tossed tennis racket turns over. Spin a racket about its handle, or end
over end about the axis through its face, and the spin holds. Spin it about
the third axis, across the head in its plane, and it turns half over on its
own while it flies, and keeps doing so. Every body with three different
moments of inertia behaves this way: spins about the axes of largest and
smallest moment are steady, the spin about the middle axis is not. This is
the intermediate axis theorem, also called the tennis racket theorem; in 1985
Vladimir Dzhanibekov saw a wing nut spinning free aboard Salyut 7 flip back
and forth in the same way.

**Live demo:** https://fushanbobfan.github.io/wingnut/

No build step and no dependencies. The bodies, the motion and the sentences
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

- **Controls** for the body (tennis racket, phone, book, T-handle, wing
  nut), which of its three axes to spin it about, how far the spin is tilted
  off that axis at the start (0.01° to 63°, on a log scale), how fast it
  spins (1 to 8 turns a second) and how fast to show it (full speed down to a
  tenth), and an energy loss inside the body (0 to 0.3 per second), which
  can be turned up or down while it spins. Seven set-ups to try, from the
  racket's middle axis to a spin about a steady axis tilted so far that it
  tumbles anyway, and a steady spin losing energy.
- **The body floating in space**, its angular momentum (fixed, pointing up),
  its angular velocity (the axis it turns about at this instant) and the axis
  it was spun about, with a bead on the end that started on top. Drag the
  picture, or use the arrow keys, to look from another side or from above or
  below; the space bar pauses.
- **The spin about each of the body's own axes**, as a share of the launch
  spin, over the last eight seconds. On the middle axis it sits near +100%,
  swings to −100% and back: each swing is the body turning over.
- **The momentum sphere**: the directions the angular momentum can take as
  seen from the body, the loops energy holds it to, the separatrix through
  both ends of the middle axis, and the path it is following now. Click a
  point of the sphere to toss the body with its angular momentum there;
  drag it, or use the arrow keys, to turn it, and press Enter to toss from
  the point facing you. A new spin rate, or "Toss it again", keeps the
  picked direction; changing the body, the axis or the tilt goes back to
  the controls.
- **What it does**: whether the spin holds, which loop the angular momentum
  follows, how fast a growing tilt doubles
  or how often a steady one circles the axis, how often the body turns over, the flips counted so far against
  that prediction, and how well energy and angular momentum are held.

If the system asks for reduced motion, the page opens paused.

## How it works

Each body is built from uniform rectangular blocks (the racket's head frame
is 32 short blocks round an ellipse, its strings a light elliptical sheet).
The page adds up their masses, finds the centre of mass, sums each block's
inertia tensor about it with the parallel-axis theorem, and diagonalises the
result with Jacobi rotations. The eigenvalues are the principal moments
I₁ < I₂ < I₃ and the eigenvectors the body's principal axes, named after the
direction of the body each lies along.

With no torque, the angular velocity ω in the body's own frame obeys Euler's
equations

    I₁ ω₁′ = (I₂ − I₃) ω₂ ω₃
    I₂ ω₂′ = (I₃ − I₁) ω₃ ω₁
    I₃ ω₃′ = (I₁ − I₂) ω₁ ω₂

and the body's orientation, a unit quaternion q, turns as q′ = ½ q ⊗ (0, ω).
The page steps both together with fourth-order Runge–Kutta at no more than
0.5 ms of spin time per step. It launches the body with its angular momentum
pointing straight up and its spin tilted off the chosen axis by the set angle,
split equally toward the other two axes.

**Why the middle axis.** Spin at rate Ω about axis 2 and tip it slightly. To
first order, ω₁ and ω₃ obey

    ω₁″ = Ω² (I₂ − I₁)(I₃ − I₂) / (I₁ I₃) · ω₁

and the same for ω₃. Both brackets are positive, so a small tilt has a part
that grows like e^(λt) with λ = Ω √((I₂ − I₁)(I₃ − I₂) / (I₁ I₃)), and a part
that dies away like e^(−λt). A tilt split evenly toward both other axes first
shrinks while the dying part fades (on the racket, to about a third of its
size), then doubles every ln 2 / λ.
About axis 1 or 3 the same bracket product is negative and the tilt only
circles round the axis, once per period T below. For a small tilt about
axis a, T tends to 2π / ν with ν² = Ω² (Iₐ − I_b)(Iₐ − I_c) / (I_b I_c), b and
c being the other two axes; a large tilt circles more slowly.

**How often it turns over.** Energy E and the size of the angular momentum M
are both conserved, and the exact motion is given by Jacobi elliptic
functions (Landau and Lifshitz, *Mechanics*, §37). With
M² > 2E I₂ (the spin circling axis 3; otherwise swap I₁ and I₃),

    s² = (I₃ − I₂)(M² − 2E I₁) / (I₁ I₂ I₃)
    k² = (I₂ − I₁)(2E I₃ − M²) / ((I₃ − I₂)(M² − 2E I₁))

and ω returns to where it started after T = 4K(k)/s, where K is the complete
elliptic integral of the first kind, computed with the arithmetic–geometric
mean. A spin started near the middle axis has k close to 1: ω₂ stays near its
full value for a long time, then changes sign quickly, so the body turns over
twice each period, every T/2. The page counts every change of sign of the
spin along the chosen axis and sets the mean gap beside T/2.

A smaller tilt gives a longer wait, roughly in proportion to the logarithm of
one over the tilt; a faster spin shortens the wait in proportion. Tip a spin
about a steady axis far enough and M² crosses 2E I₂: the path of ω no longer
circles that axis, and the body tumbles even there.

## The momentum sphere

In the body's frame the angular momentum L = (I₁ω₁, I₂ω₂, I₃ω₃) keeps its
length, so its direction u stays on the unit sphere, and the energy

    2E / |L|² = u₁²/I₁ + u₂²/I₂ + u₃²/I₃

stays fixed too, so u stays on one level curve of that function: a polhode.
Levels between 1/I₃ and 1/I₂ give loops round the ends of the axis of
largest moment, levels between 1/I₂ and 1/I₁ loops round the ends of the
axis of smallest moment, and the level 1/I₂ itself is the separatrix. On it
u₁² (1/I₁ − 1/I₂) = u₃² (1/I₂ − 1/I₃), so u₁ = ±c u₃ with c fixed: two great
circles, in planes through the middle axis, crossing at both of its ends. The
ends of the outer axes are the bottoms and tops of the energy on the sphere,
and the ends of the middle axis are its saddle points, which is the whole
theorem in one picture. A start near the middle axis sits just inside one of
the four regions the separatrix cuts out, so its loop runs out beside the
separatrix to the far end of the middle axis and back, and the body flips
twice for each turn of the loop.

The page draws each loop by sweeping the angle φ round the axis it circles:
with a and b the other two axes, the distance r from that axis satisfies

    r² = (h − 1/Iₖ) / (cos²φ / Iₐ + sin²φ / I_b − 1/Iₖ)

for level h and circled axis k. Five levels on each side are spaced evenly in
angle from each outer axis toward the middle one. A click on the sphere is
turned back into the point of the near hemisphere under the pointer; the
body is then launched with its angular momentum along that direction and its
angular velocity I⁻¹L scaled to the set spin, and the page reports the
nearest principal axis of that angular velocity and the angle from it. A
start exactly on the middle axis would in theory never turn over, and one
exactly on the separatrix at most once before creeping toward an end of the
middle axis for ever; for these the page says so rather than giving a time
between flips.

## Losing energy

A rigid body cannot lose energy on its own, but a real one flexes, sloshes
or rattles inside, and that drains spin energy into heat while the angular
momentum, which only an outside torque can change, stays the same. For a
fixed angular momentum the spin about the axis of largest moment has the
least energy, |L|² / 2I₃, so a draining body ends up there from any start
except a spin exactly about one of the other two axes, where nothing tips it
off: even a spin about the axis of smallest moment, steady when nothing
drains it, wanders off once it is tilted at all. Explorer 1, the first American satellite,
was launched in 1958 spinning about its long axis, the axis of smallest
moment; its flexible whip antennas drained energy and it was soon in a flat
spin, turning end over end.

The page models the drain at rate γ (the energy loss slider) by adding to
Euler's equations, in the body frame,

    D = −γ I₂ (ω − (L·ω / |L|²) L)

which is square to L, so |L| stays the same, and points down the energy's
slope over the momentum sphere, so ω·D ≤ 0 and the energy only falls. To
keep L fixed in space the body turns a little against it at
η = −(L × D) / |L|² on top of ω. With the drain on, the momentum sphere draws
the last minute of the path, the readouts describe the motion as it is now
rather than predicting a period, and the page reports how much of the
starting energy is left. Turned back to zero, the drain stops and the body
keeps the energy it has left. The page says flipping has stopped once the
loop the momentum now follows never carries 30% of the spin onto the launch
axis, the same swing the flip count asks for, and warns of one last flip
when such a swing is already under way. A test drains racket spins from
three starts and finds no flip after the page says they have stopped. A flip is counted only when the spin along the
launch axis has swung through zero after reaching at least 30% of the whole
spin, so a small wobble about another axis is not counted.

## Drawing

The body is drawn as flat faces, painted from back to front. Where two faces
overlap on the screen, the page clips one to the other, finds the middle of
the overlap and paints last the face nearer the camera there; faces that do
not overlap keep the order of their mean depth. The bodies are built from
blocks that touch without passing into one another, and for the wing nut,
T-handle, phone and book the tests find the nearest face painted last at
every sampled pixel. Three or more faces can still, rarely, overlap in a
cycle that no back-to-front order satisfies; the page then paints the
farthest of them first. The racket's frame segments meet at slight angles,
and there about one pixel in six hundred of the frame can be drawn from the
wrong segment.

## Checks

The test suite checks, among other things:

- a block's mass and moments match the textbook formulas, two blocks apart
  add the parallel-axis terms, turning a block keeps its trace and its moment
  about the turning axis, and an elliptical plate has the closed-form moments;
- the Jacobi eigen-solver diagonalises a general symmetric matrix into a
  right-handed frame, and every body, turned into its principal frame, has a
  diagonal tensor with three moments at least 2% apart;
- the racket's smallest moment is along its handle and its largest through
  its face;
- quaternion rotations and the shortest-turn quaternion are right, and a spin
  exactly about any principal axis stays put;
- over 20 seconds and several flips of a racket, energy holds to one part in
  10⁸ and angular momentum in space to one part in 10⁷;
- a small tilt about the middle axis grows at the predicted rate λ, and tilts
  about the other two axes stay under twice their size;
- K matches tabulated values, and for every body at tilts of 0.5° and 5° the
  simulated gap between flips matches T/2 to two parts in ten thousand;
- near the steady axes the exact period tends to that of the small circling;
- the energy drain is square to L, never raises the energy, and is undone
  in space by the extra turn; draining racket, phone and book spins, started
  near the smallest or the middle axis, end within 2.6° of the axis of
  largest moment with energy |L|² / 2I₃ and L unchanged to one part in 10⁸,
  and a spin about the largest axis only settles;
- small wobbles across zero are not counted as flips, and the page's
  draining preset ends turning about the axis of largest moment with no
  further flips counted;
- every polhode point is a unit vector on its level, the separatrix reaches
  both ends of the middle axis, and a running spin keeps its momentum
  direction on one level to one part in 10⁸;
- a launch from a picked direction puts the angular momentum straight up
  along it, and picking a screen point finds the sphere point drawn there,
  also through a border on a canvas drawn smaller than its pixel size;
- each separatrix loop reaches both ends of the middle axis, and every other
  loop is closed and circles its own end of its axis;
- where two faces overlap, the one nearer the camera inside the overlap is
  painted last even when its mean depth is farther, and for the wing nut,
  T-handle, phone and book in random orientations the face painted last at
  each sampled pixel is the nearest one there;
- a steady spin tilted 40° circles its axis at the rate of the exact period,
  not the small-tilt rate;
- the page opens on the racket, counts flips at the predicted gap, keeps the
  racket steady about its handle, sends a T-handle tilted 40° off its stem
  past the edge, lengthens the wait as the tilt shrinks and halves it when
  the spin doubles, and pauses, resumes and turns the camera from the mouse and the keyboard;
  a click near the end of the middle axis on the sphere starts a flipping
  spin whose flips come as predicted, while a drag only turns the sphere.

## License

MIT
