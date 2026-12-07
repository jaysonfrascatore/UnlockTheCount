/* Marble sounds, made in the browser (no files): a glass clink when a marble lands, a knock on the
   table and a wooden roll. Ported from The 29th Vote. Browsers only allow sound after a tap or click,
   so MarbleSound.unlock() runs on the first one. */
(function () {
let actx = null, on = true, outBus = null;
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } } return actx; }
function unlock() { const a = audio(); if (a && a.state === "suspended") a.resume().catch(() => {}); }
["pointerdown", "keydown", "touchstart"].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));
const canPlay = () => on && actx && actx.state === "running";
const SFX = (() => {
  const noiseCache = new WeakMap();
  function noise(ctx) {
    if (!noiseCache.has(ctx)) {
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseCache.set(ctx, b);
    }
    return noiseCache.get(ctx);
  }
  function panner(ctx, dest, from, to, t0, dur) {
    if (!ctx.createStereoPanner) return dest;
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(from, t0); p.pan.linearRampToValueAtTime(to, t0 + dur);
    p.connect(dest); return p;
  }
  // Glass marble hitting glass marble: short noise tick + inharmonic ringing modes
  function clink(ctx, dest, t, vol = 1, pan = 0) {
    const out = panner(ctx, dest, pan, pan, t, 0.01);
    const f0 = 2500 + Math.random() * 500;
    [[1, 1, .42], [2.76, .5, .24], [5.40, .28, .12], [8.93, .12, .07]].forEach(([r, a, dec]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f0 * r * (1 + (Math.random() - .5) * .015);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11 * a * vol, t + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(out); o.start(t); o.stop(t + dec + 0.02);
    });
    const n = ctx.createBufferSource(); n.buffer = noise(ctx);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 4500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.1 * vol, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.006);
    n.connect(hp).connect(ng).connect(out); n.start(t, Math.random()); n.stop(t + 0.01);
  }
  // A marble settling into place: one hit and a couple of quick rattles
  function settle(ctx, dest, t, pan = 0) {
    clink(ctx, dest, t, 1, pan);
    clink(ctx, dest, t + 0.085, 0.42, pan);
    clink(ctx, dest, t + 0.14, 0.2, pan);
    clink(ctx, dest, t + 0.175, 0.09, pan);
  }
  // Glass marble landing on a wooden tabletop: dull knock + a little glass tick
  function knock(ctx, dest, t, vol = 1, pan = 0) {
    const out = panner(ctx, dest, pan, pan, t, 0.01);
    const n = ctx.createBufferSource(); n.buffer = noise(ctx);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(2.6 * vol, t + 0.001);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    [[210, 7, 1], [520, 6, .55], [1250, 4, .25]].forEach(([f, q, a]) => {
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
      const g = ctx.createGain(); g.gain.value = a;
      env.connect(bp).connect(g).connect(out);
    });
    n.connect(env); n.start(t, Math.random()); n.stop(t + 0.2);
    clink(ctx, dest, t + 0.002, 0.12 * vol, pan);
  }
  // Rolling on a wooden table: a soft, hollow rumble from the tabletop's low body resonances,
  // with a gentle wobble from the marble turning over, plus a few faint contacts. No hiss.
  function roll(ctx, dest, t0, dur, profile = "accel", panFrom = 0, panTo = 0, vol = 1) {
    const sr = ctx.sampleRate, N = Math.ceil(dur * sr);
    const speed = u => profile === "accel" ? 0.35 + 0.65 * Math.pow(u, 1.3) : 1 - 0.7 * Math.pow(u, 0.8);
    const env = u => Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.18);
    // Excitation: brown-ish noise (smooth, low) shaped by speed, plus sparse soft contacts
    const buf = ctx.createBuffer(1, N, sr), d = buf.getChannelData(0);
    let last = 0, phase = 0;
    for (let i = 0; i < N; i++) {
      const u = i / N, sp = speed(u);
      last = 0.985 * last + 0.06 * (Math.random() * 2 - 1);            // brown noise
      phase += (6 + 16 * sp) / sr;                                      // turning-over wobble
      const wob = 0.75 + 0.25 * Math.sin(2 * Math.PI * phase) + 0.1 * Math.sin(4.3 * Math.PI * phase);
      d[i] = last * sp * wob * env(u);
    }
    let t = 0;
    while (t < dur) {
      const u = t / dur, sp = speed(u);
      t += -Math.log(1 - Math.random()) / (20 + 70 * sp);
      const i0 = Math.floor(t * sr); if (i0 >= N) break;
      const a = (0.2 + 0.5 * Math.random()) * 0.35 * sp * env(u);
      for (let k = 0; k < 90 && i0 + k < N; k++) d[i0 + k] += a * (Math.random() * 2 - 1) * Math.exp(-k / 14);
    }
    const src = ctx.createBufferSource(); src.buffer = buf;
    const out = panner(ctx, dest, panFrom, panTo, t0, dur);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.5;
    const master = ctx.createGain(); master.gain.value = 1.1 * vol;
    master.connect(out);
    src.connect(lp);
    // hollow wooden-table body: a few low resonances
    [[95, 5, .7], [165, 7, 1], [260, 8, .8], [410, 6, .7], [620, 5, .4]].forEach(([f, q, a]) => {
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
      const g = ctx.createGain(); g.gain.value = a;
      lp.connect(bp).connect(g).connect(master);
    });
    const dry = ctx.createGain(); dry.gain.value = 0.25; lp.connect(dry).connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }
  return { clink, settle, knock, roll };
})();


function bus() {
  if (!outBus) { outBus = actx.createGain(); outBus.gain.value = 0.9; const lim = actx.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 12; outBus.connect(lim).connect(actx.destination); }
  return outBus;
}
const panAt = x => Math.max(-1, Math.min(1, (x / window.innerWidth) * 2 - 1)) * 0.8;
window.MarbleSound = {
  unlock, panAt,
  get on() { return on; }, set on(v) { on = !!v; },
  ready: () => canPlay(),
  clink: x => { if (canPlay()) SFX.settle(actx, bus(), actx.currentTime, panAt(x)); },
  tap: (x, vol = 1) => { if (canPlay()) SFX.knock(actx, bus(), actx.currentTime, vol, panAt(x)); },
  roll: (ms, profile, from, to) => { if (canPlay()) SFX.roll(actx, bus(), actx.currentTime, ms / 1000, profile, from, to); }
};
})();
