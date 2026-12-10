// A quiet hydrophone soundscape. The audio graph only exists after a user gesture.
export class Hydrophone {
  enabled = false;
  activeForm = 0;
  context = null;
  interval = null;

  build() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw new Error('Audio unavailable');
    const c = new Context();
    this.context = c;
    const master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    this.master = master;
    const noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate),
      data = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.024 * (Math.random() * 2 - 1)) / 1.024;
      data[i] = last * 3.2;
    }
    // Crossfade the loop seam to avoid a click in the quiet water bed.
    const seam = Math.floor(c.sampleRate * 0.07);
    for (let i = 0; i < seam; i++)
      data[data.length - seam + i] =
        data[data.length - seam + i] * (1 - i / seam) + data[0] * (i / seam);
    const source = c.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 530;
    const bed = c.createGain();
    bed.gain.value = 0.27;
    source.connect(filter).connect(bed).connect(master);
    source.start();
    this.drones = [49, 73.42].map((f, i) => {
      const osc = c.createOscillator(),
        gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.value = 0.03 - i * 0.009;
      const trem = c.createOscillator(),
        depth = c.createGain();
      trem.frequency.value = 0.071 + i * 0.029;
      depth.gain.value = 0.008;
      trem.connect(depth).connect(gain.gain);
      osc.connect(gain).connect(master);
      trem.start();
      osc.start();
      return osc;
    });
  }
  async toggle() {
    if (!this.context) this.build();
    const c = this.context;
    this.enabled = !this.enabled;
    if (this.enabled) {
      await c.resume();
      this.master.gain.cancelScheduledValues(c.currentTime);
      this.master.gain.setTargetAtTime(0.66, c.currentTime, 0.22);
      this.call(0.32);
      this.interval = setInterval(() => this.call(0.15 + Math.random() * 0.36), 11500);
    } else {
      clearInterval(this.interval);
      this.interval = null;
      this.master.gain.cancelScheduledValues(c.currentTime);
      this.master.gain.setTargetAtTime(0, c.currentTime, 0.075);
      setTimeout(() => {
        if (!this.enabled && c.state === 'running') c.suspend().catch(() => {});
      }, 450);
    }
    return this.enabled;
  }
  setForm(index) {
    this.activeForm = index;
    if (!this.context) return;
    const base = [49, 55, 65.41][index];
    this.drones.forEach((osc, i) =>
      osc.frequency.setTargetAtTime(base * (i === 0 ? 1 : 1.5), this.context.currentTime, 0.85),
    );
    if (this.enabled) this.call(0.15);
  }
  tone(origin, end, duration, volume, pan, delay = 0) {
    if (!this.enabled || this.context.state !== 'running') return;
    const c = this.context,
      t = c.currentTime + delay;
    const carrier = c.createOscillator(),
      gain = c.createGain();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(origin, t);
    carrier.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.00001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.55, duration * 0.19));
    gain.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    carrier.connect(gain);
    const stereo = c.createStereoPanner?.();
    if (stereo) {
      stereo.pan.value = pan;
      gain.connect(stereo).connect(this.master);
    } else gain.connect(this.master);
    carrier.start(t);
    carrier.stop(t + duration + 0.05);
    carrier.onended = () => {
      carrier.disconnect();
      gain.disconnect();
      stereo?.disconnect();
    };
  }
  call(delay) {
    const base = [116, 138, 164][this.activeForm];
    this.tone(base, base * 0.71, 4.8, 0.043, -0.45, delay);
    this.tone(base * 2.012, base * 1.48, 3.1, 0.013, 0.38, delay + 0.75);
  }
  pulse(x) {
    this.tone(296, 111, 1.95, 0.13, x * 0.7);
    this.tone(588, 248, 1.3, 0.031, -x * 0.35, 0.18);
    this.tone(302, 126, 1.6, 0.022, -x * 0.58, 0.65);
  }
  visibility(hidden) {
    if (!this.context || !this.enabled) return;
    (hidden ? this.context.suspend() : this.context.resume()).catch(() => {});
  }
}
