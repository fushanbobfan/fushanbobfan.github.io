// Numbers and sentences shown on the page.

const DEG = Math.PI / 180;
// Sea water, tonnes per cubic metre, and g.
export const RHO = 1.025;
const G = 9.81;

const minus = (s) => s.replace('-', '−');

export function metres(x, digits = 2) {
  const v = Math.abs(x) < 0.5 * 10 ** -digits ? 0 : x;
  return minus(`${v.toFixed(digits)} m`);
}

export function degrees(d, digits = 0) {
  const v = Math.abs(d) < 0.5 * 10 ** -digits ? 0 : d;
  return minus(`${v.toFixed(digits)}°`);
}

export function seconds(t) {
  return t === null ? 'none: it does not roll back' : `${t.toFixed(1)} s`;
}

// Tonnes per metre of the ship's length.
export function displacement(area) {
  return `${(RHO * area).toFixed(1)} t per metre`;
}

// Righting moment per metre of length, in kilonewton metres.
export function rightingMoment(area, gz) {
  return RHO * G * area * gz;
}

export function moment(area, gz) {
  const m = rightingMoment(area, gz);
  return minus(`${Math.abs(m) < 0.5 ? '0' : m.toFixed(0)} kN·m per metre`);
}

// Which side of the ship is down at heel phi (radians): a positive heel puts
// the left side down.
export function lowSide(phi) {
  return phi > 0 ? 'left' : 'right';
}

export function heelLabel(phi) {
  const d = Math.abs(phi / DEG);
  if (d < 0.25) return 'upright';
  if (d > 179.75) return 'upside down';
  return `heeled ${degrees(d)} to the ${lowSide(phi)}`;
}

// `gz` is the righting lever, positive when it turns the ship back.
export function leverLabel(gz) {
  if (Math.abs(gz) <= 0.02) return '';
  return gz > 0 ? `righting lever GZ ${metres(gz)}` : `capsizing lever ${metres(-gz)}`;
}

// The sentence under the controls: what B has done and what the pair of
// forces does about it. `gz` is the righting lever: positive when the pair
// turns the ship back towards upright, whichever side it is heeled to.
// `bAbove` says whether B is above G, as it is in a ship floating deep with
// its weight low down.
export function story({ phi, gz, gm, area, bAbove = false, tcg = 0 }) {
  const d = Math.abs(phi / DEG);
  const inLine = bAbove ? 'straight above' : 'straight below';
  if (d < 0.25 && Math.abs(tcg) >= 0.005) {
    const side = tcg > 0 ? 'right' : 'left';
    return `Upright, G sits ${metres(Math.abs(tcg))} to the ${side} of the centreline, so it is no longer over B: weight and buoyancy together heel the ship to the ${side}. Let go to see the list it takes.`;
  }
  if (d < 0.25) {
    if (gm > 0.005) {
      return `Upright, the centre of buoyancy B is ${inLine} the centre of gravity G, so buoyancy and weight pull along one line. Heel the ship and watch B move towards the side that goes down.`;
    }
    return `Upright, B is ${inLine} G, but GM is ${metres(gm)}: B moves too little as the ship heels, so the slightest lean grows. Let go from a small heel to see where it ends up.`;
  }
  if (d > 179.75 && Math.abs(tcg) < 0.005) {
    return `Upside down, B is again ${inLine} G. Many hulls float steadily this way up.`;
  }
  const side = lowSide(phi);
  const high = side === 'left' ? 'right' : 'left';
  if (d > 90) {
    const past = `Heeled ${degrees(d)}, the ship is past lying on its side.`;
    if (gz > 0.005) {
      return `${past} Even so, B is ${metres(gz)} to the ${side} of G, and the pair still turns it back towards upright with ${moment(area, gz)} of length.`;
    }
    if (gz < -0.005) {
      return `${past} B is ${metres(-gz)} to the ${high} of G, so buoyancy and weight together roll it on towards upside down.`;
    }
    return `${past} B is right under G, so it balances here for a moment.`;
  }
  const opening = `Heeled ${degrees(d)}, the hull pushes more water aside on the ${side} and lifts out on the ${high}, so the centre of buoyancy B has moved to the ${side}.`;
  if (gz > 0.005) {
    return `${opening} Buoyancy pushes up through B, ${metres(gz)} to the ${side} of G, while weight pulls down through G: the pair turns the ship back upright with ${moment(area, gz)} of length.`;
  }
  if (gz < -0.005) {
    return `${opening} But B is still ${metres(-gz)} to the ${high} of G, on the high side, so buoyancy and weight together heel the ship further over.`;
  }
  return `${opening} B is right under G, so the ship balances here: let go and it stays, or moves off if this balance is unsteady.`;
}

// What the ship did after it was let go.
export function outcome(phi, features, tcg = 0) {
  const d = Math.abs(phi / DEG);
  if (d < 0.25) return 'It rolled back and forth and came to rest upright.';
  if (d > 179.75) return 'It went over and came to rest upside down.';
  if (Math.abs(tcg) >= 0.005 && d < 90) {
    return `It came to rest listing ${degrees(d, 1)} to the ${lowSide(phi)}, where B has moved out far enough to sit under G again.`;
  }
  if (Math.abs(tcg) >= 0.005) {
    return `It went over and came to rest heeled ${degrees(d)} to the ${lowSide(phi)}: the lever on that side never grew long enough to hold it.`;
  }
  if (features.loll !== null && Math.abs(d - features.loll) < 0.5) {
    return `It came to rest leaning ${degrees(d)} to the ${lowSide(phi)}, its angle of loll: GM is negative, and the ship needs that much heel before B moves far enough out.`;
  }
  return `It came to rest heeled ${degrees(d)} to the ${lowSide(phi)}.`;
}

// A criterion's value in its own unit.
export function ruleValue(value, unit) {
  if (unit === 'm·rad') return minus(`${value.toFixed(3)} m·rad`);
  if (unit === '°') return degrees(value, 1);
  return metres(value);
}

// The highest G that meets every rule, against where G is now.
export function limitSentence(limit, kg, top) {
  if (limit === null) return 'No height of G meets every rule at this draft.';
  const where = limit >= top ? `${metres(top)}, at the deck itself` : metres(limit);
  const now = kg <= limit + 1e-9
    ? `G is now ${metres(limit - kg)} below it, so the ship passes.`
    : `G is now ${metres(kg - limit)} above it, so the ship fails.`;
  return `The highest G that meets every rule at this draft: ${where} above the keel. ${now}`;
}

// How far G sits off the centreline.
export function offCentre(tcg) {
  if (Math.abs(tcg) < 0.005) return 'none, on the centreline';
  return `${metres(Math.abs(tcg))} to the ${tcg > 0 ? 'right' : 'left'}`;
}

// The list G off the centreline gives, from listAngle (degrees, negative to
// the right).
export function listLabel(list) {
  if (list === 0) return 'none: G is on the centreline';
  if (list === null) return 'none short of upside down';
  const side = list < 0 ? 'right' : 'left';
  const d = Math.abs(list);
  if (d > 90) return `it goes over, to rest at ${degrees(d)} to the ${side}`;
  return `${degrees(d, 1)} to the ${side}`;
}

// GM read from the list, beside the GM from the hull's shape. The reading
// rests on GZ = GM sin(heel), which holds only for small heels, so a list of
// more than 10 degrees gives none.
export const READ_LIMIT = 10;
export function gmReadLabel(read, gm) {
  if (read === null) return `needs a list of ${READ_LIMIT}° or less`;
  return `${metres(read)} (from the hull: ${metres(gm)})`;
}
