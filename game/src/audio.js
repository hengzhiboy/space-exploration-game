// Starlight Cartographer — synthesised sound, no audio files.
// Everything is a WebAudio oscillator or filtered noise built on the fly:
// a soft thrust hum, a rising scan tone, a chime when a discovery lands,
// a low warning when fuel runs short. Nothing plays until the first
// interaction, so a headless screenshot run stays silent.
export function createAudio() {
  return {
    context: null,
    master: null,
    thrustOsc: null,
    thrustGain: null,
    enabled: true,
  };
}

function ensureContext(audio) {
  if (audio.context) return audio.context;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  let context;
  try {
    context = new Ctor();
  } catch {
    // No audio device (headless runs, muted tabs): stay silent, never
    // break the game loop over sound.
    return null;
  }
  const master = context.createGain();
  master.gain.value = 0.35;
  master.connect(context.destination);
  audio.context = context;
  audio.master = master;
  return context;
}

export function unlockAudio(audio) {
  const context = ensureContext(audio);
  if (context && context.state === 'suspended') context.resume().catch(() => {});
}

// A short tone with an exponential fade. `type` is any oscillator type.
export function blip(audio, frequency, seconds, type, volume, slideTo) {
  if (!audio.enabled) return;
  const context = ensureContext(audio);
  if (!context || !audio.master) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  gain.gain.setValueAtTime(volume || 0.15, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

// The discovery chime: three notes climbing, then a soft fifth above.
export function playDiscovery(audio) {
  blip(audio, 523.25, 0.5, 'sine', 0.18);
  window.setTimeout(() => blip(audio, 659.25, 0.5, 'sine', 0.16), 90);
  window.setTimeout(() => blip(audio, 783.99, 0.7, 'sine', 0.16), 180);
  window.setTimeout(() => blip(audio, 1046.5, 0.9, 'triangle', 0.1), 280);
}

export function playScanTick(audio) {
  blip(audio, 880, 0.12, 'sine', 0.08, 1320);
}

export function playWarning(audio) {
  blip(audio, 220, 0.25, 'square', 0.07, 180);
}

// The mission's end stingers: a bright major arpeggio for a completed
// survey, a low falling pair for a window closed or a ship adrift.
export function playWin(audio) {
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    window.setTimeout(() => blip(audio, freq, 0.6, 'triangle', 0.16), i * 120);
  });
}

export function playLose(audio) {
  blip(audio, 330, 0.5, 'sine', 0.14, 220);
  window.setTimeout(() => blip(audio, 220, 0.8, 'sine', 0.12, 146.83), 200);
}

export function playClick(audio) {
  blip(audio, 660, 0.08, 'triangle', 0.1);
}

// The thrust hum follows the ship: start it while thrusting, stop it after.
export function setThrustHum(audio, on) {
  if (!audio.enabled) return;
  const context = ensureContext(audio);
  if (!context || !audio.master) return;
  if (on && !audio.thrustOsc) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.0;
    gain.gain.linearRampToValueAtTime(0.05, context.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    audio.thrustOsc = osc;
    audio.thrustGain = gain;
  } else if (!on && audio.thrustOsc) {
    const osc = audio.thrustOsc;
    const gain = audio.thrustGain;
    gain.gain.linearRampToValueAtTime(0.0, context.currentTime + 0.12);
    window.setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 200);
    audio.thrustOsc = null;
    audio.thrustGain = null;
  }
}
