// The sentences under the picture.

const NOTES = {
  round: 'A round wheel is the one whose road is flat.',
  triangle: 'The humps fit the sides and the dips fit the corners, and still it cannot go: each corner catches the hump beside its dip on the way in and again on the way out.',
  square: 'Each hump is a catenary, the curve of a hanging chain turned upside down, as long as one side of the square. The humps meet at a right angle, just right for a corner to drop into.',
  pentagon: 'Five humps a turn, each an upside-down hanging chain as long as one side. They are lower than the square’s.',
  hexagon: 'Six low humps a turn. With more and more sides the road flattens out, and the wheel turns into a round one.',
  oval: 'Two humps a turn: the road comes up whenever the ellipse stands on a flat side.',
  focus: 'Put the axle at one focus of an ellipse and the road is a pure sine wave.',
  offset: 'The wheel is perfectly round. Only its axle is out of place, and that alone calls for a hilly road.',
  clover: 'On flat ground a clover bridges its own hollows. On its road, humps reach up into them.',
};

export const noteText = (key) => NOTES[key] ?? '';

const ROAD_NOTES = {
  waves: (bumps) => (bumps === 1
    ? 'One wave a turn: the wheel is an ellipse, and its axle sits at a focus.'
    : `An even wave needs a wheel with ${bumps} soft lobes. Ask for one wave a turn and the wheel is an exact ellipse.`),
  zigzag: () => 'Straight slopes need logarithmic spirals, the curve that meets every line from its centre at the same angle. The wheel is made of pieces of them, back to back.',
  humps: () => 'Round humps with sharp dips call for a wheel with a point for every dip, much like a polygon with its sides bent. Once a hump is more than about a third as high as it is long, the dips are so narrow that they catch the points.',
  hollows: () => 'Round hollows with sharp ridges call for a wheel with a notch for every ridge.',
};

export const roadText = (shape, bumps) => ROAD_NOTES[shape](bumps);

export const OWN_NOTE = 'Your own wheel. The road follows from it, whatever you draw.';

const TURNS = { 1: 'every turn', 2: 'every two turns', 3: 'every three turns' };

export function pairText({ wheel, gap, laps }, { stuck, twin }) {
  const speed = (r) => (r / (gap - r)).toFixed(2);
  const [slow, fast] = [speed(Math.min(...wheel)), speed(Math.max(...wheel))];
  const pace = slow === fast
    ? `always at ${fast} times its speed`
    : `now at ${slow} times its speed, now at ${fast} times`;
  return `The right wheel goes round once for ${TURNS[laps]} of the left one, ${pace}.${
    twin ? ' It is the same shape as the left one.' : ''}${
    stuck ? ' Made of wood they would jam: a red ring marks where the two overlap.' : ''}`;
}

export const passText = (cut) => (cut
  ? 'This one gets caught on its own road.'
  : 'This one rolls along its road without getting caught.');

const percent = (share) => `${Math.round(share * 100)}%`;

// `height` is the axle's height over flat ground as the wheel turns.
export function rideText({ flat, cut, height }) {
  if (flat) {
    const [low, high] = [Math.min(...height), Math.max(...height)];
    const share = (high - low) / low;
    if (share < 0.005) return 'On flat ground the axle stays level.';
    return `On flat ground the axle climbs ${percent(share)} above its lowest point and drops back, and the glass rocks with it.`;
  }
  if (cut) {
    return 'The wheel cannot really pass: part of it has to be inside the road. A red ring marks each place where the two overlap.';
  }
  return 'The axle runs dead level, because the wheel always touches the road straight below it.';
}

export function paceText(wheel, { flat }) {
  if (flat) return '';
  const ratio = Math.max(...wheel) / Math.min(...wheel);
  if (ratio < 1.005) return 'At a steady speed the wheel turns steadily too.';
  return `Level does not mean even: at a steady speed the wheel turns ${ratio.toFixed(2)} times as fast where the rim is nearest the axle as where it is farthest.`;
}
