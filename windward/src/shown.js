// What the page may take from the polar it has on hand. `polar` is the entry
// polarFor() returned ({ craft, W, points, noGo, fresh }) or null before the
// first one; `state` is the boat's own steady state for the chosen craft and
// wind. A polar that is not fresh belongs to another craft or wind: it can be
// drawn with its own labels, but its no-go edge, the boat's dot on it and a
// race built from it would describe the wrong boat.
export function whatToShow(polar, state) {
  const fresh = polar !== null && polar.fresh === true;
  return {
    fresh,
    noGo: fresh ? polar.noGo : undefined,
    dotSpeed: fresh ? state.speed : null,
    raceReady: fresh,
  };
}
