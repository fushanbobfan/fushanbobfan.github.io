// Which teeth ever meet. Tooth 0 of the left wheel meets tooth 0 of the right one first, then 1 meets 1,
// and so on, each wheel starting again with 0 when it has gone round.

export const shared = (a, b) => (b ? shared(b, a % b) : a);

// Teeth that go by until both wheels stand as they did at the start: as many pairs ever meet.
export const again = (a, b) => (a * b) / shared(a, b);

// The pairs [left, right] that have met after `gone` teeth.
export function met(a, b, gone) {
  return Array.from({ length: Math.min(gone, again(a, b)) }, (_, n) => [n % a, n % b]);
}

// The teeth of the right wheel that tooth 0 of the left one has struck after `gone` teeth, in order.
export function struck(a, b, gone) {
  return met(a, b, gone).filter(([left]) => left === 0).map(([, right]) => right);
}

export function huntText(a, b) {
  const common = shared(a, b);
  const hit = b / common;
  const which = common === 1 ? `every one of the ${b} teeth` : `only ${hit === 1 ? 'one' : hit} of the ${b} teeth`;
  const back = `and after ${hit === 1 ? 'one turn' : `${hit} turns`} it begins again`;
  const blows = Math.round(1000 / hit);
  return {
    first: `The chipped tooth strikes ${which}, ${back}.`,
    second: `In 1000 turns ${hit === 1 ? 'that tooth takes' : 'each of them takes'} ${hit === 1 || 1000 % hit === 0 ? '' : 'about '}${blows} blows. ${again(a, b)} of the ${a * b} possible pairs ever meet.`,
  };
}
