// The circle construction behind the Kelvin angle.
//
// Coordinates are in units of the distance d between the boat and a point P on
// its track that it passed some time ago: the boat B is at the origin, P at
// (d, 0), x runs backwards along the track and y to one side. A wave that P
// sent out with its crests turned by theta from square across the track runs
// at U cos(theta) along the direction theta, so in the time the boat took to
// travel d its crest moved d cos(theta). Its energy, at half that speed, moved
// half as far.

// Where the crest and the energy of the wave sent from P at angle theta are now.
export function wavePoints(d, theta) {
  const along = d * Math.cos(theta);
  const dir = [-Math.cos(theta), Math.sin(theta)]; // forwards along the track, turned by theta
  return {
    boat: [0, 0],
    source: [d, 0],
    crest: [d + along * dir[0], along * dir[1]],
    energy: [d + (along / 2) * dir[0], (along / 2) * dir[1]],
  };
}

// Every crest from P lies on the circle with diameter PB, and every energy
// point on the circle with diameter from P to the midpoint of PB: radius d/4,
// centred 3d/4 behind the boat.
export const crestCircle = (d) => ({ cx: d / 2, cy: 0, r: d / 2 });
export const energyCircle = (d) => ({ cx: (3 * d) / 4, cy: 0, r: d / 4 });

// The lines from the boat that just touch the energy circle: sin(alpha) = r / cx = 1/3.
export const tangentAngle = () => Math.asin(energyCircle(1).r / energyCircle(1).cx);

// The angle off the track at which the boat sees the energy point.
export function seenAngle(d, theta) {
  const { energy } = wavePoints(d, theta);
  return Math.atan2(energy[1], energy[0]);
}
