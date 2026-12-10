export const Sound = (() => {
  let ctx = null,
    muted = false,
    humNode = null,
    humGain = null,
    arcNode = null,
    arcGain = null;
  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }
  function equip() {
    tone(520, 0.09, 'triangle', 0.14, 780);
    setTimeout(() => tone(880, 0.12, 'sine', 0.12), 70);
  }
  function error() {
    tone(190, 0.18, 'sawtooth', 0.11, 130);
    setTimeout(() => tone(140, 0.22, 'sawtooth', 0.11, 100), 120);
  }
  function click() {
    tone(420, 0.04, 'square', 0.05);
  }
  function fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.12), i * 95));
  }
  function machinePower(on) {
    const c = on ? ensure() : ctx;
    if (!c) return;
    if (on) {
      tone(110, 0.25, 'sawtooth', 0.075, 220);
      if (humNode) return;
      humNode = c.createOscillator();
      humGain = c.createGain();
      humNode.type = 'sawtooth';
      humNode.frequency.value = 58;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 175;
      humGain.gain.value = 0.028;
      humNode.connect(filter);
      filter.connect(humGain);
      humGain.connect(c.destination);
      humNode.start();
    } else if (humNode) {
      try {
        humNode.stop();
      } catch {}
      humNode = null;
      humGain = null;
    }
  }
  function setArcSound(active, intensity = 1) {
    if (muted || !active) {
      if (arcGain && ctx) arcGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      return;
    }
    const c = ensure();
    if (!c) return;
    if (!arcNode) {
      const bufSize = c.sampleRate * 1.5;
      const buf = c.createBuffer(1, bufSize, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const crackle =
          Math.random() < 0.06 ? (Math.random() * 2 - 1) * 1.35 : (Math.random() * 2 - 1) * 0.42;
        data[i] = Math.max(-1, Math.min(1, crackle));
      }
      arcNode = c.createBufferSource();
      arcNode.buffer = buf;
      arcNode.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 0.7;
      arcGain = c.createGain();
      arcGain.gain.value = 0.0001;
      arcNode.connect(bp);
      bp.connect(arcGain);
      arcGain.connect(c.destination);
      arcNode.start();
    }
    arcGain.gain.setTargetAtTime(Math.min(0.16, 0.08 * intensity), c.currentTime, 0.03);
  }
  function toggleMute() {
    muted = !muted;
    if (muted) {
      machinePower(false);
      setArcSound(false);
    }
    return muted;
  }
  return { equip, error, click, fanfare, machinePower, setArcSound, toggleMute };
})();
