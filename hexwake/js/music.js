'use strict';
// Music: a small synthesiser and eleven tracks for it, made as they play, in the key of the region.
// Four are for the menu and the charted galaxy, four for flying, three for when a hex is attacked.
// A track is told each sixteenth note which bar and step it is on and how hot things are (x: 0 calm, 1 boosting, long chain, or a formidable ship).
G.music = (() => {
  const AEOL = [0, 2, 3, 5, 7, 8, 10], IONI = [0, 2, 4, 5, 7, 9, 11], MIXO = [0, 2, 4, 5, 7, 9, 10], PHRY = [0, 1, 3, 5, 7, 8, 10];
  const MODE = { belt: AEOL, storm: AEOL, grave: AEOL, reef: IONI, home: IONI, forge: MIXO, rift: PHRY }, hz = m => 440 * 2 ** ((m - 69) / 12), { floor, sin, random: rnd, PI, max, min } = Math;

  // ---- Sound: shared reverb and echo, two decks so one track can fade into the next ----
  function studio(ac, dest) {
    const G_ = v => { const g = ac.createGain(); g.gain.value = v; return g; }, out = G_(1), comp = ac.createDynamicsCompressor(); Object.assign(comp.threshold, { value: -13 }); comp.ratio.value = 3.5; comp.attack.value = .006; comp.release.value = .16; out.connect(comp); comp.connect(dest);
    const N = floor(ac.sampleRate * 3.2), ir = ac.createBuffer(2, N, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < N; i++) { const u = i / N, k = .75 - .62 * u; lp += ((rnd() * 2 - 1) - lp) * k; d[i] = lp * (1 - u) ** 2.4 * min(1, i / 900); } } // a hall that darkens as it fades
    const verb = ac.createConvolver(), vg = G_(1.5); verb.buffer = ir; verb.connect(vg); vg.connect(out);
    const echo = ac.createDelay(2), fb = G_(.42), el = ac.createBiquadFilter(), eg = G_(.8), ep = ac.createStereoPanner(); el.type = 'lowpass'; el.frequency.value = 2600; ep.pan.value = .35; echo.delayTime.value = .4; echo.connect(el); el.connect(fb); fb.connect(echo); el.connect(ep); ep.connect(eg); eg.connect(out); const ev = G_(.35); el.connect(ev); ev.connect(verb);
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
    const bend = (k => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; })(3.2);
    // name: [reverb send, echo send, ducks under the kick, level]. Mids carry the tune: phone speakers have no bass.
    const BUS = { pad: [.5, 0, 1, 1.7], arp: [.22, .3, 1, 2.3], bass: [0, 0, 1, .5], grit: [.08, 0, 1, 1], drum: [.05, 0, 0, 1], snare: [.16, 0, 0, 1.5], bell: [.8, .45, 0, 1.7], lead: [.3, .32, 0, 2.3], choir: [.75, .05, 0, 2], stab: [.3, .14, 1, 2.2], sub: [0, 0, 0, .42], air: [.4, 0, 0, 1.8] };
    function deck() {
      const duck = G_(1), bus = {}; duck.connect(out); for (const [k, [v, e, d]] of Object.entries(BUS)) { const b = bus[k] = G_(0); b.connect(d ? duck : out); if (v) { const s = G_(v); b.connect(s); s.connect(verb); } if (e) { const s = G_(e); b.connect(s); s.connect(echo); } }
      const D = { bus, t0: 0, level(v, t, d) { for (const k in bus) { const p = bus[k].gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v * BUS[k][3], t + d); } } };
      // ---- voices ----
      const osc = (type, f, t, e, det = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.start(t); o.stop(e); return o; };
      const amp = (t, v, a, hold, rel, to) => { const g = ac.createGain(), p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.setValueAtTime(v, t + a + hold); p.setTargetAtTime(0, t + a + hold, rel / 4); g.connect(to); return g; };
      const filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; try { b.frequency.automationRate = 'k-rate'; } catch { /* costs a little more there */ } b.connect(to); return b; };
      const K = (to, v) => { const g = G_(v); g.connect(to); return g; };
      const pan = (p, to) => { if (!p) return to; const s = ac.createStereoPanner(); s.pan.value = p; s.connect(to); return s; };
      const hiss = (t, d, v, type, f, q, to, a = .002, f2 = 0) => { const s = ac.createBufferSource(), g = amp(t, v, a, max(0, d * .1), d, to), b = filt(type, f, q, g); if (f2) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + a + d); } s.buffer = nb; s.loop = true; s.connect(b); s.start(t, rnd()); s.stop(t + a + d * 1.6 + .05); };
      D.pad = (F, t, len, o = {}) => { const { v = .05, lo = 420, hi = 1300, a = 1.4, rel = 2.4, type = 'sawtooth', spread = 9 } = o, e = t + len + rel * 1.4, g = amp(t, v, a, max(.05, len - a), rel, bus[o.to || 'pad']), L = [-.75, .75].map(p => { const l = filt('lowpass', lo, .6, pan(p, g)); l.frequency.setValueAtTime(lo, t); l.frequency.linearRampToValueAtTime(hi, t + len * .55); l.frequency.linearRampToValueAtTime(lo * 1.1, t + len + rel * .6); return l; }); for (const f of F) for (const d of [0, 1]) osc(type, f, t, e, (d ? spread : -spread) + G.rand(-2, 2)).connect(L[d]); };
      D.choir = (F, t, len, v = .04, a = 1.2) => { const e = t + len + 2.6, g = amp(t, v, a, max(.05, len - a), 2, bus.choir), m = [[620, 5, 1], [1080, 7, .5], [2500, 9, .22]].map(([f, q, k]) => { const s = G_(k); s.connect(g); return filt('bandpass', f, q, s); }), vib = osc('sine', 4.6 + rnd(), t, e), vd = G_(5); vib.connect(vd); for (const f of F) for (const d of [-7, 6]) { const o = osc('sawtooth', f, t, e, d); vd.connect(o.detune); for (const b of m) o.connect(b); } };
      D.bell = (f, t, v = .06, d = 2.4, p = 0, r = 3.5) => { const g = amp(t, v, .003, 0, d, pan(p, bus.bell)), c = osc('sine', f, t, t + d * 1.5), m = osc('sine', f * r, t, t + d), mg = ac.createGain(); mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * .01, t + d * .5); m.connect(mg); mg.connect(c.frequency); c.connect(g); const g2 = amp(t, v * .35, .003, 0, d * .5, pan(-p, bus.bell)); osc('sine', f * 2.003, t, t + d).connect(g2); };
      D.glass = (f, t, v = .05, d = .9, p = 0) => { const g = amp(t, v, .006, 0, d, pan(p, bus.bell)); osc('triangle', f, t, t + d * 1.5).connect(g); const h = amp(t, v * .3, .004, 0, d * .4, bus.bell); osc('sine', f * 3, t, t + d).connect(h); };
      D.harp = (f, t, v = .06, d = 1, p = 0) => { const g = amp(t, v, .003, 0, d, pan(p, bus.arp)), l = filt('lowpass', f * 6, .7, g); l.frequency.setValueAtTime(f * 7, t); l.frequency.exponentialRampToValueAtTime(f * 1.2, t + d * .6); osc('triangle', f, t, t + d * 1.5).connect(l); osc('sawtooth', f, t, t + d, 4).connect(K(l, .25)); };
      D.pluck = (f, t, d = .2, o = {}) => { const { v = .06, lp = 2600, type = 'sawtooth', p = 0, q = 4, to = 'arp' } = o, g = amp(t, v, .003, d * .2, d, pan(p, bus[to])), l = filt('lowpass', lp, q, g); l.frequency.setValueAtTime(lp, t); l.frequency.exponentialRampToValueAtTime(max(120, lp * .18), t + d); osc(type, f, t, t + d * 1.8, -6).connect(l); osc(type, f, t, t + d * 1.8, 6).connect(l); };
      D.bass = (f, t, d = .22, o = {}) => { const { v = .2, lp = 640, drive = 0, sub = .7, q = 3 } = o, g = amp(t, v, .004, d * .6, .12, bus.bass); let to = g; if (drive) { const w = ac.createWaveShaper(); w.curve = bend; w.connect(g); const gr = amp(t, v * .9, .004, d * .6, .1, bus.grit); w.connect(filt('bandpass', 1500, .7, gr)); to = w; } const l = filt('lowpass', lp, q, to); l.frequency.setValueAtTime(lp * 1.9, t); l.frequency.exponentialRampToValueAtTime(lp * .6, t + d); osc('sawtooth', f, t, t + d + .3, -4).connect(l); osc('square', f, t, t + d + .3, 4).connect(K(l, .5)); if (sub) { const s = amp(t, v * sub, .005, d * .7, .1, bus.sub); osc('sine', f, t, t + d + .3).connect(s); } };
      D.reese = (f, t, d, o = {}) => { const { v = .16, lo = 260, hi = 900 } = o, g = amp(t, v, .02, d - .05, .14, bus.bass), w = ac.createWaveShaper(); w.curve = bend; w.connect(g); w.connect(filt('bandpass', 1300, .7, amp(t, v * .7, .02, d - .05, .12, bus.grit))); const l = filt('lowpass', lo, 2.5, w); l.frequency.setValueAtTime(lo, t); l.frequency.linearRampToValueAtTime(hi, t + d * .5); l.frequency.linearRampToValueAtTime(lo, t + d); for (const c of [-22, 0, 19]) osc('sawtooth', f, t, t + d + .3, c).connect(K(l, .45)); const s = amp(t, v * 1.1, .01, d - .05, .1, bus.sub); osc('sine', f, t, t + d + .3).connect(s); };
      D.sub = (f, t, len, v = .12, a = .6) => { const g = amp(t, v, a, max(.05, len - a), 1.2, bus.sub); osc('sine', f, t, t + len + 1.8).connect(g); osc('triangle', f, t, t + len + 1.8, 5).connect(K(g, .25)); };
      D.lead = (f, t, d, o = {}) => { const { v = .05, type = 'sawtooth', lp = 2400, from = 0, a = .02, vib = 14, to = 'lead' } = o, e = t + d + .7, g = amp(t, v, a, max(.02, d - a), .35, bus[to]), l = filt('lowpass', lp * 1.6, 1.5, g), m = osc('sine', 5.3, t, e), md = ac.createGain(); md.gain.setValueAtTime(0, t); md.gain.linearRampToValueAtTime(vib, t + min(.6, d * .6)); m.connect(md); for (const c of type === 'sine' ? [0] : [-7, 7]) { const q = osc(type, from || f, t, e, c); if (from) q.frequency.exponentialRampToValueAtTime(f, t + min(.28, d * .5)); md.connect(q.detune); q.connect(l); } };
      D.whale = (f1, f2, t, d, v = .05) => { const e = t + d + 1.4, g = amp(t, v, d * .35, d * .25, 1.6, bus.choir), o = osc('sine', f1, t, e), h = osc('triangle', f1, t, e, 6), k = K(g, .4); for (const q of [o, h]) { q.frequency.setValueAtTime(f1, t); q.frequency.exponentialRampToValueAtTime(f2, t + d * .6); q.frequency.exponentialRampToValueAtTime(f2 * .985, t + d); } o.connect(g); h.connect(k); };
      D.stab = (F, t, d = .22, o = {}) => { const { v = .05, lp = 3200 } = o, g = amp(t, v, .004, d * .35, d, bus.stab), l = filt('lowpass', lp, 1, g); l.frequency.setValueAtTime(lp, t); l.frequency.exponentialRampToValueAtTime(lp * .22, t + d * 1.4); const wl = pan(-.7, g), wr = pan(.7, g), ll = filt('highpass', 220, .5, wl), lr = filt('highpass', 220, .5, wr); for (const f of F) { osc('sawtooth', f, t, t + d * 2, 0).connect(l); osc('sawtooth', f, t, t + d * 2, -14).connect(K(ll, .5)); osc('sawtooth', f, t, t + d * 2, 13).connect(K(lr, .5)); } };
      D.brass = (F, t, d, v = .06) => { const g = amp(t, v, .05, max(.02, d - .05), .3, bus.stab), l = filt('lowpass', 500, 1.2, g); l.frequency.setValueAtTime(420, t); l.frequency.linearRampToValueAtTime(2300, t + min(.16, d * .5)); l.frequency.linearRampToValueAtTime(900, t + d); for (const f of F) for (const c of [-8, 8]) osc('sawtooth', f, t, t + d + .6, c).connect(l); };
      D.strings = (f, t, d = .13, v = .04, p = 0) => { const g = amp(t, v, .012, d * .4, d, pan(p, bus.arp)), l = filt('bandpass', max(900, f * 3), .5, g); for (const c of [-9, 9]) osc('sawtooth', f, t, t + d * 2.2, c).connect(l); };
      D.kick = (t, v = .6, o = {}) => { const { f = 160, e = 44, d = .28, click = .12, duck: dk = .45 } = o, g = amp(t, v * .66, .002, .02, d, bus.drum), q = osc('sine', f, t, t + d * 1.6); q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(e, t + .085); q.connect(g); if (click) hiss(t, .022, click * v * 2.6, 'bandpass', 3200, .6, bus.drum); if (dk) { const p = duck.gain; p.setValueAtTime(dk, t); p.linearRampToValueAtTime(1, t + .2); } };
      D.snare = (t, v = .24, o = {}) => { const { f = 1900, d = .17, body = 190 } = o; hiss(t, d, v, 'bandpass', f, .6, bus.snare); hiss(t, d * .6, v * .5, 'highpass', 5200, .7, bus.snare); const g = amp(t, v * .7, .001, .01, .1, bus.snare), q = osc('triangle', body, t, t + .2); q.frequency.exponentialRampToValueAtTime(body * .6, t + .09); q.connect(g); };
      D.clap = (t, v = .2) => { for (const a of [0, .012, .026]) hiss(t + a, a > .02 ? .16 : .02, v, 'bandpass', 1500, 1, bus.snare); };
      D.hat = (t, v = .08, d = .035, p = 0) => hiss(t, d, v * 2.4, 'highpass', 7600, .8, pan(p, bus.drum));
      D.tom = (t, f = 90, v = .5, d = .34) => { const g = amp(t, v * .62, .002, .02, d, bus.snare), q = osc('sine', f * 1.7, t, t + d * 1.6); q.frequency.setValueAtTime(f * 1.7, t); q.frequency.exponentialRampToValueAtTime(f, t + .06); q.connect(g); hiss(t, .07, v * .4, 'bandpass', 1400, .6, bus.snare); };
      D.crash = (t, v = .1, d = 1.6) => { v *= 1.3; hiss(t, d, v, 'highpass', 4200, .5, bus.snare); hiss(t, d * .5, v * .5, 'bandpass', 7200, 1, bus.snare); };
      D.rise = (t, d, v = .05, f1 = 300, f2 = 5200) => { const s = ac.createBufferSource(), g = ac.createGain(), b = filt('bandpass', f1, 1.4, g); g.connect(bus.air); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .95); g.gain.linearRampToValueAtTime(0, t + d); b.frequency.setValueAtTime(f1, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); s.buffer = nb; s.loop = true; s.connect(b); s.start(t, rnd()); s.stop(t + d + .1); };
      D.wind = (t, d, v = .03, f = 500) => { const s = ac.createBufferSource(), g = ac.createGain(), b = filt('bandpass', f, 1.1, g); g.connect(bus.air); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .5); g.gain.linearRampToValueAtTime(0, t + d); b.frequency.setValueAtTime(f * .7, t); b.frequency.linearRampToValueAtTime(f * 1.9, t + d * .5); b.frequency.linearRampToValueAtTime(f * .8, t + d); s.buffer = nb; s.loop = true; s.connect(b); s.start(t, rnd()); s.stop(t + d + .1); };
      D.siren = (f, t, d, v = .03) => { const e = t + d + .5, g = amp(t, v, .08, d - .1, .4, bus.lead), l = filt('bandpass', f * 1.4, 1.4, g), o = osc('sawtooth', f, t, e, -5), o2 = osc('square', f, t, e, 5); for (const q of [o, o2]) { q.frequency.setValueAtTime(f, t); q.frequency.linearRampToValueAtTime(f * 1.5, t + d * .5); q.frequency.linearRampToValueAtTime(f, t + d); q.connect(l); } };
      D.hit = (t, v = .5) => { const g = amp(t, v, .002, .05, 1.1, bus.sub), q = osc('sine', 74, t, t + 1.8); q.frequency.exponentialRampToValueAtTime(27, t + .7); q.connect(g); hiss(t, .5, v * .3, 'lowpass', 700, .5, bus.snare, .002, 120); };
      return D;
    }
    return { deck, echo: s => echo.delayTime.setTargetAtTime(s, ac.currentTime, .2), out };
  }

  // ---- Tracks ----
  // k: { bar, i (0-15), t, x, n(deg, oct) -> Hz, ch(deg, count, lowest midi) -> Hz list, R() -> 0..1, s = seconds per step }
  // P gives chord roots as scale degrees for minor, major and Phrygian regions.
  const pick = (P, k) => (k.minor ? P.m : k.phry ? P.p : P.M), roll = (k, a) => a[k.bar % a.length];
  const T = {};
  const track = (id, o) => { T[id] = { id, ...o }; };

  track('aurora', { name: 'Aurora Drift', set: 'chart', bpm: 62, gain: 1, P: { m: [0, 5, 2, 6], M: [0, 4, 5, 3], p: [0, 1, 5, 0] }, play(D, k) {
    const { bar, i, t, R, s } = k, c = pick(this.P, k)[floor(bar / 2) % 4], L = s * 32;
    if (bar % 2 === 0 && !i) { D.pad(k.ch(c, 4, 52), t, L, { v: .05, lo: 380, hi: 1500, a: 2.4, rel: 3 }); D.sub(k.n(c, -2), t, L - .4, .13, 1.4); if (bar % 8 > 3) D.choir(k.ch(c, 3, 60), t + 1, L - 1.4, .05, 2); if (bar % 4 === 0) D.wind(t, L * 2, .05, 420); }
    if (i % 2 === 0 && R() < .16) D.bell(k.n([0, 2, 4, 7, 9, 4][floor(R() * 6)] + c, 1), t + R() * .04, .035 + R() * .04, 3.2, R() * 1.4 - .7);
    if (i === 4 && bar % 4 === 2) D.whale(k.n(c + 4, 0), k.n(c + (R() < .5 ? 7 : 2), 0), t, s * 14, .035);
    if (i % 4 === 0 && bar % 8 > 1) D.glass(k.n(c + [0, 4, 7, 9][i / 4], 2), t, .012, 1.6, (i - 8) / 9);
  } });
  track('orbit', { name: 'Glass Orbit', set: 'chart', bpm: 78, gain: 1, P: { m: [0, 3, 5, 6], M: [0, 5, 3, 4], p: [0, 5, 1, 0] }, play(D, k) {
    const { bar, i, t, R, s } = k, c = pick(this.P, k)[floor(bar / 2) % 4], L = s * 32, st = bar * 16 + i;
    if (bar % 2 === 0 && !i) { D.pad(k.ch(c, 4, 50), t, L, { v: .04, lo: 320, hi: 1000, a: 1.8, rel: 2.6, type: 'triangle' }); D.sub(k.n(c, -2), t, L - .5, .12, .9); if (bar % 8 === 6) D.choir(k.ch(c, 3, 62), t, L - 1, .035, 2.4); }
    if (i % 2 === 0) { const q = floor(st / 2) % 6, d = [0, 4, 2, 7, 4, 9][q] + c; D.glass(k.n(d, 1), t, .045 + .02 * sin(st * .11), 1.1, .6 * sin(st * .37)); }
    if (i % 2 && bar % 4 > 1 && R() < .4) D.glass(k.n([7, 9, 11, 14][floor(R() * 4)] + c, 1), t, .018, .8, -.5 * sin(st * .37));
    const M = [[[0, 4, 6], [6, 6, 4], [12, 7, 6]], [[2, 4, 10]], [[0, 2, 6], [8, 3, 4], [12, 4, 8]], []][bar % 4]; if (bar % 8 > 3) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 0), t, s * l, { v: .035, type: 'sine', a: .12, vib: 18, lp: 1800 });
    if (bar % 8 === 0 && !i) D.wind(t, L * 2, .035, 700);
  } });
  track('lanterns', { name: 'Far Lanterns', set: 'chart', bpm: 54, gain: 1, P: { m: [0, 0, 5, 5], M: [0, 0, 3, 3], p: [0, 0, 1, 1] }, play(D, k) {
    const { bar, i, t, R, s } = k, c = pick(this.P, k)[floor(bar / 2) % 4], L = s * 32;
    if (bar % 2 === 0 && !i) { D.sub(k.n(c, -2), t, L, .13, 2); D.pad([k.n(c, -1), k.n(c + 4, -1), k.n(c + 8, -1)], t, L, { v: .05, lo: 220, hi: 700, a: 3, rel: 4, spread: 5 }); D.pad(k.ch(c, 3, 64), t + s * 8, L * .7, { v: .02, lo: 600, hi: 2600, a: 3.4, rel: 4, spread: 14 }); }
    if (bar % 4 === 0 && !i) D.wind(t, s * 64, .07, 300);
    if ((i === 2 && bar % 2 === 1) || (i === 10 && bar % 4 === 2)) { const a = [4, 7, 2, 9][floor(R() * 4)], b = a + [2, -2, 3, -3][floor(R() * 4)]; D.whale(k.n(a + c, 0), k.n(b + c, 0), t, s * 12, .05); }
    if (!i || i === 3) D.kick(t, i ? .1 : .16, { f: 70, e: 36, d: .4, click: 0, duck: 0 });
    if (i % 4 === 0 && R() < .34) { const d = [0, 4, 7, 2, 9, 11][floor(R() * 6)] + c, p = R() * 1.6 - .8; D.bell(k.n(d, 1), t, .05, 4, p, 2.76); D.bell(k.n(d, 1), t + s * 3, .022, 4, -p, 2.76); D.bell(k.n(d, 1), t + s * 6, .01, 4, p, 2.76); }
  } });
  track('choir', { name: 'Starlight Choir', set: 'chart', bpm: 68, gain: 1.1, P: { m: [0, 6, 5, 3], M: [0, 4, 3, 5], p: [0, 6, 5, 1] }, play(D, k) {
    const { bar, i, t, R, s } = k, c = pick(this.P, k)[floor(bar / 2) % 4], L = s * 32;
    if (bar % 2 === 0 && !i) { D.choir(k.ch(c, 4, 55), t, L - .6, .06, 1.6); D.choir([k.n(c, -1)], t, L - .6, .04, 1.6); D.sub(k.n(c, -2), t, L - .5, .11, 1); D.pad(k.ch(c, 3, 48), t, L, { v: .03, lo: 300, hi: 800, a: 2, rel: 2.6, type: 'triangle' }); }
    if (bar % 4 === 3) { const a = [0, 2, 4, 7, 9, 11, 14, 11, 9, 7, 4, 2, 4, 7, 9, 14]; D.harp(k.n(c + a[i], 0), t, .05 + .02 * (i % 4 === 0), 1.4, (i - 8) / 9); } else if (i % 4 === 0 && R() < .75) D.harp(k.n(c + [0, 4, 7, 9][(i / 4 + bar) % 4], 0), t, .05, 1.8, R() - .5);
    if (!i && bar % 2 === 1) D.bell(k.n(c + 4, 1), t, .05, 3.4, .3); if (i === 8 && bar % 4 === 1) D.bell(k.n(c + 9, 1), t, .04, 3.4, -.4);
    const M = [[], [[0, 7, 8], [8, 6, 8]], [[0, 4, 14]], [[0, 5, 6], [8, 4, 6], [12, 2, 6]]][bar % 4]; if (bar % 16 > 7) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 1), t, s * l, { v: .022, type: 'triangle', a: .2, vib: 12, lp: 2600, to: 'choir' });
  } });

  track('slip', { name: 'Slipstream', set: 'flight', bpm: 124, gain: 1, P: { m: [0, 5, 3, 6], M: [0, 5, 3, 4], p: [0, 1, 5, 6] }, play(D, k) {
    const { bar, i, t, x, s, R } = k, c = pick(this.P, k)[floor(bar / 2) % 4], B = bar % 16, st = bar * 16 + i, A = k.ch(c, 4, 60), mid = B > 11 && B < 14;
    if (bar % 2 === 0 && !i) D.pad(k.ch(c, 4, 54), t, s * 32, { v: .045, lo: 520, hi: 1500 + x * 900, a: .5, rel: 1.2 });
    const a = [0, 2, 1, 3, 2, 0, 3, 1, 0, 3, 2, 1, 3, 2, 1, 2][i]; D.pluck(A[a] * (st % 64 > 47 ? 2 : 1), t, .17, { v: .05, lp: 1700 + 1500 * sin(st / 40) ** 2 + x * 900, p: i % 2 ? .45 : -.45 });
    if ([0, 3, 6, 8, 11, 14].includes(i)) D.bass(k.n(c, i === 14 ? -1 : -2), t, .17, { v: .17, lp: 480 + x * 220 });
    if (i % 4 === 0 && !mid) D.kick(t, .55); if ((i === 4 || i === 12) && !mid) D.snare(t, .2); if (i % 4 === 2) D.hat(t, .075, .05, .2); if (x && i % 2) D.hat(t, .035, .02, -.3);
    if (B === 11 && i > 7 && i % 2 === 0) D.snare(t, .06 + i * .008); if (B === 13 && !i) D.rise(t, s * 16, .07); if ((B === 0 || B === 14) && !i) D.crash(t, .07);
    if (x && i % 8 === 0) D.lead(k.n(c + [0, 4, 2, 7][floor(st / 8) % 4], 1), t, s * 6, { v: .017, type: 'square', lp: 2600 });
    const M = [[[0, 7, 3], [3, 6, 3], [6, 4, 6]], [[0, 2, 3], [3, 4, 5], [10, 5, 4]], [[0, 7, 3], [3, 9, 3], [6, 7, 6]], [[0, 6, 4], [6, 4, 8]]][bar % 4]; if (B > 3 && B < 12) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 0), t, s * l, { v: .032 + x * .012, lp: 1900 + x * 900 });
  } });
  track('hexrun', { name: 'Hexrunner', set: 'flight', bpm: 128, gain: 1, P: { m: [0, 5, 2, 6], M: [0, 3, 5, 4], p: [0, 1, 0, 6] }, play(D, k) {
    const { bar, i, t, x, s } = k, c = pick(this.P, k)[bar % 4], B = bar % 16, A = k.ch(c, 3, 60), brk = B === 7 || B === 15;
    if (i % 4 === 0 && !(brk && i > 7)) D.kick(t, .6); if (i === 4 || i === 12) D.clap(t, .2); if (i % 4 === 2) D.hat(t, .09, .08); if (i % 2 && (x || B > 7)) D.hat(t, .04, .02, i % 4 === 1 ? .4 : -.4);
    if (i % 4 === 2 || (i === 15 && B % 2)) D.bass(k.n(c, -2), t, .19, { v: .19, lp: 620 + x * 260 }); if (i % 4 === 3 && x) D.bass(k.n(c, -1), t, .09, { v: .1, lp: 900, sub: 0 });
    if ([0, 3, 6, 10, 12].includes(i) && B > 3) D.stab(A, t, i === 10 ? .3 : .16, { v: .032, lp: 2400 + x * 1600 });
    if ([1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1][i]) D.pluck(A[(i * 5 + bar) % 3] * (i % 3 ? 2 : 1), t, .13, { v: .036, lp: 2600, type: 'square', p: sin(i) * .6 });
    if (!i) D.pad(k.ch(c, 4, 52), t, s * 16, { v: .03, lo: 400, hi: 1100, a: .1, rel: .5 });
    const M = [[[0, 7, 3], [3, 6, 3], [6, 4, 4], [10, 2, 2], [12, 4, 4]], [[0, 5, 4], [4, 4, 4], [8, 2, 8]], [[0, 7, 3], [3, 9, 3], [6, 8, 4], [10, 7, 6]], [[0, 6, 6], [8, 4, 3], [11, 5, 5]]][bar % 4]; if (B > 7) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 0), t, s * l, { v: .04, lp: 2200 + x * 1200 });
    if (brk && i > 7) D.snare(t, .05 + (i - 8) * .022, { d: .09 }); if (brk && !i) D.rise(t, s * 16, .08); if ((B === 0 || B === 8) && !i) D.crash(t, .09);
  } });
  track('breaks', { name: 'Ion Breaks', set: 'flight', bpm: 138, gain: 1, P: { m: [0, 3, 5, 6], M: [0, 5, 3, 4], p: [0, 5, 1, 0] }, play(D, k) {
    const { bar, i, t, x, s, R } = k, c = pick(this.P, k)[floor(bar / 2) % 4], B = bar % 16, st = bar * 16 + i, A = k.ch(c, 4, 62);
    if (i === 0 || i === 10 || (i === 7 && bar % 2) || (i === 13 && bar % 4 === 3)) D.kick(t, .58); if (i === 4 || i === 12) D.snare(t, .24, { f: 2100 }); if ([7, 9, 15].includes(i) && R() < .75) D.snare(t, .06, { d: .07 }); if (i % 2 === 0) D.hat(t, i % 4 ? .07 : .045, .03, .25); else if (x || B > 11) D.hat(t, .03, .016, -.35); if (i === 14 && bar % 4 === 1) D.hat(t, .08, .16);
    const bl = [0, -1, 0, 0, -1, 0, 7, -1, 0, 0, -1, 4, 0, -1, 2, 0][i]; if (bl >= 0) D.bass(k.n(c + bl, -2), t, .1, { v: .16, lp: 520 + 200 * sin(st / 24) + x * 260, q: 5 });
    if (bar % 2 === 0 && !i) D.pad(k.ch(c, 4, 55), t, s * 32, { v: .04, lo: 380, hi: 1700, a: .8, rel: 1.4 });
    if ([0, 3, 6, 9, 12, 14].includes(i) && B > 1) D.bell(A[(i + bar) % 4] * 2, t, .026 + x * .01, .7, sin(st) * .6, 2); if (x && i % 2 === 0) D.pluck(A[(i / 2) % 4] * 2, t, .12, { v: .03, lp: 3400, p: -.3 });
    const M = [[[0, 4, 8], [8, 7, 8]], [[0, 6, 12]], [[0, 4, 6], [6, 5, 4], [10, 7, 6]], [[0, 9, 4], [4, 7, 12]]][bar % 4]; if (B > 7) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 0), t, s * l, { v: .03, lp: 2000, type: 'square', vib: 20 });
    if (B === 15 && i > 3) D.snare(t, .04 + i * .009, { d: .07, body: 160 + i * 8 }); if (B === 7 && !i) D.rise(t, s * 16, .07); if (B % 8 === 0 && !i) D.crash(t, .08);
  } });
  track('low', { name: 'Low Orbit', set: 'flight', bpm: 106, gain: 1, P: { m: [0, 6, 5, 4], M: [0, 4, 5, 3], p: [0, 1, 6, 0] }, play(D, k) {
    const { bar, i, t, x, s, R } = k, c = pick(this.P, k)[floor(bar / 2) % 4], B = bar % 16, A = k.ch(c, 4, 57);
    if (i === 0 || (i === 6 && bar % 2) || i === 10) D.kick(t, .62, { d: .34 }); if (i === 8) { D.snare(t, .24, { d: .22 }); D.clap(t, .12); } if (i % 2 === 0) D.hat(t, .05, .03, .2); if (bar % 4 === 3 && i > 11) for (const a of [0, s / 3, s * 2 / 3]) D.hat(t + a, .05, .015, -.2); if (x && i % 2) D.hat(t, .035, .018, -.3);
    if (i === 0 || i === 6 || i === 11) D.bass(k.n(c + (i === 11 ? 4 : 0), -2), t, i ? .3 : .42, { v: .2, lp: 360 + x * 200, sub: 1 });
    if (bar % 2 === 0 && !i) D.pad(k.ch(c, 4, 52), t, s * 32, { v: .05, lo: 500, hi: 1900, a: .3, rel: 1.4, spread: 14 });
    if ([2, 5, 7, 10, 13].includes(i)) D.pluck(A[(i + bar) % 4], t, .1, { v: .05, lp: 2100 + x * 900, type: 'square', p: i % 2 ? .4 : -.4, q: 7 }); if (x) D.pluck(A[i % 4] * 2, t, .09, { v: .024, lp: 3000, p: sin(i * 2) * .6 });
    const M = [[[0, 4, 6], [6, 2, 2], [8, 4, 8]], [[4, 7, 4], [8, 6, 8]], [[0, 4, 6], [6, 5, 2], [8, 2, 8]], [[0, 1, 4], [4, 2, 4], [8, 0, 8]]][bar % 4]; if (B > 3) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 1), t, s * l, { v: .028, type: 'triangle', lp: 2600, vib: 22, a: .03 });
    if (B === 15 && !i) D.rise(t, s * 16, .06); if (B === 0 && !i) D.crash(t, .07);
  } });

  track('alert', { name: 'Red Alert', set: 'raid', bpm: 144, gain: 1, P: { m: [0, 0, 5, 4], p: [0, 0, 1, 0] }, play(D, k) {
    const { bar, i, t, x, s } = k, c = pick(this.P, k)[floor(bar / 2) % 4], B = bar % 16, st = bar * 16 + i, f = k.n(c, -2);
    if (i % 4 === 0 || i === 14 || (x && i === 7)) D.kick(t, .64, { f: 190, click: .2 }); if (i === 4 || i === 12) { D.snare(t, .28, { f: 1700, d: .2 }); } D.hat(t, i % 4 === 2 ? .08 : .03, i % 4 === 2 ? .06 : .018, i % 2 ? .3 : -.3);
    const o = [0, 0, 12, 0, 0, 10, 0, 0, 12, 0, 0, 3, 0, 0, 1, 0][i]; D.bass(f * 2 ** (o / 12), t, .09, { v: i % 4 ? .13 : .17, lp: 700 + 700 * sin(st / 32) ** 2 + x * 400, drive: 1, sub: i % 2 ? 0 : .5, q: 6 });
    if (bar % 4 === 3 && (i === 0 || i === 8)) D.siren(k.n(0, 0), t, s * 7.4, .045); if (bar % 2 === 1 && [0, 3, 6].includes(i)) D.stab([k.n(c, 0), k.n(c + 2, 0), k.n(c, 0) * 1.4142], t, .14, { v: .035, lp: 2800 });
    if (bar % 4 === 2 && i % 4 === 0) { D.pluck(k.n(7, 1), t, .08, { v: .035, lp: 4200, type: 'square', p: -.5 }); D.pluck(k.n(7, 1) * 1.0595, t + s, .08, { v: .03, lp: 4200, type: 'square', p: .5 }); }
    if (bar % 2 === 0 && !i) D.choir([k.n(c, -1), k.n(c + 2, -1), k.n(c + 4, -1)], t, s * 31, .045, .3);
    const M = [[[0, 7, 2], [3, 6, 2], [6, 7, 2], [8, 8, 4], [12, 7, 4]], [[0, 4, 4], [6, 5, 2], [8, 4, 8]], [[0, 7, 2], [3, 9, 2], [6, 8, 2], [8, 7, 8]], [[0, 6, 3], [3, 5, 3], [6, 4, 10]]][bar % 4]; if (B > 7 || x) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 0), t, s * l, { v: .04 + x * .012, lp: 2600, from: k.n(d - 1, 0) });
    if (x && i % 2 === 0) D.pluck(k.ch(c, 3, 72)[(i / 2) % 3], t, .09, { v: .04, lp: 4000, p: sin(i) * .7 }); if (B === 7 || B === 15) { if (!i) D.rise(t, s * 16, .1); if (i > 7) D.snare(t, .06 + (i - 8) * .025, { d: .08 }); } if (B % 8 === 0 && !i) { D.crash(t, .12); D.hit(t, .4); }
  } });
  track('line', { name: 'Hold the Line', set: 'raid', bpm: 132, gain: .9, P: { m: [0, 6, 5, 4], p: [0, 1, 0, 6] }, play(D, k) {
    const { bar, i, t, x, s } = k, c = pick(this.P, k)[floor(bar / 2) % 4], B = bar % 16, A = k.ch(c, 3, 62), low = k.n(c, -1);
    const ac = { 0: 1, 3: .6, 6: .8, 8: .9, 11: .6, 14: .8 }[i]; if (ac) D.tom(t, i % 8 ? 84 : 62, .5 * ac, .36); if (x && i % 2) D.tom(t, 120 + (i % 4) * 14, .16, .16); if (i === 0 || i === 8) D.kick(t, .5, { f: 120, d: .4, duck: .7 }); if (i === 4 || i === 12) D.snare(t, .16, { f: 1500, d: .24, body: 150 });
    D.strings(A[[0, 2, 1, 2, 0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 1, 2][i]], t, .11, i % 4 ? .035 : .055, .35); if (i % 2 === 0) D.strings(low, t, .14, i % 4 ? .06 : .085, -.35); if (x || B > 7) D.strings(A[[2, 1, 0, 1][i % 4]] * 2, t, .09, .022 + x * .012, -.5);
    if (i % 2 === 0) D.bass(k.n(c, -2), t, .13, { v: i % 4 ? .1 : .15, lp: 420 + x * 200, sub: .8 });
    if (bar % 2 === 0 && !i) { D.brass([k.n(c, -1), ...k.ch(c, 3, 55)], t, s * 5, .05); D.choir(k.ch(c, 4, 57), t, s * 31, .05 + x * .015, .5); D.hit(t, .3); } if (bar % 4 === 3 && [8, 10, 12, 14].includes(i)) D.brass(k.ch(c + (i - 8) / 2, 3, 57), t, s * 1.7, .035 + i * .0016);
    const M = [[[0, 4, 6], [6, 5, 2], [8, 7, 8]], [[0, 6, 4], [4, 5, 4], [8, 4, 8]], [[0, 4, 6], [6, 5, 2], [8, 9, 8]], [[0, 8, 4], [4, 7, 4], [8, 6, 4], [12, 5, 4]]][bar % 4]; if (B > 7) for (const [p, d, l] of M) if (p === i) { D.brass([k.n(d, 0)], t, s * l, .055); if (x) D.lead(k.n(d, 1), t, s * l, { v: .03, lp: 3000 }); }
    if ((B === 7 || B === 15) && i > 3) D.snare(t, .03 + i * .011, { d: .08, f: 2300 }); if ((B === 6 || B === 14) && i === 8) D.rise(t, s * 24, .08, 700, 7000); if (B % 8 === 0 && !i) D.crash(t, .12, 2.2);
  } });
  track('breach', { name: 'Breach', set: 'raid', bpm: 172, gain: 1.05, P: { m: [0, 0, 5, 6], p: [0, 0, 1, 6] }, play(D, k) {
    const { bar, i, t, x, s, R } = k, c = pick(this.P, k)[floor(bar / 2) % 4], B = bar % 16, st = bar * 16 + i;
    if (i === 0 || i === 10 || (i === 6 && bar % 4 === 3)) D.kick(t, .66, { f: 200, d: .2, click: .22 }); if (i === 4 || i === 12) D.snare(t, .32, { f: 2000, d: .16, body: 210 }); if ((i === 7 || i === 15) && bar % 2) D.snare(t, .09, { d: .06 }); if (x && (i === 9 || i === 14)) D.snare(t, .1, { d: .06 }); if (i % 2 === 0) D.hat(t, i % 4 ? .085 : .05, .03, .25); else D.hat(t, .03, .014, -.3); if (x && i % 4 === 0) D.hat(t, .06, .2, .1);
    if (i % 8 === 0) { const d = [[0, 0], [-1, 2], [0, 4], [3, 1]][bar % 4][i / 8]; D.reese(k.n(c + d, -2), t, s * (i ? 6.6 : 7.6), { v: .15, lo: 240, hi: 800 + x * 700 + 400 * sin(st / 20) }); }
    if ((i === 3 || i === 11) && B > 3) D.stab(k.ch(c, 3, 60), t, .12, { v: .035, lp: 3000 + x * 1200 }); if (bar % 4 === 2 && i % 4 === 0) { D.pluck(k.n(4, 1), t, .07, { v: .034, lp: 4600, type: 'square', p: -.6 }); D.pluck(k.n(4, 1) * 1.4142, t + s * 2, .07, { v: .03, lp: 4600, type: 'square', p: .6 }); }
    if (bar % 4 === 0 && !i) D.pad(k.ch(c, 4, 53), t, s * 62, { v: .035, lo: 300, hi: 1300, a: 1, rel: 1.4 }); if (x && i % 2 === 0) D.pluck(k.ch(c, 4, 70)[(st / 2) % 4], t, .08, { v: .035, lp: 3800, p: sin(st) * .6 });
    const M = [[[0, 7, 6], [6, 6, 2], [8, 4, 8]], [], [[0, 7, 4], [4, 9, 4], [8, 8, 8]], [[0, 4, 12]]][bar % 4]; if (B > 7) for (const [p, d, l] of M) if (p === i) D.lead(k.n(d, 0), t, s * l, { v: .04, lp: 2400, from: k.n(d + 1, 0), type: x ? 'sawtooth' : 'square' });
    if (B === 15 && i > 3) D.snare(t, .05 + i * .012, { d: .06, body: 180 + i * 6 }); if (B % 8 === 7 && !i) D.rise(t, s * 16, .1); if (B % 8 === 0 && !i) { D.crash(t, .11); D.hit(t, .35); }
  } });

  // ---- Player ----
  const LEVEL = { chart: 1, flight: 1, raid: 1 }; // how loud each kind plays
  const SETS = { chart: 'Menu and galaxy', flight: 'Flight', raid: 'Under attack' }, of = set => Object.values(T).filter(q => q.set === set);
  let st = null, decks = [], di = 0, cur = null, set = '', x = 0, biome = null, held = '', back = '', last = {}; // held: a track being tried out in Settings
  const info = (b, dark) => { const id = b && b.id || 'home', m = dark && MODE[id] !== PHRY ? AEOL : MODE[id] || IONI; return { m, root: 60 + (b && b.root || 0), minor: m === AEOL, phry: m === PHRY }; };
  // What a track needs to know about this step. Chords are folded into one octave from lo, so they move as little as they can.
  function ctx(tr, b, step, t, hot) {
    const q = info(b, tr.set === 'raid'), bar = floor(step / 16), i = step % 16, n = (d, o = 0) => hz(q.root - 12 + q.m[((d % 7) + 7) % 7] + 12 * (floor(d / 7) + o) + 12);
    let seed = (step * 7919 + 13) >>> 0; const R = () => { seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 >>> 0; return ((seed ^ seed >>> 14) >>> 0) % 10007 / 10007; };
    const ch = (d, c, lo) => Array.from({ length: c }, (_, j) => { let m = q.root + q.m[(((d + j * 2) % 7) + 7) % 7]; while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; }).sort((a, z) => a - z).map(hz);
    return { bar, i, t, x: hot, s: 60 / tr.bpm / 4, n, ch, R, minor: q.minor, phry: q.phry };
  }
  function choose(s) { const want = held || G.save.set.trk[s]; if (want && T[want]) return T[want]; if (back && T[back].set === s) { const q = T[back]; back = ''; return q; } const L = of(s).filter(q => q.id !== last[s]); return L[floor(rnd() * L.length)]; }
  function start(tr, now) { const A = decks[di]; if (cur) { A.level(0, now, cur.tr.set === tr.set ? .5 : 1.1); di = 1 - di; } const D = decks[di]; D.level(tr.gain * LEVEL[tr.set], now + .02, tr.set === 'chart' ? 1.6 : .25); st.echo(60 / tr.bpm * .75); cur = { tr, D, step: 0, next: now + .06 }; last[tr.set] = tr.id; }
  return {
    T, SETS, LEVEL, of, studio, ctx,
    // Called with the running audio context; returns nothing until there is sound.
    init(ac, dest) { st = studio(ac, dest); decks = [st.deck(), st.deck()]; },
    // what is wanted now: a set of tracks, how hot, and the region whose key to play in
    want(s, hot, b) { x = hot; if (b) biome = b; if (s === set) return; set = s; if (!held) this.fresh = 1; },
    off() { set = ''; },
    tick(now, ahead) {
      if (!st) return; if (!set && !held) { if (cur) { decks[di].level(0, now, .6); cur = null; } return; } if (!cur || this.fresh) { this.fresh = 0; const tr = choose(held ? T[held].set : set); if (!cur || cur.tr !== tr) start(tr, now); }
      if (cur.next < now) cur.next = now + .05; const s = 60 / cur.tr.bpm / 4; while (cur.next < now + ahead) { cur.tr.play(cur.D, ctx(cur.tr, biome, cur.step++, cur.next, held && T[held].set !== set ? 1 : x)); cur.next += s; }
    },
    // Settings: hear a choice at once; null goes back to what belongs here.
    try(id) { const was = held; held = id && T[id] ? id : ''; if (held === was) return; if (!was) back = cur ? cur.tr.id : ''; this.fresh = 1; },
    get now() { return cur && cur.tr; }, get set() { return set; },
  };
})();
