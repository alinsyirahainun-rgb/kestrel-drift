// The cutter's voices: a scan chirp, the thunk of a log landing, the drive's rising whine, a
// docked chime. All synthesised on WebAudio, so the game still loads nothing over the network.
let context = null;

function audio() {
  if (context === null) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

/** One short tone with a soft attack and release. */
function tone(frequency, duration, type = 'sine', gain = 0.06, slideTo = null) {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  amp.gain.setValueAtTime(0.0001, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
}

/** Play the sound for an event mask from the rules. */
export function playEvents(mask) {
  if (mask & 1) tone(1180, 0.18, 'sine', 0.05, 760);
  if (mask & 2) {
    tone(520, 0.14, 'triangle', 0.07);
    tone(780, 0.22, 'triangle', 0.05);
  }
  if (mask & 4) tone(180, 0.9, 'sawtooth', 0.035, 540);
  if (mask & 8) {
    tone(660, 0.2, 'sine', 0.05);
    tone(990, 0.35, 'sine', 0.04);
  }
  if (mask & 16) tone(140, 0.5, 'square', 0.03, 90);
}
