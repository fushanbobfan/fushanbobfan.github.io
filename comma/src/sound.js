// Sustained tones with a full set of overtones, since mistuned intervals beat
// between overtones.

import { frequency } from './tuning.js';

export const OVERTONES = 10;
export const loudness = (n) => 1 / n;

let audio = null;
let wave = null;
let out = null;
let ringing = [];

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

// Sound notes given in cents above middle C together, in place of whatever is sounding.
export function sound(notes, seconds = 3) {
  const ctx = ready();
  silence();
  const start = ctx.currentTime + 0.04;
  for (const cents of notes) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.value = frequency(cents);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(1, start + 0.04);
    gain.gain.setValueAtTime(1, start + seconds - 0.3);
    gain.gain.linearRampToValueAtTime(0, start + seconds);
    // Fades a note out early without touching the envelope above, which would click.
    const release = ctx.createGain();
    osc.connect(gain).connect(release).connect(out);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
    ringing.push({ osc, release });
  }
}
