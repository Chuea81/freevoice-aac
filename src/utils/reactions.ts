export const reactions = ['applause', 'chime', 'wah', 'coin'] as const;
export type Reaction = typeof reactions[number];

const rate = 24000;
const tau = Math.PI * 2;
const lengths = { applause: 1.85, chime: 1.45, wah: 1.18, coin: 0.78 };
const clips = new Map<Reaction, ArrayBuffer>();

// Short original sound effects, rendered once on demand. Use the same WAV
// playback path as personal recordings for volume, cancellation and errors.
export function reactionClip(name: Reaction) {
  const existing = clips.get(name);
  if (existing) return existing;
  const samples = new Float32Array(Math.round(rate * lengths[name]));
  const burst = (start: number, seconds: number, tone: (time: number) => number) => {
    const offset = Math.floor(start * rate);
    for (let i = 0; i < rate * seconds && i + offset < samples.length; i++) {
      const t = i / rate;
      const fade = Math.min(1, t * 700, (seconds - t) * 50);
      samples[offset + i] += tone(t) * fade;
    }
  };
  // Repeat the same sound across sessions, including the noise used for impacts.
  let seed = 8269;
  function noiseSample() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  if (name === 'applause') {
    // Claps with a short palm resonance, several irregular finger contacts
    // and a longer, diffuse tail bouncing off the walls of a small room.
    for (const at of [0, 0.241, 0.471, 0.708, 0.95, 1.223, 1.485]) {
      const f = 885 + noiseSample() * 180;
      const gain = 0.81 + noiseSample() * 0.18;
      let low = 0, prev = 0, u = 0, v = 0;
      burst(at, 0.315, t => {
        const noise = noiseSample() * 2 - 1;
        low += (noise - low) * 0.45;
        prev += (low - prev) * 0.11;
        const y = low - prev + 1.86 * Math.cos(tau * f / rate) * u - 0.87 * v;
        v = u;
        u = y;
        const contact = Math.exp(-125 * t) + 0.75 * Math.exp(-360 * Math.abs(t - 0.006)) +
          0.47 * Math.exp(-440 * Math.abs(t - 0.012));
        return gain * (low - prev + y * 0.12) * (contact + 0.16 * Math.exp(-23 * t));
      });
    }
    for (const delay of [0.011, 0.018, 0.047, 0.066, 0.091]) {
      const offset = Math.round(rate * delay);
      for (let i = offset; i < samples.length; i++) samples[i] += samples[i - offset] * (0.2 - delay * 1.32);
    }
  } else if (name === 'chime') {
    burst(0, 1.45, t => Math.exp(-3.4 * t) * (Math.sin(tau * 610 * t) +
      0.35 * Math.sin(tau * 614 * t) + 0.38 * Math.sin(tau * 1616 * t) * Math.exp(-4 * t)));
    burst(0.136, 1.29, t => Math.exp(-4.2 * t) * 0.64 * (Math.sin(tau * 957 * t) +
      0.4 * Math.sin(tau * 2461 * t) * Math.exp(-6 * t)));
  } else if (name === 'wah') {
    // A bending brass-like squawk with a moving mute.
    burst(0, 1.18, t => {
      const phase = tau * (305 * t - 66 * t * t + 0.045 * Math.sin(tau * 5 * t));
      const open = 0.5 - 0.5 * Math.cos(tau * 1.72 * t);
      return Math.min(1, t * 20, (1.18 - t) * 4) * (0.09 + open) *
        Math.tanh(Math.sin(phase) + open * (0.53 * Math.sin(phase * 2) + 0.55 * Math.sin(phase * 4) +
          0.4 * Math.sin(phase * 5) + 0.31 * Math.sin(phase * 6)));
    });
  } else {
    // Cash drawer latch, spring and bell.
    for (const at of [0, 0.041, 0.125]) {
      burst(at, 0.091, t => (noiseSample() - 0.5 + 0.6 * Math.sin(tau * 430 * t)) * Math.exp(-60 * t));
    }
    burst(0.16, 0.62, t => Math.exp(-6.3 * t) * (Math.sin(tau * 1702 * t) +
      0.5 * Math.sin(tau * 2527 * t) + 0.3 * Math.sin(tau * 3903 * t)));
  }
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const word = (offset: number, text: string) =>
    [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  word(0, 'RIFF');
  view.setUint32(4, buffer.byteLength - 8, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0.01);
  const scale = (name === 'applause' ? 22000 : name === 'coin' ? 8200 : 10800) / peak;
  samples.forEach((v, i) => view.setInt16(44 + 2 * i, Math.round(v * scale), true));
  clips.set(name, buffer);
  return buffer;
}
