'use strict';
// Core: namespace, math, colour, camera, save data.
window.G = { TITLE: 'HEXWAKE' };
(() => {
  const { exp, floor, imul, sin, cos, tan, PI } = Math;
  Object.assign(G, {
    TAU: PI * 2,
    clamp: (v, a = 0, b = 1) => v < a ? a : v > b ? b : v,
    lerp: (a, b, t) => a + (b - a) * t,
    damp: (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)),
    smooth: (a, b, x) => { x = G.clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); },
    rand: (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a),
    pick: a => a[floor(Math.random() * a.length)],
    // A quantity, kept short: 88,888 then 194k, 1.94M, 19.4M, 194M, 1.94B. Rounded down, so that a purse never looks fuller than it is; up for a price.
    fmt: (n, up) => { n = Math.round(n); if (Math.abs(n) < 1e5) return n.toLocaleString('en-US'); let i = 0, d = 1e3; while (Math.abs(n) >= d * 1e3 && i < 3) { d *= 1e3; i++; } const v = Math.abs(n) / d, k = v < 10 ? 100 : v < 100 ? 10 : 1, q = (up ? Math.ceil : Math.floor)(n * k / d) / k; return q >= 1e3 && i < 3 ? q / 1e3 + 'kMBT'[i + 1] : q + 'kMBT'[i]; },
    pts: n => Math.round(n).toLocaleString('en-US'), // a score, always in full
    time: s => `${floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`,
    ease: {
      out: t => 1 - (1 - t) ** 3,
      back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
      inOut: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
    },
    $: id => document.getElementById(id),
  });

  // Seeded RNG (mulberry32) with helpers.
  G.rng = seed => {
    let s = seed >>> 0;
    const f = () => { s = s + 0x6D2B79F5 | 0; let t = imul(s ^ s >>> 15, 1 | s); t = t + imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.r = (a, b) => a + (b - a) * f();
    f.i = (a, b) => floor(a + (b - a + 1) * f());
    f.pick = a => a[floor(f() * a.length)];
    f.chance = p => f() < p;
    f.weighted = o => { const e = Object.entries(o).filter(x => x[1] > 0); let t = f() * e.reduce((a, x) => a + x[1], 0); for (const [k, w] of e) if ((t -= w) <= 0) return k; return e[0][0]; };
    return f;
  };
  G.hash = (a, b = 0, c = 0) => { let h = imul(a + 374761, 668265263) ^ imul(b + 91138, 2246822519) ^ imul(c + 5431, 3266489917); h = imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };

  // Colours: '#rrggbb' -> linear rgb array with .p = packed 24-bit float (for shader accents) and .css.
  const cache = {};
  G.pack = c => floor(G.clamp(c[0]) * 255) * 65536 + floor(G.clamp(c[1]) * 255) * 256 + floor(G.clamp(c[2]) * 255);
  G.col = h => {
    if (cache[h]) return cache[h];
    const n = parseInt(h.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2);
    c.p = G.pack(c); c.css = h; return cache[h] = c;
  };

  // Quaternions
  G.qAxis = (x, y, z, a) => { const s = sin(a / 2) / (Math.hypot(x, y, z) || 1); return [x * s, y * s, z * s, cos(a / 2)]; };
  G.qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  G.qEuler = (yaw, pitch, roll) => G.qMul(G.qMul(G.qAxis(0, 1, 0, yaw), G.qAxis(1, 0, 0, pitch)), G.qAxis(0, 0, 1, roll));
  G.Q0 = [0, 0, 0, 1];
  G.qRot = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };

  // Camera in render space (x right, y up, -z forward).
  const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); };
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  G.cam = {
    eye: [0, 10, 12], tgt: [0, 0, -20], roll: 0, fov: 1, asp: 1, shift: [0, 0], vp: new Float32Array(16), R: [1, 0, 0], U: [0, 1, 0], F: [0, 0, -1],
    update() {
      const F = nrm([this.tgt[0] - this.eye[0], this.tgt[1] - this.eye[1], this.tgt[2] - this.eye[2]]);
      let R = nrm(crs(F, [0, 1, 0])), U = crs(R, F);
      if (this.roll) { const c = cos(this.roll), s = sin(this.roll), r = R, u = U; R = r.map((v, i) => v * c + u[i] * s); U = u.map((v, i) => v * c - r[i] * s); }
      this.R = R; this.U = U; this.F = F;
      const e = this.eye, n = .5, f = 700, g = 1 / tan(this.fov / 2), a = (f + n) / (n - f), b = 2 * f * n / (n - f);
      const tx = -dot(R, e), ty = -dot(U, e), tz = dot(F, e), gx = g / this.asp, m = this.vp;
      m[0] = gx * R[0]; m[4] = gx * R[1]; m[8] = gx * R[2]; m[12] = gx * tx;
      m[1] = g * U[0]; m[5] = g * U[1]; m[9] = g * U[2]; m[13] = g * ty;
      m[2] = -a * F[0]; m[6] = -a * F[1]; m[10] = -a * F[2]; m[14] = a * tz + b;
      m[3] = F[0]; m[7] = F[1]; m[11] = F[2]; m[15] = -tz;
      const [sx, sy] = this.shift; if (sx || sy) for (let i = 0; i < 16; i += 4) { m[i] += sx * m[i + 3]; m[i + 1] += sy * m[i + 3]; } // off-centre view
    },
    project(x, y, z) { // -> css pixels + clip w
      const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * innerWidth, y: (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * innerHeight, w };
    },
    ray(px, py) { // css pixels -> world direction
      const t = tan(this.fov / 2), x = (px / innerWidth * 2 - 1) * t * this.asp, y = (1 - py / innerHeight * 2) * t;
      return nrm([0, 1, 2].map(i => this.F[i] + this.R[i] * x + this.U[i] * y));
    },
  };

  // Save data
  const KEY = 'hexwake.save';
  const fresh = () => ({
    v: 1, dust: 0, ore: 0, cores: 0, up: {}, sectors: {}, weapon: 'pulse', livery: 'ember', ship: 'wayfarer', own: {}, got: {}, cursor: '1,0', at: '', lives: 0,
    stats: { runs: 0, gems: 0, rocks: 0, near: 0, chain: 0, dist: 0, time: 0, clean: 0, lost: 0, suns: 0, boost: 0 }, tut: 0, tips: {}, raid: null, war: { n: 0, gap: 0, won: 0, downs: 0, aces: {} }, pilot: { lv: 1, xp: 0 }, boost: { gem: [], xp: [] }, daily: { day: 0, n: 0, wins: 0, dry: 0, key: '', got: 0, news: 0, met: 0, streak: 0, last: 0, made: 0, finds: 0, hold: {}, done: [], salt: 0 }, share: { id: '', met: 0, from: '', gift: 1, asked: 0, thanked: 0, told: 0, day: 0, n: 0, bday: 0, bn: 0, friends: [], claimed: null, hexed: 0, duels: [], nick: '', open: [] },
    set: { music: .6, sfx: .8, shake: 1, flash: 1, steer: 1, quality: 'auto', ghost: 1, trk: { chart: '', flight: '', raid: '' } },
    ghosts: {}, badges: {}, best: {}, evt: { wk: 0, key: '', tw: '', won: 0, wins: 0, got: {} }, asc: { n: 0, stars: 0, at: 0, camos: [] }, adc: { day: 0, n: 0 }, // ghost.js, badges.js, event.js, ascend.js, rewarded ads (ui.js)
  });
  G.disk = { get: () => localStorage.getItem(KEY), set: v => localStorage.setItem(KEY, v) }; // cg.js swaps this for the player's account save
  G.load = () => {
    G.save = fresh();
    try {
      const s = JSON.parse(G.disk.get());
      if (s && s.v === 1) G.save = { ...G.save, ...s, stats: { ...G.save.stats, ...s.stats }, set: { ...G.save.set, ...s.set }, share: { ...G.save.share, ...s.share }, war: { ...G.save.war, ...s.war }, pilot: { ...G.save.pilot, ...s.pilot }, boost: { ...G.save.boost, ...s.boost }, daily: { ...G.save.daily, ...s.daily }, evt: { ...G.save.evt, ...s.evt }, asc: { ...G.save.asc, ...s.asc }, adc: { ...G.save.adc, ...s.adc } };
      else if (matchMedia('(prefers-reduced-motion: reduce)').matches) Object.assign(G.save.set, { shake: 0, flash: .25 });
    } catch { /* storage blocked: play without persistence */ }
  };
  G.load();
  G.store = () => { try { G.disk.set(JSON.stringify(G.save)); } catch { /* ignore */ } };
  G.wipe = () => { const { set, share } = G.save; G.save = fresh(); G.save.set = set; G.save.share.id = share.id; G.save.share.nick = share.nick; G.store(); };
  G.isTouch = matchMedia('(pointer: coarse)').matches;
})();
