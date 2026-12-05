// Nova Drift — synthesised sound.
// One job: every sound the game makes, built with WebAudio oscillators
// so the game ships no audio files. Safe to call before any gesture:
// it stays silent until the first user interaction unlocks audio.

export function createAudio() {
  return { ctx: null, muted: false, thrustOsc: null, thrustGain: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    return audio.ctx;
  } catch {
    return null;
  }
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration; never break the game.
  }
}

export function playPing(audio) {
  tone(audio, 880, 0.5, 'sine', 0.1, 1320);
  tone(audio, 1320, 0.4, 'sine', 0.05, 1760);
}

// Discovery chime: a small rising arpeggio that lands the find.
export function playChime(audio) {
  tone(audio, 523, 0.18, 'triangle', 0.12);
  setTimeout(() => tone(audio, 659, 0.18, 'triangle', 0.12), 90);
  setTimeout(() => tone(audio, 784, 0.3, 'triangle', 0.14), 180);
  setTimeout(() => tone(audio, 1046, 0.4, 'sine', 0.1), 270);
}

export function playDock(audio) {
  tone(audio, 220, 0.15, 'square', 0.06, 110);
  tone(audio, 330, 0.25, 'sine', 0.1, 440);
}

export function playHit(audio) {
  tone(audio, 160, 0.25, 'sawtooth', 0.14, 60);
}

export function playAlarm(audio) {
  tone(audio, 660, 0.2, 'square', 0.07, 440);
  setTimeout(() => tone(audio, 660, 0.2, 'square', 0.07, 440), 240);
}

export function playClick(audio) {
  tone(audio, 700, 0.06, 'sine', 0.08);
}

// Continuous thrust hum while the engine burns; call every frame.
export function setThrust(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    if (on && !audio.thrustOsc) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ctx.currentTime);
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audio.thrustOsc = osc;
      audio.thrustGain = gain;
    } else if (!on && audio.thrustOsc) {
      audio.thrustOsc.stop();
      audio.thrustOsc = null;
      audio.thrustGain = null;
    }
  } catch {
    audio.thrustOsc = null;
  }
}
