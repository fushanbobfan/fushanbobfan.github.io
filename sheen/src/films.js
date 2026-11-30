// The three films on the page: what lies above and below, and the film's
// usual refractive index.

export const FILMS = Object.freeze({
  soap: Object.freeze({ above: 1, film: 1.33, below: 1 }),
  oil: Object.freeze({ above: 1, film: 1.47, below: 1.33 }),
  coating: Object.freeze({ above: 1, film: 1.38, below: 1.52 }),
});

// The film of a kind with its index set to n.
export function filmOf(kind, n) {
  const f = FILMS[kind];
  if (!f) throw new RangeError(`unknown film ${kind}`);
  return { above: f.above, film: n, below: f.below };
}
