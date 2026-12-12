// Synthesized WebAudio sound for Dek Lembah Kabut.
// One job: every sound is generated here — no audio files, no network.

export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  function noise(dur, gain, freq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq || 900;
    const g = ac.createGain();
    g.gain.value = gain || 0.15;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    play(name) {
      if (name === 'card') { noise(0.07, 0.1, 2400); tone(520, 0.06, 'triangle', 0.05, 700); }
      else if (name === 'hit') { noise(0.12, 0.2, 700); tone(140, 0.12, 'square', 0.08, 70); }
      else if (name === 'block') { tone(300, 0.1, 'triangle', 0.1, 420); }
      else if (name === 'hurt') { tone(220, 0.16, 'sawtooth', 0.1, 110); }
      else if (name === 'poison') { tone(180, 0.2, 'sine', 0.09, 90); }
      else if (name === 'coin') { tone(880, 0.08, 'square', 0.06); setTimeout(() => tone(1320, 0.1, 'square', 0.06), 60); }
      else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 110)); }
      else if (name === 'lose') { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.11), i * 130)); }
      else if (name === 'turn') { tone(440, 0.07, 'triangle', 0.07, 560); }
      else if (name === 'select') { tone(660, 0.05, 'triangle', 0.06, 760); }
      else if (name === 'error') { tone(160, 0.12, 'square', 0.07, 120); }
      else if (name === 'start') { [392, 523, 659].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.1), i * 80)); }
    },
  };
}
