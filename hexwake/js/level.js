'use strict';
// Expedition generator. A hidden, always-flyable "safe lane" x = path(z) threads every course;
// hazards are placed around it, gems along it.
G.FW = 13; // flight corridor half-width
G.genLevel = (sec, lv = G.calcStats()) => {
  const rnd = G.rng(sec.seed), W = G.FW, L = sec.len, ring = sec.ring, bio = sec.biome.id, mod = m => sec.mods.includes(m);
  const PS = 42, pts = []; let px = 0;
  for (let z = 0; z < L + 200; z += PS) { pts.push(px); px = G.clamp(px + rnd.r(-1, 1) * (6.5 + ring * .8), -W + 3.2, W - 3.2); }
  const path = z => { const i = G.clamp(Math.floor(z / PS), 0, pts.length - 2), t = G.clamp(z / PS - i), k = t * t * (3 - 2 * t); return pts[i] + (pts[i + 1] - pts[i]) * k; };
  const out = [], rocks = [], D = sec.raid ? 0 : G.danger(ring, lv), gap = 3.9 - .24 * ring - .06 * G.HARD - .39 * D, dens = (1 + .22 * (ring - 1)) * (1 + .36 * D) * (mod('dense') ? 1.4 : 1) * (sec.raid ? .6 : 1);
  const add = o => (out.push(o), o);
  const clear = (x, z, r) => Math.abs(x - path(z)) > r + gap && Math.abs(x - path(z + 6)) > r + gap * .8 && Math.abs(x - path(z - 6)) > r + gap * .8;
  const tier = () => { const t = rnd() * (1 - lv.luck * .28); return t < .012 ? 3 : t < .075 ? 2 : t < .25 ? 1 : 0; };
  const gem = (x, z, t = tier()) => add({ k: 'gem', x: G.clamp(x, -W + 1, W - 1), z, t });
  const rock = (x, z, r, o = {}) => {
    if (Math.abs(x) > W + r * .4) return false;
    for (let i = rocks.length - 1; i >= 0 && i > rocks.length - 26; i--) { const q = rocks[i]; if (Math.hypot(q.x - x, q.z - z) < (q.r + r) * .92) return false; }
    const richP = (mod('rich') ? .42 : .15) + lv.luck * .05;
    const t = { k: 'rock', x, z, r, rich: rnd.chance(richP) && r > .9, vx: ring + D > 1.4 && r < 2 && rnd.chance(.28 + .2 * D) && clear(x - 1.7, z, r) && clear(x + 1.7, z, r) ? rnd.r(.7, 1.9 + .8 * D) : 0, ...o };
    if (D && !t.rich && !t.titan && r > .95 && rnd.chance(.02 + .24 * D)) t.iron = 1; // cannot be shot
    if (t.rich) t.t = Math.max(tier(), rnd.chance(.4) ? 1 : 0);
    rocks.push(t); add(t); return true;
  };
  const size = () => { const t = rnd(); return t < .45 ? rnd.r(.75, 1.2) : t < .82 ? rnd.r(1.2, 2) : rnd.r(2, 3.1); };

  const P = {
    field(z, len, k = 1) { for (let i = 0, n = len * .24 * dens * k; i < n; i++) { const r = size(), x = rnd.r(-W, W), y = z + rnd() * len; if (clear(x, y, r)) rock(x, y, r); } for (let i = 0; i < len * .06; i++) { const y = z + rnd() * len; gem(path(y) + rnd.r(-3, 3), y); } },
    rows(z, len) { for (let y = z + 10; y < z + len - 6; y += rnd.r(25, 31) - ring) { for (let x = -W + .5; x <= W; x += 3.1) { const r = rnd.r(1.2, 1.7); if (clear(x, y, r) && !rnd.chance(.13)) rock(x, y + rnd.r(-1.4, 1.4), r, { vx: 0 }); } for (let i = -1; i <= 1; i++) gem(path(y) + i * 1.1, y, i ? 0 : 1); } },
    trail(z, len) { const a = rnd.r(.6, 2.2), f = rnd.r(.09, .16); for (let y = z; y < z + len; y += 4.6) gem(path(y) + Math.sin(y * f) * a, y); P.field(z, len, .45); },
    vein(z, len) { const s = path(z + len / 2) > 0 ? -1 : 1, x = path(z + len / 2) + s * rnd.r(6.5, 9), r = rnd.r(2.6, 3.3); rock(G.clamp(x, -W + 1, W - 1), z + len / 2, r, { rich: true, t: rnd.chance(.4) ? 2 : 1, vx: 0 }); for (let i = 0; i < 10; i++) gem(path(z + len * i / 10), z + len * i / 10, i === 9 ? 1 : 0); P.field(z, len, .55); },
    arcs(z, len) { for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) { const t = i / 9, y = z + t * len * .8; gem(path(y) + s * Math.sin(t * Math.PI) * 4.4, y, i === 4 || i === 5 ? 1 : 0); } P.field(z, len, .35); },
    rings(z, len) { for (let i = 0; i < 3; i++) { const y = z + 12 + i * len / 3; add({ k: 'ring', x: path(y), z: y }); for (let j = 1; j < 5; j++) gem(path(y + j * 4), y + j * 4); } P.field(z, len, .6); },
    mines(z, len) { for (let i = 0, n = len * .1 * dens; i < n; i++) { const x = rnd.r(-W, W), y = z + rnd() * len; if (clear(x, y, 1)) { add({ k: 'mine', x, z: y, r: .95 }); const rx = x + rnd.r(-3.5, 3.5), ry = y + rnd.r(2.2, 5); if (rnd.chance(.5) && clear(rx, ry, 1.1)) rock(rx, ry, 1.1, { rich: rnd.chance(.5), t: 1, vx: 0 }); } } P.field(z, len, .5); },
    belt(z, len) { const s = rnd.chance(.5) ? 1 : -1, y = z + len * .5, r = rnd.r(4.2, 5.4), x = path(y) + s * (r + gap + 1.6); if (Math.abs(x) < W + 3) { const t = { k: 'rock', x, z: y, r, titan: true, rich: true, t: 2, vx: 0 }; rocks.push(t); add(t); } P.field(z, len, .9); },
    reef(z, len) { for (let i = 0, n = len * .13 * dens; i < n; i++) { const x = rnd.r(-W, W), y = z + rnd() * len, r = rnd.r(1, 1.8); if (clear(x, y, r)) add({ k: 'spire', x, z: y, r, t: tier() }); } P.field(z, len, .35); },
    storm(z, len) { for (let y = z + 14; y < z + len - 8; y += 34 - ring * 2) { const p = path(y), lo = Math.min(p, path(y - 6), path(y + 6)), hi = Math.max(p, path(y - 6), path(y + 6)), g = gap + .5, seg = (a, b) => { if (b - a > 2.4) add({ k: 'arc', x: a, x2: b, z: y }); }; if (rnd.chance(.5)) { seg(-W + .4, lo - g); if (rnd.chance(.35 + ring * .12)) seg(hi + g, W - .4); } else { seg(hi + g, W - .4); if (rnd.chance(.35 + ring * .12)) seg(-W + .4, lo - g); } for (let j = -1; j <= 1; j++) gem(p + j, y, j ? 0 : 1); } P.field(z, len, .4); },
    grave(z, len) { for (let y = z + 12; y < z + len - 8; y += rnd.r(30, 38)) { const s = rnd.chance(.5) ? 1 : -1, w = rnd.r(2.4, 4.4), e = [path(y - 7), path(y), path(y + 7)], x = (s > 0 ? Math.max(...e) : Math.min(...e)) + s * (w + gap + rnd.r(0, 1.6)); if (Math.abs(x) < W + 2) add({ k: 'hulk', x, z: y, w, d: rnd.r(1.3, 2) }); } P.mines(z, len); },
    forge(z, len) { for (let y = z + 16; y < z + len - 6; y += 30 - ring * 2) add({ k: 'orb', x0: path(y) * .4, z: y, r: 1.5, amp: rnd.r(5, 9), sp: rnd.r(.9, 1.3) + ring * .08, ph: rnd() * 6.28 }); P.field(z, len, .5); },
    rift(z, len) { const s = rnd.chance(.5) ? 1 : -1, y = z + len * .5, x = G.clamp(path(y) + s * rnd.r(6.5, 8.5), -W, W); add({ k: 'well', x, z: y, r: 1.5 }); for (let i = 0; i < 14; i++) { const a = i / 14 * G.TAU; const gx = x + Math.cos(a) * 4, gy = y + Math.sin(a) * 4; if (Math.abs(gx) < W - 1) gem(gx, gy, i % 5 ? 0 : 1); } P.field(z, len, .65); },
  };
  let z = 130, prev = '';
  while (z < L - 130) {
    const len = Math.min(rnd.r(70, 105), L - 100 - z);
    let k; do k = rnd.weighted({ field: 2.2, rows: 1 + ring * .35, trail: mod('rush') ? 5 : 1.8, vein: mod('rich') ? 3.5 : 1.2, arcs: mod('rush') ? 4 : 1, rings: 1.6, mines: mod('vol') ? 4.5 : ring > 1 ? .4 : 0, [bio]: 3.4 }); while (k === prev && rnd.chance(.75));
    P[k](z, len); prev = k; z += len + 6;
  }
  if (D > .1) for (let y = 250 + rnd() * 80; y < L - 170; y += (80 + 105 / D) * rnd.r(.8, 1.2)) { const r = rnd.r(1, 1.45), s = rnd.chance(.5) ? 1 : -1, cx = path(y) + rnd.r(-1, 1), wall = d => rocks.some(q => Math.abs(q.z - y) < 6 && (q.x - path(y)) * d > 0 && (q.x - path(y)) * d < gap + q.r + 1); if (wall(1) && wall(-1)) continue; add({ k: 'rock', x: cx + s * 28, z: y, r, rich: false, vx: 0, sweep: s, cx, iron: rnd.chance((D - .4) * .5) ? 1 : 0 }); } // rocks that sweep across into the lane, where there is room on one side of it
  for (let y = 10; y < 110; y += 7) gem(path(y), y, 0); // opening run
  for (let y = L - 95; y < L - 12; y += 5) for (const s of [-1, 1]) gem(path(y) + s * Math.sin((y - L) * .1) * 2.4, y, y > L - 30 ? 1 : 0); // victory lane
  const every = (330 + 50 * G.HARD) / (1 + lv.luck * .35), avail = Object.fromEntries(Object.entries(G.POWER).filter(([k]) => G.has(G.POWER, k)).map(([k, p]) => [k, p.w]));
  for (let y = 190 + rnd() * 80; y < L - 120; y += every * rnd.r(.75, 1.2)) add({ k: 'pod', x: G.clamp(path(y) + rnd.r(-2.6, 2.6), -W + 2, W - 2), z: y, p: rnd.weighted(avail) });
  if (!sec.raid && (rnd.chance(.3 + lv.luck * .25) || sec.beacon)) { const y = rnd.r(L * .45, L * .85), s = path(y) > 0 ? -1 : 1; add({ k: 'cache', x: G.clamp(path(y) + s * 6, -W + 2, W - 2), z: y }); }
  if (mod('rush')) for (const o of [...out]) if (o.k === 'gem' && rnd.chance(.7)) gem(o.x + rnd.r(-.9, .9), o.z + 1.8, o.t);
  // Nothing solid may sit on a ring, pod or cache.
  const keep = out.filter(o => ['ring', 'pod', 'cache'].includes(o.k));
  const res = out.filter(o => !(o.r && o.k !== 'orb' && o.k !== 'well' && !o.sweep) || !keep.some(q => Math.abs(q.z - o.z) < 12 && Math.hypot(q.x - o.x, q.z - o.z) < o.r + 2.6));
  return { path, objs: res.sort((a, b) => a.z - b.z), L };
};
