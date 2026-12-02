// The words on the page: readouts for the controls and what the pitch did.

import { BASEBALL } from './ball.js';
import { FIELD, MPH } from './flight.js';
import { SWING } from './late.js';

export function speedText(mph) {
  return `${Math.round(mph)} mph (${Math.round(mph * MPH * 3.6)} km/h)`;
}

export function lengthText(m) {
  const cm = Math.abs(m) * 100;
  const inches = cm / 2.54;
  return `${Math.round(cm)} cm (${inches < 9.95 ? inches.toFixed(1) : Math.round(inches)} in)`;
}

export function clockTime(clock) {
  const minutes = Math.round((((clock % 12) + 12) % 12) * 60);
  const h = Math.floor(minutes / 60) || 12;
  return `${h}:${String(minutes % 60).padStart(2, '0')}`;
}

// Where the spin pushes the ball, in words, as the catcher sees it.
export function pushWords(clock) {
  const c = ((clock % 12) + 12) % 12;
  const named = { 0: 'straight up: backspin', 3: "to the catcher's right", 6: 'straight down: topspin', 9: "to the catcher's left" };
  if (named[c] !== undefined) return named[c];
  const vertical = c < 3 || c > 9 ? 'up' : 'down';
  const side = c < 6 ? "the catcher's right" : "the catcher's left";
  return `${vertical} and to ${side}`;
}

export function clockText(clock) {
  return `${clockTime(clock)}, ${pushWords(clock)}`;
}

// Where the ball crosses the plate: in the strike zone if any part of it
// touches the zone, the way an umpire calls it.
export function zoneCall(p, field = FIELD, r = BASEBALL.radius) {
  const [, y, z] = p;
  // How far the centre is outside the zone's rectangle, sideways and up or down.
  const dy = Math.max(0, Math.abs(y) - field.plateWidth / 2);
  const dz = Math.max(0, field.zoneBottom - z, z - field.zoneTop);
  if (Math.hypot(dy, dz) <= r) return 'a strike';
  const wide = dy > 0;
  const high = z > field.zoneTop;
  const low = z < field.zoneBottom;
  const parts = [];
  if (high) parts.push('high');
  if (low) parts.push('low');
  if (wide) parts.push(y > 0 ? "wide to the catcher's right" : "wide to the catcher's left");
  return `a ball, ${parts.join(' and ')}`;
}

function moved(result) {
  const parts = [];
  if (Math.abs(result.up) >= 0.01) parts.push(`${lengthText(result.up)} ${result.up > 0 ? 'higher' : 'lower'}`);
  if (Math.abs(result.right) >= 0.01) {
    parts.push(`${lengthText(result.right)} further to the catcher's ${result.right > 0 ? 'right' : 'left'}`);
  }
  return parts;
}

// How much of the break opens while the batter is already swinging.
export function lateText(result, late) {
  if (!result.reached || late.total < 0.01) return '';
  const lead = `In the last ${SWING} s, about as long as a big-league swing takes, the ball covers its last ${late.distanceLeft.toFixed(1)} m`;
  const gaps = `When the batter has to start the swing, the two balls are ${lengthText(late.before)} apart; at the plate, ${lengthText(late.total)}.`;
  const pct = Math.round(late.share * 100);
  if (pct <= 0) return `${lead}, and the gap no longer grows: it opened earlier. ${gaps}`;
  return `${lead} and ${pct}% of the gap opens. ${gaps}`;
}

export function story(settings, result) {
  const { mph, rpm, efficiency } = settings;
  const end = result.real.end;
  if (!result.reached) {
    const short = FIELD.plateDistance - end.p[0];
    return `Thrown at ${speedText(mph)}, the ball dives into the ground ${short.toFixed(1)} m short of the plate after ${result.time.toFixed(2)} s.`;
  }
  const first = `Thrown at ${speedText(mph)}, the ball reaches the plate in ${result.time.toFixed(2)} s at ${Math.round(result.plateSpeed / MPH)} mph, ${zoneCall(end.p)}.`;
  if (rpm === 0) {
    return `${first} With no spin, only gravity and drag act on it: it falls ${lengthText(result.drop)} below the line it was thrown along, and lands in the middle of the zone where it was aimed.`;
  }
  const parts = moved(result);
  if (parts.length === 0) {
    const why = efficiency === 0 ? 'all of it is gyro spin about the flight path, which pushes the ball nowhere' : 'it is not enough to push the ball more than a centimetre';
    return `${first} It spins at ${rpm} rpm, but ${why}.`;
  }
  let second = `Its spin moves it: it crosses ${parts.join(' and ')} than the same throw without spin.`;
  if (efficiency === 0) {
    second += ' All of the spin starts as gyro spin about the flight path, which pushes nowhere, but the spin keeps pointing the same way while gravity bends the path down, so by the plate a little of it pushes sideways.';
  }
  if (result.up > 0.01) {
    const below = `It still ends ${lengthText(result.drop)} below the line it was thrown along; the spin only keeps it from falling the ${lengthText(result.ghostDrop)} it would without spin.`;
    if (result.drop <= 0) {
      second += ` It ends ${lengthText(result.drop)} above the line it was thrown along: at this speed and spin the push upwards beats gravity.`;
    } else if (!result.climbs) {
      second += ` It does not rise: it loses height all the way to the plate. ${below}`;
    } else {
      second += ` ${below}`;
    }
  }
  return `${first} ${second}`;
}
