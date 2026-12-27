// The sound of the fountains, the small noises of play and the tune of the fair, all made here from
// noise and plain notes: no files to load.
// Browsers keep a page silent until it is touched, so nothing is built before the first tap.
const REACH = 11; // metres; further away a fountain is not heard

export function makeSound(isMuted) {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  let ctx = null, out = null, pan = null, level = 0;

  const loop = (buffer, ...chain) => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    [source, ...chain, out].reduce((a, b) => (a.connect(b), b));
    source.start();
  };
  const filter = (type, frequency, Q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    return f;
  };
  const gain = (v) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };

  function build() {
    ctx = new Context();
    pan = ctx.createStereoPanner?.() ?? gain(1);
    out = gain(0);
    out.connect(pan).connect(ctx.destination);
    const rate = ctx.sampleRate;
    const noise = ctx.createBuffer(1, rate * 3, rate), n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    loop(noise, filter("bandpass", 750, 0.5), gain(0.22));
    loop(noise, filter("highpass", 2600), filter("lowpass", 6500), gain(0.05));
    // bubbles: short notes that slide up as they close; written round the end so the loop has no seam
    const drops = ctx.createBuffer(1, Math.floor(rate * 4.3), rate), d = drops.getChannelData(0);
    for (let k = 0; k < 190; k++) {
      const at = Math.floor(Math.random() * d.length), f = 380 + 1500 * Math.random() ** 2, long = 0.02 + 0.06 * Math.random(), loud = 0.08 + 0.3 * Math.random() ** 3;
      const len = Math.floor(long * 5 * rate);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / rate;
        phase += (2 * Math.PI * f * (1 + t * 3.2)) / rate;
        d[(at + i) % d.length] += Math.sin(phase) * loud * Math.exp(-t / long) * Math.min(1, t * 900);
      }
    }
    loop(drops, gain(0.55));
  }
  const wake = () => {
    if (!Context || isMuted()) return;
    if (!ctx) build();
    if (ctx.state === "suspended" && !document.hidden) ctx.resume();
  };
  // ---------- play ----------
  // One plucked note: `slide` bends it, 2 is an octave up by the end.
  function note(f, { at = 0, long = 0.2, loud = 0.2, type = "triangle", slide = 1 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = gain(0);
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + long);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, t + long);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + long + 0.02);
  }
  const run = (list, step, more = {}) => list.forEach((f, i) => note(f, { at: i * step, ...more }));
  const SOUNDS = {
    pop: () => note(420, { long: 0.12, slide: 2.2 }),
    tick: () => note(660, { long: 0.09, loud: 0.14 }),
    go: () => run([523, 784], 0.08, { long: 0.28, loud: 0.2 }),
    coin: () => run([988, 1319], 0.07, { long: 0.22, loud: 0.12 }),
    good: () => run([659, 880], 0.05, { long: 0.16, loud: 0.15 }),
    rare: () => run([523, 659, 784, 1047, 1319], 0.07, { long: 0.5, loud: 0.15 }),
    win: () => run([523, 659, 784, 659, 784, 1047], 0.11, { long: 0.4, loud: 0.18 }),
    bad: () => note(210, { long: 0.28, loud: 0.2, type: "sawtooth", slide: 0.55 }),
    whoosh: () => note(300, { long: 0.35, loud: 0.12, type: "sine", slide: 3 }),
    boom: () => { note(120, { long: 0.5, loud: 0.22, type: "sine", slide: 0.4 }); note(1500, { at: 0.02, long: 0.3, loud: 0.03, slide: 0.5 }); },
  };
  // The tune: a five-note scale over four chords, a little different every time round.
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880], BASS = [130.81, 98, 110, 87.31];
  let tune = null;
  function music(on) {
    clearInterval(tune?.timer);
    tune = null;
    if (!on) return;
    const beat = 0.2;
    let next = 0, k = 0, step = 2;
    const ahead = () => {
      if (!ctx || ctx.state !== "running" || isMuted()) { next = 0; return; }
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      while (next < ctx.currentTime + 0.5) {
        const at = next - ctx.currentTime, bar = Math.floor(k / 8) % 4;
        if (k % 8 === 0) note(BASS[bar], { at, long: 0.5, loud: 0.1, type: "sine" });
        if (k % 8 === 4) note(BASS[bar] * 1.5, { at, long: 0.35, loud: 0.07, type: "sine" });
        if (k % 2 === 0 || Math.random() < 0.3) {
          step = Math.max(0, Math.min(4, step + Math.round((Math.random() - 0.5) * 3)));
          note(SCALE[step], { at, long: 0.28, loud: 0.055 });
        }
        next += beat;
        k++;
      }
    };
    tune = { timer: setInterval(ahead, 150) };
  }

  for (const type of ["pointerup", "keydown", "touchend"]) addEventListener(type, wake, { passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? ctx?.suspend() : wake()));

  return {
    wake, music,
    play(name) { if (ctx?.state === "running" && !isMuted()) SOUNDS[name]?.(); },
    // how loud the nearest fountain is where one stands, and on which side
    listen(sources, x, z, yaw) {
      let best = 0, side = 0;
      for (const s of sources ?? []) {
        const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz), near = Math.max(0, d - s.size / 2);
        const k = (Math.max(0, 1 - near / REACH) ** 2 / (1 + near * 0.35)) * Math.min(1, 0.45 + s.size * 0.16);
        if (k > best) {
          best = k;
          side = d > 0.3 ? (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d : 0;
        }
      }
      level = isMuted() ? 0 : best * 0.5;
      if (!ctx) return;
      out.gain.setTargetAtTime(level, ctx.currentTime, 0.12);
      pan.pan?.setTargetAtTime(side * 0.6, ctx.currentTime, 0.12);
    },
    get state() { return { on: ctx?.state ?? "none", level }; },
  };
}
