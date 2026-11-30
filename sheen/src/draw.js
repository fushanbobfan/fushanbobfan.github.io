// Drawing: the strip of film colours against thickness, and the reflectance
// spectrum at one thickness. Each takes a 2D context and plain data.

import { cmf, balancedRGB, encodeSRGB, lookUp, LAMBDA_MIN, LAMBDA_MAX } from './colour.js';

export const LADDER_PAD = { left: 16, right: 16, top: 10, bottom: 30 };
export const SPECTRUM_PAD = { left: 56, right: 16, top: 14, bottom: 46 };

// Horizontal position of a thickness on the ladder, and back.
export function ladderX(d, width, maxThickness) {
  const w = width - LADDER_PAD.left - LADDER_PAD.right;
  return LADDER_PAD.left + (d / maxThickness) * w;
}

export function ladderThickness(x, width, maxThickness) {
  const w = width - LADDER_PAD.left - LADDER_PAD.right;
  const d = ((x - LADDER_PAD.left) / w) * maxThickness;
  return Math.min(maxThickness, Math.max(0, d));
}

// A tick every `step` thicknesses, chosen so labels do not crowd.
export function tickStep(range, pixels, minGap = 60) {
  for (const s of [10, 20, 50, 100, 200, 250, 500, 1000, 2000]) {
    if ((s / range) * pixels >= minGap) return s;
  }
  return 5000;
}

export function drawLadder(ctx, { table, maxThickness, thickness, palette }) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const top = LADDER_PAD.top;
  const bottom = height - LADDER_PAD.bottom;
  const x0 = LADDER_PAD.left;
  const x1 = width - LADDER_PAD.right;
  for (let x = Math.floor(x0); x < x1; x++) {
    const d = ladderThickness(x + 0.5, width, maxThickness);
    const [r, g, b] = lookUp(table, d);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, top, 1, bottom - top);
  }
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, top + 0.5, x1 - x0 - 1, bottom - top - 1);

  ctx.fillStyle = palette.muted;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const step = tickStep(maxThickness, x1 - x0);
  for (let d = 0; d <= maxThickness + 1e-9; d += step) {
    const x = ladderX(d, width, maxThickness);
    ctx.fillRect(Math.round(x), bottom, 1, 4);
    ctx.fillText(d === 0 ? '0 nm' : String(d), x, bottom + 7);
  }

  // A thickness past the end of the strip is marked by a pointer at its edge.
  const beyond = thickness > maxThickness;
  const mx = ladderX(Math.min(thickness, maxThickness), width, maxThickness);
  if (beyond) {
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.moveTo(mx + 2, top + (bottom - top) / 2 - 7);
    ctx.lineTo(mx + 11, top + (bottom - top) / 2);
    ctx.lineTo(mx + 2, top + (bottom - top) / 2 + 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.paper;
  ctx.beginPath();
  ctx.moveTo(mx, top - 2);
  ctx.lineTo(mx, bottom + 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.ink;
  ctx.stroke();
}

// The colour of light of one wavelength, as bright as the display allows,
// for the band under the spectrum's axis.
export function spectralColour(lambda) {
  const rgb = balancedRGB(cmf(lambda)).map((c) => Math.max(0, c));
  const m = Math.max(...rgb);
  if (m <= 0) return [0, 0, 0];
  // Fade towards the ends of the range, where the eye sees little.
  const fade = Math.min(1, cmf(lambda)[1] * 4 + cmf(lambda)[2] * 0.8);
  return rgb.map((c) => encodeSRGB((c / m) * fade));
}

export function spectrumX(lambda, width) {
  const w = width - SPECTRUM_PAD.left - SPECTRUM_PAD.right;
  return SPECTRUM_PAD.left + ((lambda - LAMBDA_MIN) / (LAMBDA_MAX - LAMBDA_MIN)) * w;
}

export function drawSpectrum(ctx, { wavelengths, spectrum, peak, dark, bright, palette }) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const left = SPECTRUM_PAD.left;
  const right = width - SPECTRUM_PAD.right;
  const top = SPECTRUM_PAD.top;
  const bottom = height - SPECTRUM_PAD.bottom;
  const y = (r) => bottom - (r / peak) * (bottom - top);

  // Wavelength band under the axis.
  for (let x = Math.floor(left); x < right; x++) {
    const lambda = LAMBDA_MIN + ((x + 0.5 - left) / (right - left)) * (LAMBDA_MAX - LAMBDA_MIN);
    const [r, g, b] = spectralColour(lambda);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, bottom + 1, 1, 8);
  }

  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.fillStyle = palette.muted;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let k = 0; k <= 4; k++) {
    const r = (peak * k) / 4;
    const yy = Math.round(y(r)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(left, yy);
    ctx.lineTo(right, yy);
    ctx.stroke();
    ctx.fillText(`${(r * 100).toFixed(1)}%`, left - 6, yy);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let lambda = 400; lambda <= 750; lambda += 50) {
    ctx.fillText(String(lambda), spectrumX(lambda, width), bottom + 13);
  }
  ctx.fillText('wavelength (nm)', (left + right) / 2, bottom + 28);

  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = palette.muted;
  for (const lambda of dark) {
    const x = Math.round(spectrumX(lambda, width)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = palette.accent;
  for (const lambda of bright) {
    const x = Math.round(spectrumX(lambda, width)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + 8);
    ctx.stroke();
  }

  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  wavelengths.forEach((lambda, i) => {
    const px = spectrumX(lambda, width);
    const py = y(Math.min(peak, spectrum[i]));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
}
