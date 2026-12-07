// Sounds, all synthesised with WebAudio: no audio files are loaded. The context is created
// on the first user gesture (browsers block audio before one); every call is guarded, so a
// browser without audio still plays silently.
export function createAudio() {
  let context = null;
  let cheerNodes = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** A short low thump for a kick. */
  function kick() {
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** The referee's whistle: two blasts for a goal, one long one for full time. */
  function whistle(blasts) {
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < blasts; i += 1) {
      const start = now + i * 0.45;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      lfo.frequency.value = 28;
      lfoGain.gain.value = 90;
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.setValueAtTime(0.12, start + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
      lfo.start(start);
      lfo.stop(start + 0.4);
    }
  }

  /** A crowd roar: filtered noise swelling up and fading over a few seconds. */
  function cheer() {
    const ctx = ensure();
    if (!ctx) return;
    if (cheerNodes) {
      try {
        cheerNodes.source.stop();
      } catch {}
      cheerNodes = null;
    }
    const now = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * 2.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.25);
    gain.gain.setValueAtTime(0.22, now + 1.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
    cheerNodes = { source };
  }

  /** A soft click for menu confirmations. */
  function click() {
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  return {
    unlock,
    play(name) {
      try {
        if (name === 'kick') kick();
        else if (name === 'goal') {
          whistle(2);
          cheer();
        } else if (name === 'whistle') whistle(1);
        else if (name === 'click') click();
      } catch {
        // Audio is decoration; a failure never stops the game.
      }
    },
  };
}
