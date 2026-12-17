/**
 * Lightweight Web Audio synthesizer for engine hum, boost, checkpoint chime, and crash.
 * Requires no external audio files.
 */
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  }

  function playTone(freq, duration, type = 'sine', volume = 0.14) {
    if (muted || !ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    start() {
      init();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume();
      }
    },
    updateEngine(speed, isBoosting, isPlaying) {
      if (!ctx || !engineGain || !engineOsc) return;
      if (muted || !isPlaying) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        return;
      }
      const targetFreq = 48 + speed * 0.9 + (isBoosting ? 24 : 0);
      const targetGain = 0.04 + (isBoosting ? 0.03 : 0);
      engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
    },
    playCheckpoint() {
      playTone(660, 0.14, 'triangle', 0.15);
      setTimeout(() => playTone(880, 0.22, 'triangle', 0.14), 70);
    },
    playWin() {
      playTone(523, 0.16, 'triangle', 0.16);
      setTimeout(() => playTone(659, 0.16, 'triangle', 0.16), 110);
      setTimeout(() => playTone(784, 0.35, 'triangle', 0.18), 220);
    },
    playCrash() {
      playTone(110, 0.4, 'sawtooth', 0.22);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
