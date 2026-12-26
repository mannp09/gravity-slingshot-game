// Small synthesized sounds. Nothing to download.

export class Sound {
  constructor(on) {
    this.on = on;
  }

  /** Browsers only allow audio after a tap or a key, so wake it up there. */
  wake() {
    if (!this.on) return;
    try {
      this.audio ??= new AudioContext();
      if (this.audio.state === 'suspended') this.audio.resume();
    } catch {
      this.audio = null; // no audio here, so play in silence
    }
  }

  tone(from, to, seconds, { type = 'sine', gain = 0.12, delay = 0 } = {}) {
    if (!this.on || !this.audio) return;
    const start = this.audio.currentTime + delay;
    const osc = this.audio.createOscillator();
    const level = this.audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    level.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(level).connect(this.audio.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  launch(power) {
    this.tone(180 + power * 120, 420 + power * 420, 0.22, { type: 'triangle' });
  }
  land() {
    this.tone(150, 60, 0.22, { gain: 0.24 });
  }
  bounce() {
    this.tone(1300, 1700, 0.16, { gain: 0.07 });
  }
  lost() {
    this.tone(320, 90, 0.6, { type: 'triangle' });
  }
  home() {
    [392, 494, 587, 784].forEach((f, k) => this.tone(f, f, 0.9, { delay: k * 0.09, gain: 0.09 }));
  }
}
