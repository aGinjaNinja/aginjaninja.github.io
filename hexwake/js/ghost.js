'use strict';
// Ghost racing: a hologram of the player's fastest finished run in a sector flies the course with them.
// Recorded four times a second of the run clock: x as one character, distance gained as two. A minute of flight keeps in about 720 characters.
G.ghost = (() => {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', DT = .25, W = G.FW, XS = 63 / (2 * W), ZS = 20, MAX = 2400, HOLO = G.col('#8fe6ff');
  const at = c => A.indexOf(c), { sin, min, round, floor } = Math;
  let rec = null, gh = null, side = 0, sayT = 0; // rec: this flight, being recorded | gh: the best run, being raced | side: 1 ahead of it, -1 behind
  const fits = r => !r.demo && !r.duel && !r.sec.raid && !r.sec.event && !r.tutor;
  function start(r) {
    rec = gh = null; side = 0; sayT = 0; if (!fits(r)) return; rec = { s: '', n: 0, z: 0 };
    const g = G.save.ghosts[r.sec.key]; if (!g || G.save.set.ghost === 0 || !/^[\w-]+$/.test(g.s) || g.s.length % 3) return;
    const n = g.s.length / 3, x = new Float32Array(n), z = new Float32Array(n); let zz = 0;
    for (let i = 0; i < n; i++) { const j = i * 3; x[i] = at(g.s[j]) / XS - W; zz += (at(g.s[j + 1]) * 64 + at(g.s[j + 2])) / ZS; z[i] = zz; }
    gh = { x, z, n, ship: G.SHIPS[g.sh] ? g.sh : 'wayfarer', t: g.t };
  }
  function tick(r) {
    if (rec) while (r.t >= rec.n * DT) { const dz = G.clamp(round((r.z - rec.z) * ZS), 0, 4095); rec.s += A[G.clamp(round((r.x + W) * XS), 0, 63)] + A[dz >> 6] + A[dz & 63]; rec.z += dz / ZS; if (++rec.n > MAX) { rec = null; break; } }
    if (!gh || r.phase !== 'fly' || r.t < 3) return; const p = where(r); if (p < 0 || p >= r.lvl.L) return;
    const d = r.z - p, n = d > 6 ? 1 : d < -6 ? -1 : side; if (n === side) return; const was = side; side = n; if (!was || r.t < sayT) return; sayT = r.t + 3;
    G.fx.text(n > 0 ? 'AHEAD OF YOUR BEST' : 'YOUR BEST PULLS AHEAD', r.x, 5, r.z + 5, n > 0 ? '#8fe6ff' : '#ff8ae0', 25, 1.3);
  }
  // How far along the course the best run was at this moment of the clock, or -1 with none.
  function where(r) { if (!gh) return -1; const f = min(r.t / DT, gh.n - 1), i = floor(f), k = f - i; return i + 1 < gh.n ? G.lerp(gh.z[i], gh.z[i + 1], k) : gh.z[gh.n - 1] + (r.t - (gh.n - 1) * DT) * 60; }
  function draw(r, t) {
    if (!gh || /^(warp|exit)$/.test(r.phase)) return; const p = where(r), z = -(p - r.z); if (p > r.lvl.L + 20 || z > 6 || z < -230) return;
    const f = min(r.t / DT, gh.n - 1), i = min(floor(f), gh.n - 2), k = f - i, x = G.lerp(gh.x[i], gh.x[i + 1], k), vx = (gh.x[i + 1] - gh.x[i]) / DT, q = G.qEuler(-vx * .011, -.03, G.clamp(-vx / 25 * .8, -.8, .8));
    G.hull.ship(x, .12 * sin(t * 2.4 + 1), z, q, 1, { ship: gh.ship, camo: G.CAMO.ember, holo: true, glow: HOLO, flame: 1.1 }); G.gl.spr(0, x, -2.4, z, 2.4, HOLO, .1, 0, 0, 1);
  }
  // A finished run in a sector: kept when it is faster than the ghost already there.
  function keep(k, time) { if (!rec || rec.n < 8) return false; const g = G.save.ghosts[k]; if (g && g.t <= time) return false; G.save.ghosts[k] = { s: rec.s, sh: G.shipId(), t: Math.round(time * 100) / 100 }; rec = null; return true; }
  return { start, tick, where, draw, keep, get on() { return !!gh; }, get best() { return gh ? gh.t : 0; } };
})();
