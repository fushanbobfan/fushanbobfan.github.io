// Sustained tones with a full set of overtones, since mistuned intervals beat
// between overtones.

import { frequency } from './tuning.js';
import { OVERTONES, loudness } from './beats.js';

let audio = null;
let wave = null;
let out = null;
let ringing = [];
let began = 0;

function ready() {
  if (!audio) {
    audio = new AudioContext();
    const sines = new Float32Array(OVERTONES + 1);
    for (let n = 1; n <= OVERTONES; n++) sines[n] = loudness(n);
    wave = audio.createPeriodicWave(new Float32Array(OVERTONES + 1), sines, { disableNormalization: true });
    out = audio.createGain();
    out.gain.value = 0.09;
    out.connect(audio.destination);
  }
  audio.resume();
  return audio;
}

export function silence() {
  if (!audio) return;
  const now = audio.currentTime;
  for (const { osc, release } of ringing) {
    release.gain.setTargetAtTime(0, now, 0.03);
    osc.stop(now + 0.25);
  }
  ringing = [];
}

// Start tones given in Hz together, in place of whatever is sounding.
function start(tones, seconds) {
  const ctx = ready();
  silence();
  const from = ctx.currentTime + 0.04;
  began = from;
  // Three notes at full level stay just clear of clipping.
  const level = Math.min(1, 3 / tones.length);
  for (const hertz of tones) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.value = hertz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(level, from + 0.04);
    // Fades a note out early without touching the envelope above, which would click.
    const release = ctx.createGain();
    osc.connect(gain).connect(release).connect(out);
    osc.start(from);
    if (seconds) {
      gain.gain.setValueAtTime(level, from + seconds - 0.3);
      gain.gain.linearRampToValueAtTime(0, from + seconds);
      osc.stop(from + seconds + 0.05);
    }
    ringing.push({ osc, release });
  }
}

// Notes in cents above middle C, for a few seconds.
export const sound = (notes, seconds = 3) => start(notes.map((c) => frequency(c)), seconds);

// Tones in Hz, until silence() or another sound.
export const hold = (tones) => start(tones, 0);

// Move held tones to new frequencies without a break.
export function retune(tones) {
  ringing.forEach(({ osc }, i) => osc.frequency.setTargetAtTime(tones[i], audio.currentTime, 0.01));
}

// Seconds of the present sound that have left the speakers.
export const heard = () => Math.max(0, audio.currentTime - began - (audio.outputLatency || 0));
