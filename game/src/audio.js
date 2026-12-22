// Generated sound only — no audio files. A little two-stroke engine hum whose
// pitch follows your speed, plus short blips for pickups, boosts, hits and the
// start lights. Everything starts on the first user gesture, as browsers ask.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function blip(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    engine(speedPct, racing) {
      if (!ctx || !engineOsc) return;
      const target = racing && !muted ? 0.045 + speedPct * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(65 + speedPct * 215, ctx.currentTime, 0.06);
    },
    play(event) {
      if (!ctx || muted) return;
      if (event.startsWith('pickup')) { blip(880, 0.12, 'sine', 0.18); blip(1320, 0.16, 'sine', 0.18, null, 0.09); }
      else if (event === 'boost' || event.startsWith('drift-boost') || event === 'pad') blip(320, 0.42, 'sawtooth', 0.13, 980);
      else if (event === 'rocket-fire' || event === 'rival-rocket') blip(1400, 0.34, 'sawtooth', 0.1, 420);
      else if (event === 'hit-rival' || event === 'rival-spin') { blip(220, 0.25, 'square', 0.16, 90); blip(1560, 0.14, 'sine', 0.14, null, 0.05); }
      else if (event === 'player-spin') blip(520, 0.5, 'square', 0.15, 110);
      else if (event === 'shield' || event === 'shield-block') blip(660, 0.3, 'sine', 0.15, 990);
      else if (event === 'bump') blip(140, 0.14, 'square', 0.14, 80);
      else if (event === 'final-lap') { blip(784, 0.16, 'triangle', 0.2); blip(1046, 0.24, 'triangle', 0.2, null, 0.16); }
      else if (event.startsWith('lap')) blip(784, 0.16, 'triangle', 0.18);
      else if (event === 'shortcut') { blip(587, 0.14, 'triangle', 0.18); blip(880, 0.2, 'triangle', 0.18, null, 0.12); }
      else if (event === 'finish') [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'triangle', 0.2, null, i * 0.16));
      else if (event === 'count') blip(440, 0.18, 'sine', 0.2);
      else if (event === 'go') blip(880, 0.45, 'sine', 0.22);
    },
  };
}
