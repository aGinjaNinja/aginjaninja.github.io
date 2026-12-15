'use strict';
// Procedural low-poly meshes. Vertex = pos3, normal3, mask.
// mask: 0 body, 1 emissive accent, 2 dark metal, 3 glass, 4 rock (glowing veins)
G.buildMeshes = () => {
  const out = {}, { sin, cos, PI, sqrt, hypot, abs } = Math;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mk = () => {
    const v = [];
    const o = {
      v,
      tri(a, b, c, m = 0) {
        const u = sub(b, a), w = sub(c, a), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n) || 1;
        for (const p of [a, b, c]) v.push(...p, n[0] / l, n[1] / l, n[2] / l, m);
      },
      quad(a, b, c, d, m) { o.tri(a, b, c, m); o.tri(a, c, d, m); },
      box(x, y, z, hx, hy, hz, m = 0) {
        const P = (i, j, k) => [x + hx * i, y + hy * j, z + hz * k];
        o.quad(P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), m); o.quad(P(-1, -1, -1), P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), m);
        o.quad(P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1), m); o.quad(P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), m);
        o.quad(P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), m); o.quad(P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1), m);
      },
      // n-sided frustum along y. Optional end caps with their own masks.
      prism(n, r0, r1, y0, y1, m = 0, top = m, bot = m, T = p => p, off = 0) {
        for (let i = 0; i < n; i++) {
          const a = off + i / n * 2 * PI, b = off + (i + 1) / n * 2 * PI, p = (r, t, y) => T([cos(t) * r, y, sin(t) * r]);
          o.quad(p(r0, a, y0), p(r1, a, y1), p(r1, b, y1), p(r0, b, y0), m);
          if (r1 > 0 && top !== null) o.tri(T([0, y1, 0]), p(r1, b, y1), p(r1, a, y1), top);
          if (r0 > 0 && bot !== null) o.tri(T([0, y0, 0]), p(r0, a, y0), p(r0, b, y0), bot);
        }
      },
      // Upright n-gon ring in the XY plane; inner face can glow.
      hoop(n, R, t, d, mOut, mIn, off = 0) {
        for (let i = 0; i < n; i++) {
          const a = off + i / n * 2 * PI, b = off + (i + 1) / n * 2 * PI, p = (r, q, z) => [cos(q) * r, sin(q) * r, z];
          o.quad(p(R + t, a, -d), p(R + t, b, -d), p(R + t, b, d), p(R + t, a, d), mOut);
          o.quad(p(R, a, -d * .6), p(R, a, d * .6), p(R, b, d * .6), p(R, b, -d * .6), mIn);
          for (const s of [-1, 1]) o.quad(p(R + t, a, d * s), p(R + t, b, d * s), p(R, b, d * .6 * s), p(R, a, d * .6 * s), mOut);
        }
      },
      done(name) { out[name] = new Float32Array(v); },
    };
    return o;
  };
  const ico = lvl => {
    const t = (1 + sqrt(5)) / 2, nm = p => { const l = hypot(...p); return p.map(q => q / l); };
    const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nm);
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map(f => f.map(i => V[i]));
    while (lvl--) F = F.flatMap(([a, b, c]) => { const m = (p, q) => nm(p.map((v, i) => (v + q[i]) / 2)), x = m(a, b), y = m(b, c), z = m(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
    return F;
  };
  const noise = seed => {
    const h = (x, y, z) => G.hash(x + seed * 17, y, z) / 4294967296;
    return (x, y, z) => {
      const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), fx = s(x - i), fy = s(y - j), fz = s(z - k), L = G.lerp;
      return L(L(L(h(i, j, k), h(i + 1, j, k), fx), L(h(i, j + 1, k), h(i + 1, j + 1, k), fx), fy), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), fx), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), fx), fy), fz);
    };
  };
  for (let k = 0; k < 4; k++) {
    const m = mk(), n = noise(k + 3), rn = G.rng(k + 11), sc = [rn.r(.85, 1.15), rn.r(.75, 1), rn.r(.85, 1.15)];
    const D = p => { const d = .62 + .55 * n(p[0] * 1.4 + 9, p[1] * 1.4 + 9, p[2] * 1.4 + 9) + .22 * n(p[0] * 3.4, p[1] * 3.4, p[2] * 3.4); return p.map((v, i) => v * d * sc[i]); };
    for (const [a, b, c] of ico(2)) m.tri(D(a), D(b), D(c), 4);
    m.done('rock' + k);
  }
  { const m = mk(), rn = G.rng(5), key = {}; const D = p => { const id = p.map(v => v.toFixed(2)).join(); key[id] = key[id] || rn.r(.6, 1.15); return p.map(v => v * key[id]); }; for (const [a, b, c] of ico(0)) m.tri(D(a), D(b), D(c), 4); m.done('chip'); }
  { const m = mk(); for (const [a, b, c] of ico(2)) m.tri(a, b, c, 0); m.done('orb'); }
  { const m = mk(); m.prism(6, 0, .62, -.85, .18, 0, null, null); m.prism(6, .62, .36, .18, .5, 0, 0, null); m.done('gem'); }
  { // crystal spire cluster
    const m = mk(), S = (x, z, tilt, s) => { const c = cos(tilt), d = sin(tilt); m.prism(6, .34 * s, .42 * s, -1.2 * s, .7 * s, 0, null, null, p => [x + p[0] * c + p[1] * d, p[1] * c - p[0] * d, z + p[2]]); m.prism(6, .42 * s, 0, .7 * s, 1.5 * s, 0, null, null, p => [x + p[0] * c + p[1] * d, p[1] * c - p[0] * d, z + p[2]]); };
    S(0, 0, 0, 1); S(.45, .15, .45, .62); S(-.45, .05, -.5, .7); S(.1, -.4, .2, .5); m.done('spire');
  }
  { const m = mk(); m.prism(6, .75, .5, -2.2, -.6, 2); m.prism(6, .34, .34, -.6, 1.1, 0); m.prism(6, .55, .4, 1.1, 1.35, 2); m.prism(6, .4, 0, 1.35, 2.1, 1, null, null); m.done('pylon'); }
  { const m = mk(); m.box(0, 0, 0, 1, .55, 1, 2); m.box(0, .62, 0, .92, .1, .82, 0); m.box(0, .74, .55, .86, .03, .05, 1); m.box(0, .74, -.55, .86, .03, .05, 1); for (let i = -3; i <= 3; i++) m.box(i * .27, .72, 0, .07, .07, .36, 2); m.done('hulk'); }
  {
    const m = mk(); for (const [a, b, c] of ico(1)) m.tri(a.map(v => v * .62), b.map(v => v * .62), c.map(v => v * .62), 2);
    for (const [a, b, c] of ico(0)) { const C = [0, 1, 2].map(i => (a[i] + b[i] + c[i]) / 3), L = (p, t) => p.map((v, i) => C[i] * (1 - t) * .6 + v * t * .6), tip = C.map(v => v * 1.35); for (const [p, q] of [[a, b], [b, c], [c, a]]) m.tri(L(p, .3), L(q, .3), tip, 1); }
    m.done('mine');
  }
  { const m = mk(); m.hoop(6, 1, .2, .22, 2, 1, PI / 6); for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; m.box(cos(a) * 1.16, sin(a) * 1.16, 0, .11, .11, .3, 0); } m.done('gate'); }
  { const m = mk(); m.hoop(6, 1, .07, .12, 1, 1, PI / 6); m.done('ring'); }
  { const m = mk(); m.prism(6, .7, .95, -.55, -.2, 2); m.prism(6, .95, .95, -.2, .2, 1, null, null); m.prism(6, .95, .7, .2, .55, 2, 0); m.done('pod'); }
  { const m = mk(); m.box(0, 0, 0, .9, .6, .6, 2); m.box(0, 0, 0, .94, .12, .64, 1); m.box(.45, 0, 0, .08, .64, .64, 0); m.box(-.45, 0, 0, .08, .64, .64, 0); m.done('cache'); }
  { // star-chart hex tile, pointy-top, radius 1
    const m = mk(), P = (r, i, y) => { const a = PI / 6 + i * PI / 3; return [cos(a) * r, y, sin(a) * r]; };
    for (let i = 0; i < 6; i++) { m.tri([0, 0, 0], P(.86, i + 1, 0), P(.86, i, 0), 0); m.quad(P(.86, i, 0), P(.86, i + 1, 0), P(.94, i + 1, .06), P(.94, i, .06), 1); m.quad(P(.94, i, .06), P(.94, i + 1, .06), P(.9, i + 1, -.35), P(.9, i, -.35), 2); }
    m.done('tile');
  }
  { const m = mk(); m.prism(6, .95, .72, 0, 1, 0, 2, 2); m.prism(6, 1.12, 1.1, .05, .13, 2); m.prism(6, .86, .84, .84, .9, 1, null, null); m.done('link'); } // robot-arm segment, y 0 to 1
  return out;
};
