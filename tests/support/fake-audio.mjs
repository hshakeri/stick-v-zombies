// A Web Audio context without sound: records every oscillator and noise source that is started,
// with the pitch it starts from, its times and the largest gain on its way out.
export function fakeContext() {
  const voices = [];
  const nodes = [];
  const ctx = {};
  const param = (value = 0) => ({
    value,
    events: [],
    setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); },
    linearRampToValueAtTime(v, t) { this.events.push(['line', v, t]); },
    exponentialRampToValueAtTime(v, t) {
      if (!(v > 0)) throw new RangeError('an exponential ramp needs a target above zero');
      this.events.push(['curve', v, t]);
    },
    setTargetAtTime(v, t, k) { this.events.push(['target', v, t, k]); },
    cancelScheduledValues() {}
  });
  const node = (kind, extra = {}) => {
    const n = { kind, context: null, to: [], connect(next) { this.to.push(next); return next; }, disconnect() { this.to.length = 0; }, ...extra };
    n.context = ctx;
    nodes.push(n);
    return n;
  };
  const source = (kind, extra) => {
    const n = node(kind, {
      ...extra,
      start(t = 0) {
        this.from = t;
        // Slow wobblers steer other sounds; they are not heard themselves.
        const hz = this.frequency?.events[0]?.[1] ?? null;
        if (kind === 'osc' && hz >= 40) voices.push({ hz, type: this.type, from: t, node: this });
      },
      stop(t) { this.until = t; }
    });
    return n;
  };
  Object.assign(ctx, {
    currentTime: 0,
    state: 'running',
    sampleRate: 8000,
    destination: node('out'),
    resume() {},
    createOscillator: () => source('osc', { type: 'sine', frequency: param(440), detune: param(), setPeriodicWave() { this.type = 'custom'; } }),
    createBufferSource: () => source('noise', { buffer: null, loop: false, playbackRate: param(1) }),
    createGain: () => node('gain', { gain: param(1) }),
    createBiquadFilter: () => node('filter', { type: 'lowpass', frequency: param(350), Q: param(1), gain: param() }),
    createStereoPanner: () => node('pan', { pan: param() }),
    createWaveShaper: () => node('shape', { curve: null }),
    createDelay: () => node('delay', { delayTime: param() }),
    createConvolver: () => node('room', { buffer: null }),
    createDynamicsCompressor: () => node('comp', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createPeriodicWave: () => ({}),
    createBuffer: (channels, length) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { length, numberOfChannels: channels, getChannelData: (c) => data[c] };
    }
  });
  return { ctx, voices, nodes };
}
