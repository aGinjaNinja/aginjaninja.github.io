'use strict';
// Raids. Now and then a charted hex is attacked and has to be defended. G.raid decides when, where and who; G.foes is the fight itself.
G.raid = (() => {
  const MIN = 4, GAP = 2, ODDS = [.4, .6, .8, 1], HOLD = 3, STANDS = 3; // sectors charted before the first raid | quiet expeditions after one | chance on each expedition after those | expeditions before an undefended hex falls | times a formidable ship leaves before it can be destroyed
  const { min, random: rnd, floor } = Math, ACES = G.ACES, war = () => G.save.war;
  const get = () => { const m = G.save.raid; return m && G.SECT[m.key] && G.save.sectors[m.key] ? m : null; };
  const on = k => { const m = get(); return m && m.key === k ? m : null; }, held = k => { const m = on(k); return !!m && !!m.held; };
  const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;

  // A formidable ship whose return is due comes first; otherwise every other raid brings one that has not been met.
  function pickAce() {
    const w = war(), A = w.aces, ids = Object.keys(ACES); if (w.n < 1) return '';
    if (ids.every(k => A[k] && A[k].dead)) for (const k of ids) A[k] = { fled: 0, dead: 0, back: w.n + 1, mk: (A[k].mk || 1) + 1 };
    const due = ids.filter(k => A[k] && !A[k].dead && A[k].back <= w.n).sort((a, b) => A[a].back - A[b].back); if (due.length) return due[0];
    return w.n % 2 ? ids.find(k => !A[k]) || '' : '';
  }
  function start(key) {
    const w = war(), at = G.SECT[G.save.at] || G.SECT['0,0'], L = Object.keys(G.save.sectors).filter(k => G.SECT[k] && k !== at.key);
    if (!key) { const W = L.map(k => 1 / (1 + dist(G.SECT[k], at))); let t = rnd() * W.reduce((a, b) => a + b, 0); key = L[L.length - 1]; for (let i = 0; i < L.length; i++) if ((t -= W[i]) <= 0) { key = L[i]; break; } }
    if (!key) return null; const m = G.save.raid = { key, seed: floor(rnd() * 1e9), lv: w.n, left: HOLD, held: 0, tries: 0, ace: pickAce(), news: 1 }; w.n++; w.gap = 0; G.store(); return m;
  }
  // Called after every ordinary expedition.
  function roll() {
    const w = war(), m = get(); if (m) { if (!m.held && --m.left <= 0) { m.held = 1; m.news = 1; } return; } if (G.save.raid) G.save.raid = null;
    if (G.nCharted() < MIN) return; if (!w.n) return void start(); if (++w.gap > GAP && rnd() < ODDS[min(w.gap - GAP - 1, ODDS.length - 1)]) start();
  }
  // The raid as something to fly: the hex's own course, thinner, with no finish line until the raiders are gone.
  const mission = k => { const s = G.SECT[k], m = on(k); return m && { ...s, raid: m, seed: G.hash(m.seed, s.q + 9, s.r + 9), len: 15000, mods: [], speedK: 1 + .05 * (s.ring - 1) }; };
  const level = m => min(12, m.lv * .8 + (G.SECT[m.key].ring - 1) * 1.6);
  function waves(m) {
    const k = level(m), rn = G.rng(m.seed), n = Math.max(4, Math.round(6.5 + k * .5) - m.tries), w = { dart: 6, fang: k >= .8 ? 3 : 1, lance: k >= 1.6 ? 2.2 : 0, maul: k >= 3 ? 1.5 : 0 }, L = ['dart', 'dart'], out = [];
    while (L.length < n) L.push(rn.weighted(w)); for (let i = 0; i < n;) { const c = min(n - i, 2 + (k > .7 && rn.chance(.6) ? 1 : 0) + (k > 6 && rn.chance(.45) ? 1 : 0)); out.push({ t: L.slice(i, i + c) }); i += c; }
    if (m.ace) out.push({ ace: m.ace, t: k > 4 ? ['dart', 'dart'] : [] }); return out;
  }
  const size = m => waves(m).reduce((a, w) => a + w.t.length + (w.ace ? 1 : 0), 0);
  const bounty = m => Math.round((G.SECT[m.key].bounty * .6 + 90 * size(m)) * (m.ace ? 1.3 : 1) / 10) * 10;
  const aceOf = m => m.ace ? { id: m.ace, ...ACES[m.ace], ...{ fled: 0, mk: 1 }, ...war().aces[m.ace] } : null;
  const aceName = a => a.name + (a.mk > 1 ? ' ' + ['', '', 'II', 'III', 'IV', 'V'][min(5, a.mk)] : '');
  // A finished raid: rank the result, remember who got away. Returns bonus cores and adds result cards to U.
  function settle(o, U) {
    const f = o.raid, m = f.m, w = war(), s = G.SECT[m.key], a = aceOf(m); let cores = 0; w.downs += f.down; w.gap = 0;
    if (o.win) { w.won++; U.push({ kind: m.held ? 'Hex retaken' : 'Hex defended', title: s.name, sub: `${f.down} of ${f.total} raiders beaten.`, ico: 'shield', col: '#7dffcf' }); }
    if (a && f.ace) {
      const A = w.aces[m.ace] = { fled: a.fled, mk: a.mk, dead: 0, back: 0 };
      if (f.ace === 'dead') { A.dead = 1; cores += 8; U.push({ kind: 'Destroyed for good', title: aceName(a), sub: '+8 Cores. That one will not be back.', ico: 'skull', col: a.camo.glow.css }); } else { A.fled++; A.back = w.n + (rnd() < .5 ? 1 : 0); cores += 2; U.push({ kind: 'Driven off', title: aceName(a), sub: A.fled < STANDS ? '+2 Cores. It got away and will attack again.' : '+2 Cores. One more fight and it has nowhere to run.', ico: 'skull', col: a.camo.glow.css }); }
      m.ace = '';
    }
    if (o.win) G.save.raid = null; else { if (!m.held) U.push({ kind: 'Hex lost', title: s.name, sub: 'Raiders hold it. Retake it to fly through again.', ico: 'skull', col: '#ff5d73' }); m.held = 1; m.left = 0; m.tries++; m.news = 0; }
    return cores;
  }
  const news = () => { const m = get(); return m && m.news ? m : null; };
  G.held = held;
  return { get, on, held, start, roll, mission, level, waves, size, bounty, aceOf, aceName, settle, news, STANDS, HOLD };
})();

G.foes = (() => {
  const W = G.FW, gl = G.gl, fx = G.fx, { sin, cos, abs, hypot, min, max, sign, PI, random: rnd } = Math, C = G.col, RED = C('#ff3b52'), HOT = C('#ff8a4a'), WHITE = C('#ffffff'), CYAN = C('#7df9ff'), MINT = C('#7dffcf'), BLACK = C('#1a1016');
  let r, X, R, pw, k; // the run, helpers from run.js, this raid, how tough raiders are for this player, raid level

  function begin(run, api) {
    r = run; X = api; const m = r.sec.raid, ws = G.raid.waves(m), a = G.raid.aceOf(m); k = G.raid.level(m); pw = (r.st.dmg * r.st.rate * (1 + r.st.barrels * .9)) ** .8 * (1 + .06 * (G.SECT[m.key].ring - 1));
    R = { m, ws, wi: 0, wt: -.4, total: G.raid.size(m), down: 0, hex: 1, done: 0, over: 0, shots: [], beams: [], away: null, ace: '', who: a, boss: null, hitT: 9, arm: 1, aim: null };
    for (const t of ['dart', ...new Set(ws.flatMap(w => w.t))]) { G.hull.prep(G.FOES[t].camo); G.hull.mesh(G.FOES[t].mesh); } if (a) { G.hull.prep(a.camo); G.hull.mesh(a.mesh); } return R;
  }
  const live = () => r.objs.filter(o => o.k === 'foe' && !o.dead && o.st !== 'leave');

  const say = (a, b, c) => { fx.text(a, r.x, 5.6, r.z + 6, c, 36, 2); fx.text(b, r.x, 3.6, r.z + 6, '#ffffff', 20, 2); };

  // ---- arrivals ----
  function add(type, i, n, o = {}) {
    const t = G.FOES[type], sd = (i + R.wi) % 2 ? 1 : -1, hp = t.hp * pw; const f = { foe: 1, k: 'foe', t, camo: t.camo, mesh: t.mesh, hp, max: hp, r: t.r, s: t.s, x: sd * (W + 26), y: 17, z: r.z + 170, dz: 170, d: G.rand(...t.d), slot: (i - (n - 1) / 2) * 6, ph: rnd() * 6, vx: 0, roll: 0, yaw: 0, st: 'in', e: -i * .22, cd: G.rand(.5, 1.4), chg: 0, ai: 0, fl: 0, safe: 1, born: r.T, ...o }; f.sx = f.x; f.tx = G.clamp(r.x * .4 + f.slot, -W + 3, W - 3); r.objs.push(f); return f;
  }
  function wave() {
    const w = R.ws[R.wi], n = w.t.length + (w.ace ? 1 : 0); R.wt = 0; w.t.forEach((t, i) => add(t, w.ace ? i + 1 : i, n)); if (w.ace) ace(); R.wi++; X.snd('flee'); if (!w.ace) X.snd('warn');
  }
  function ace() {
    const a = R.who, more = 1 + .3 * a.fled + .5 * (a.mk - 1), hp = a.hp * pw * more; R.boss = add('dart', 0, 1, { ace: a, t: { ...G.FOES.maul, ...a, cool: a.cool.map(v => v / (1 + .12 * a.fled)) }, camo: a.camo, mesh: a.mesh, hp, max: hp, r: a.r, s: a.s, last: a.fled >= G.raid.STANDS, slot: 0 });
    X.snd('boss'); fx.shake(.4); fx.flash(a.camo.glow, .18); say(G.raid.aceName(a).toUpperCase(), a.fled >= G.raid.STANDS ? 'LAST STAND' : a.fled ? 'BACK FOR REVENGE' : 'FORMIDABLE SHIP', a.camo.glow.css);
  }

  // ---- movement: ahead of the player, facing back ----
  function move(o, dt) {
    const t = o.t; o.ph += dt * t.sp; if (o.chg > 0) o.chg -= dt;
    if (o.st === 'in') {
      o.e += dt / 1.7; const e = G.clamp(o.e), q = G.ease.out(e); o.dz = G.lerp(170, o.d, q); o.x = G.lerp(o.sx, o.tx, q); o.y = G.lerp(17, 1, G.ease.inOut(e)); o.roll = (1 - q) * sign(o.sx) * 1.3; if (e > 0 && rnd() < dt * 90) fx.p(0, o.x, o.y, r.z + o.dz + 2, 0, 0, r.speed, .5, 1.6 * o.s, .1, o.camo.glow, .7);
      if (e >= 1) { o.st = 'fight'; o.safe = 0; fx.p(1, o.x, o.y, r.z + o.dz, 0, 0, r.speed, .4, 1, 5 * o.s, o.camo.glow, 1, 0, 0, 0, .08); }
    } else if (o.st === 'leave') {
      o.e += dt; o.yaw = G.damp(o.yaw, PI, 5, dt); o.vz = min(260, (o.vz || -6) + dt * (o.e < .5 ? 30 : 190)); o.dz += o.vz * dt; o.y += dt * (3 + o.e * 9); o.x += o.vx * dt; o.roll = G.damp(o.roll, sign(o.x || 1) * .9, 3, dt);
      if (rnd() < dt * 50) fx.p(5, o.x + G.rand(-1, 1), o.y, r.z + o.dz, G.rand(-2, 2), G.rand(0, 2), r.speed * .8, .9, .9, 3, BLACK, .55, 0, 1, 0, rnd() * 20, rnd() * 6); if (rnd() < dt * 40) fx.spark(o.x, o.y, r.z + o.dz, HOT, 3, 9, .4, r.speed); if (o.e > .5) fx.p(0, o.x, o.y, r.z + o.dz - 2, 0, 0, r.speed * .9, .5, 2.2 * o.s, .1, o.camo.glow, 1);
      if (o.dz > 235) { o.dead = true; fx.p(3, o.x, o.y, r.z + o.dz, 0, 0, r.speed, .3, 12, 2, WHITE, 1); fx.p(1, o.x, o.y, r.z + o.dz, 0, 0, r.speed, .4, 1, 14, o.camo.glow, 1, 0, 0, 0, .06); }
    } else {
      // weave about the safe lane and the player, and slide round whatever rock is coming up behind
      let want = G.lerp(r.lvl.path(o.z), r.x, .5) + sin(o.ph) * t.amp + o.slot * .7, hop = .9 + .35 * sin(o.ph * 1.7 + o.slot);
      for (const q of r.objs) { if (q === o || q.dead) continue; const zz = q.z - o.z; if (q.k === 'foe') { const dx = o.x - q.x; if (q.st === 'fight' && abs(dx) < o.r + q.r + 1.4 && abs(zz) < 9) want += sign(dx || o.slot - q.slot || 1) * 4; continue; } if (!q.r || q.k === 'gem' || zz < -3 || zz > 24) continue; const dx = o.x - q.x, near = q.r + o.r + 1; if (abs(dx) < near) { want += sign(dx || 1) * (near - abs(dx)) * (zz < 10 ? 1.6 : 1); if (zz < 6) hop = max(hop, q.r * 1.1 + 1.6); } }
      want = G.clamp(want, -W + 1.8, W - 1.8); o.vx = G.damp(o.vx, G.clamp((want - o.x) * 3.2, -t.lat, t.lat), 5, dt); o.x += o.vx * dt; o.y = G.damp(o.y, hop, 6, dt); o.roll = G.damp(o.roll, G.clamp(o.vx / t.lat, -1, 1) * .75, 7, dt); o.yaw = G.damp(o.yaw, G.clamp((o.x - r.x) * .02, -.4, .4), 5, dt);
      o.dz = G.damp(o.dz, o.d + sin(o.ph * .6) * 2.2 - (r.boosting ? 4 : 0), 2.4, dt);
      if (r.phase === 'fly' && r.inv < .6) { o.cd -= dt; if (o.cd <= 0) { const a = t.atk[o.ai++ % t.atk.length]; o.cd = G.rand(...t.cool) * (R.m.lv ? 1 : 1.4) / (1 + .025 * k); o.chg = o.ch0 = a === 'beam' ? .2 : .42; r.q.push({ t: o.chg, f: () => { if (!o.dead && o.st === 'fight' && r.phase === 'fly') ATK[a](o); } }); if (a === 'beam' || a === 'seek') X.snd('lock'); } }
    }
    o.z = r.z + o.dz;
  }

  // ---- their weapons ----
  const shot = (o, vx, rel, s = {}) => { R.shots.push({ x: o.x, y: o.y, dz: o.dz - o.r, z: 0, vx, rel, l: 4, d: .17 + .011 * k, r: .4, c: o.camo.glow, ...s }); fx.p(0, o.x, o.y, o.z - o.r, 0, 0, r.speed, .12, 2.4, .4, o.camo.glow, 1.2); };
  const lead = (o, rel, off = 0) => { const t = o.dz / rel, j = 1.8 - min(1.2, k * .12), tx = r.x + r.vx * t * min(.75, .2 + k * .05) + G.rand(-j, j) + off; return G.clamp((tx - o.x) / t, -34, 34); };
  const V = x => min(r.speed, 50) + x; // always faster than the rocks go by
  const fan = (o, n, sp, rel, s) => { const v = lead(o, rel); for (let i = 0; i < n; i++) shot(o, v + (i - (n - 1) / 2) * sp, rel, s); };
  const each = (n, gap, f) => { for (let i = 0; i < n; i++) r.q.push({ t: i * gap, f: () => f(i) }); };
  const up = o => !o.dead && o.st === 'fight' && r.phase === 'fly';
  const ATK = {
    bolt(o) { const v = V(22); shot(o, lead(o, v), v); X.snd('ebolt'); },
    twin(o) { const v = V(22); for (const s of [-1, 1]) shot({ ...o, x: o.x + s * o.s }, lead(o, v, s * 1.2), v); X.snd('ebolt'); },
    trip(o) { each(3, .13, () => { if (up(o)) { const v = V(24); shot(o, lead(o, v), v); X.snd('ebolt'); } }); },
    fan(o) { fan(o, 3, 11, V(17)); X.snd('ebolt'); },
    wide(o) { fan(o, 7, 10, V(12), { c: HOT }); X.snd('ebolt', 1); },
    burst(o) { each(5, .1, () => { if (up(o)) { const v = V(26); shot(o, lead(o, v), v); X.snd('ebolt'); } }); },
    orbs(o) { fan(o, 4, 13, V(6), { orb: 1, r: .8, d: .25 + .011 * k }); X.snd('ebolt', 1); },
    spiral(o) { const a = rnd() * 6; each(11, .13, i => { if (up(o)) { const v = V(7); shot(o, lead(o, v) * .4 + sin(a + i * .75) * 19, v, { orb: 1, r: .7, d: .22 + .011 * k }); X.snd('ebolt', 1); } }); },
    beam(o) { R.beams.push({ o, x: G.clamp(r.x + r.vx * .25, -W + .6, W - .6), t: 0 }); },
    rake(o) { const c = r.x; for (const d of [-5, 0, 5]) R.beams.push({ o, x: G.clamp(c + d, -W + .6, W - .6), t: -abs(d) * .05 }); X.snd('lock'); },
    mine(o) { for (const s of [-1, 1]) r.objs.push({ k: 'mine', x: G.clamp(o.x + s * 2.4, -W + 1, W - 1), y: 0, z: o.z - 3, r: .95, hp: 2 * pw, an: rnd() * 6, born: r.T - .2, fl: 0 }); X.snd('empty'); },
    seek(o) { for (const s of [-1, 1]) r.objs.push({ k: 'seek', x: o.x + s * 2, y: o.y, z: o.z - 2, dz: o.dz - 2, vx: s * 13, r: .8, hp: 1.6 * pw, an: 0, born: r.T, fl: 0, c: o.camo.glow }); X.snd('ebolt', 1); },
  };
  function strike(d, x) {
    if (r.inv > 0 || r.phase !== 'fly' || r.pu.comet) return; R.hitT = 0; R.arm -= d; const c = R.arm > 0 ? HOT : RED;
    if (R.arm <= .001) { R.arm = 1; X.hurt(null); return; }
    r.inv = .3; X.snd('clank'); fx.quake(.26); fx.flash(RED, .2); fx.ca(.7); fx.spark(x, .2, r.z + .6, c, 26, 18, .5, r.speed); fx.p(4, r.x, 0, r.z, 0, 0, r.speed, .3, 1.6, 3.4, c, 1.4, 0, 0, 0, .25, PI / 6); fx.debris(r.x, .2, r.z, 3, .8, G.camo().hull, c, .6, 9);
  }
  // A missile that can be shot down.
  function seek(o, dt) {
    o.dz -= 27 * dt; o.vx = G.damp(o.vx, o.dz > 3 ? G.clamp((r.x - o.x) * 2.4, -13, 13) : o.vx, 3, dt); o.x += o.vx * dt; o.y = G.damp(o.y, 0, 2, dt); o.z = r.z + o.dz; o.an += dt * 9; if (rnd() < dt * 60) fx.p(0, o.x, o.y, o.z + 1, 0, 0, r.speed * .7, .45, .9, .1, o.c, .8);
    if (abs(o.dz) < 1 && abs(o.x - r.x) < r.st.rad + o.r && r.phase === 'fly') { o.dead = true; fx.boom(o.x, 0, o.z, .9, o.c, r.speed); X.snd('boom', .6); strike(.36 + .012 * k, o.x); } else if (o.dz < -10) o.dead = true;
  }
  function shots(dt) {
    const rad = r.st.rad;
    for (const b of R.shots) {
      const st = b.rel * dt, d0 = b.dz; b.l -= dt; b.dz -= st; b.x += b.vx * dt; b.y = G.damp(b.y, .1, 4, dt); b.z = r.z + b.dz; if (abs(b.x) > W + 9 || b.dz < -14) { b.l = 0; continue; }
      if (d0 > .5 && b.dz <= .5) { const g = abs(b.x - r.x) - rad - b.r; if (g < 0) { b.l = 0; strike(b.d, b.x); continue; } if (g < 1.1 && r.phase === 'fly' && r.inv <= 0) { X.chain(1); r.boost = min(r.st.boostMax, r.boost + 3); fx.p(2, (r.x + b.x) / 2, 0, r.z, 0, 0, 0, .25, .2, .04, WHITE, 1); } }
      if (b.dz > 3) for (const q of r.objs) if ((q.k === 'rock' || q.k === 'spire' || q.k === 'hulk') && !q.dead && abs(q.z - b.z) < (q.d || q.r * .8) && abs(q.x - b.x) < (q.w || q.r * .85)) { b.l = 0; q.fl = .5; fx.spark(b.x, b.y, b.z, b.c, 6, 10, .3, 0); fx.p(0, b.x, b.y, b.z, 0, 0, 0, .18, 1.6, .2, b.c, .9); break; }
    }
    R.shots = R.shots.filter(b => b.l > 0);
    for (const b of R.beams) {
      const t0 = b.t; b.t += dt; if (b.o.dead || b.o.st !== 'fight') { if (b.t < .85) b.t = 9; continue; }
      if (t0 < .85 && b.t >= .85) { X.snd('beam'); fx.quake(.12); fx.ca(.4); fx.flash(b.o.camo.glow, .08); const g = abs(b.x - r.x) - r.st.rad - .75; if (g < 0) strike(.36 + .012 * k, r.x); else if (g < 1.2) X.chain(1); }
    }
    R.beams = R.beams.filter(b => b.t < 1.1);
  }

  // ---- being hit ----
  function hit(o, d) {
    if (o.safe || o.dead || o.st !== 'fight') return; o.hp -= d; o.fl = 1;
    if (o.ace && !o.half && !o.last && o.hp <= o.max * .5) { o.hp = o.max * .5; o.half = 1; return leave(o, true); } if (o.hp <= 0) down(o);
  }
  function leave(o, again) {
    const c = o.camo.glow, nm = G.raid.aceName(o.ace).toUpperCase(); o.st = 'leave'; o.safe = 1; o.e = 0; o.vz = -6; X.snd('flee'); X.snd('boom', .8); fx.boom(o.x, o.y, o.z, 1.5, c, r.speed * .7); fx.debris(o.x, o.y, o.z, 12, 1, BLACK, c, .25, 14); fx.quake(.4); fx.stop(.07); X.chain(5); X.drop(o.x, o.z, 'gem', 1, 7, 12); X.drop(o.x, o.z, 'ore', 0, 4, 10);
    if (again) { R.away = { o, t: 9, n: 0 }; say(nm, 'BREAKS OFF. IT WILL RETURN', c.css); } else { R.down++; R.ace = 'fled'; R.boss = null; X.drop(o.x, o.z, 'gem', 2, 6, 12); say(nm, 'RETREATS. IT WILL ATTACK AGAIN', c.css); }
  }
  function comeBack() { const o = R.away.o; R.away = null; Object.assign(o, { dead: false, st: 'in', e: 0, safe: 1, yaw: 0, vz: 0, x: sign(rnd() - .5) * (W + 26), y: 17, cd: 1 }); o.sx = o.x; o.tx = r.x * .4; if (!r.objs.includes(o)) r.objs.push(o); R.boss = o; X.snd('boss'); fx.shake(.4); fx.flash(o.camo.glow, .18); say(G.raid.aceName(o.ace).toUpperCase(), 'IS BACK', o.camo.glow.css); }
  function down(o) {
    if (o.dead || o.st === 'leave') return; if (o.ace && !o.last) return leave(o, false);
    o.dead = true; R.down++; const c = o.camo.glow, s = o.ace ? 3 : .8 + o.s * .5; fx.boom(o.x, o.y, o.z, s, c, r.speed * .7); fx.debris(o.x, o.y, o.z, 14 + s * 8 | 0, 1 + s * .25, BLACK, c, .25, 13 + s * 5); fx.debris(o.x, o.y, o.z, 6, 1.1, o.camo.c[1], c, .1, 16); fx.p(3, o.x, o.y, o.z, 0, 0, r.speed * .7, .35, 12 * s, 3, WHITE, 1); fx.spark(o.x, o.y, o.z, HOT, 24, 30, .8, r.speed * .7); fx.quake(o.ace ? .75 : .2); fx.stop(o.ace ? .16 : .03); fx.ca(.35 + s * .1); X.snd('boom', min(1.4, s * .6)); X.snd('crystal'); X.chain(o.ace ? 12 : 3);
    const [n, t] = o.t.gems; X.drop(o.x, o.z, 'gem', t, n, 12); X.drop(o.x, o.z, 'gem', 0, n, 12); X.drop(o.x, o.z, 'ore', 0, o.t.ore, 10); if (o.ace) { R.ace = 'dead'; R.boss = null; X.drop(o.x, o.z, 'gem', 3, 6, 14); for (let i = 1; i < 6; i++) r.q.push({ t: i * .13, f: () => { fx.boom(o.x + G.rand(-4, 4), o.y + G.rand(-1, 2), o.z + G.rand(-3, 3), 1.6, i % 2 ? c : WHITE, r.speed * .7); X.snd('boom', 1); } }); fx.flash(c, .4); say(G.raid.aceName(o.ace).toUpperCase(), 'DESTROYED', '#ffd166'); } else fx.text('RAIDER DOWN', o.x, 3, o.z, c.css, 22, 1);
  }

  // ---- the fight as a whole ----
  function step(dt) {
    const p = r.phase; if (p === 'exit' || p === 'warp' || p === 'drift') return; shots(dt); R.hitT += dt; if (R.hitT > 4 && R.arm < 1) R.arm = min(1, R.arm + dt * .12); if (p !== 'fly' || R.done) return;
    const L = live(), was = R.hex; R.hex = max(0, R.hex - dt * (1 + .12 * G.HARD) * (1 + max(0, r.t - 90) / 30) * L.reduce((a, o) => a + (o.st === 'fight' ? o.t.siege : 0), 0)); for (const v of [.5, .25]) if (was > v && R.hex <= v) { X.snd('warn'); fx.text(v === .5 ? 'HEX SHIELD AT HALF' : 'HEX SHIELD FAILING', r.x, 5, r.z + 5, '#ff8a8a', 26, 1.6); } if (R.hex <= 0) return lose();
    if (R.away) { const a = R.away; a.t -= dt; if (!a.n && a.t < 7.4) { a.n = k > 4 ? 3 : 2; for (let i = 0; i < a.n; i++) add(i === 2 ? 'fang' : 'dart', i, a.n); R.total += a.n; X.snd('warn'); } if (a.o.dead && (a.t <= 0 || (a.t < 4.5 && !L.length))) comeBack(); } R.wt += dt;
    if (R.wi < R.ws.length) { if ((!L.length && R.wt > 1.5) || (!R.ws[R.wi].ace && L.length === 1 && R.wt > 4.5) || (L.length < 4 && R.wt > 17)) wave(); } else if (!L.length && !R.away && !r.objs.some(o => o.k === 'foe' && !o.dead)) win();
  }
  function win() {
    R.done = 1; const Z = r.lvl.L = r.z + 232; r.lvl.objs = r.lvl.objs.filter((o, i) => i < r.next || o.z < Z - 40); for (let z = r.z + 196; z < Z - 10; z += 4) for (const s of [-1, 1]) r.lvl.objs.push({ k: 'gem', x: s * (2.4 + sin(z * .2)), z, t: z > Z - 22 ? 2 : 1 });
    R.shots = []; R.beams = []; X.snd('chart'); X.snd('tier', 4); fx.flash(MINT, .24); fx.shake(.5); fx.ca(.6); fx.shock(r.x, 0, r.z, 2); for (let i = 0; i < 4; i++) fx.p(4, r.x, -.5, r.z, 0, 0, r.speed, .7 + i * .2, 2, 16 + i * 9, MINT, 1.4, 0, 0, 1, .1, PI / 6); fx.text(R.m.held ? 'HEX RETAKEN' : 'HEX DEFENDED', r.x, 5, r.z + 5, '#7dffcf', 42, 2.2);
  }
  function lose() { R.over = 1; r.phase = 'exit'; r.pt = 0; r.boosting = false; X.snd('fail'); fx.flash(RED, .6); fx.ca(1.2); fx.shake(.8); fx.text('HEX LOST', r.x, 5, r.z + 5, '#ff5d73', 44, 2); G.audio.music(1); }
  const stars = () => R.hex >= .6 && !r.lost ? 3 : R.hex >= .3 && r.lost < 2 ? 2 : 1;
  const fill = () => [G.clamp(R.hex / .3), r.lost < 2 ? G.clamp((R.hex - .3) / .3) : 0, r.lost ? 0 : G.clamp((R.hex - .6) / .4)];

  // ---- drawing ----
  function draw(t) {
    const hz = z => -(z - r.z), E = gl.env.pl, e = G.cam.eye, bad = 1 - R.hex, hc = R.done ? MINT : [G.lerp(CYAN[0], RED[0], bad), G.lerp(CYAN[1], RED[1], bad), G.lerp(CYAN[2], RED[2], bad)];
    { const f = r.b.cFloor, w = R.done ? 0 : bad * .85; gl.env.floor = [0, 1, 2].map(i => G.lerp(f[i], RED[i], w)); } // the grid reddens as the hex shield drains
    // on wide screens the hex under siege hangs over its world
    if (G.cam.asp > 1.15) { const q = 300, s = E[3] * q * 1.75, cx = e[0] + E[0] * q, cy = e[1] + E[1] * q, cz = e[2] + E[2] * q, { R: A, U: B } = G.cam, at = (i, m) => { const a = i * PI / 6, u = cos(a) * s * m * (i % 2 ? .866 : 1), v = sin(a) * s * m * (i % 2 ? .866 : 1); return [cx + A[0] * u + B[0] * v, cy + A[1] * u + B[1] * v, cz + A[2] * u + B[2] * v]; };
      for (let i = 0; i < 12; i++) { const on = G.clamp(R.hex * 12 - i), al = R.over ? .1 : (.12 + on * .95) * (on > 0 && on < 1 ? .6 + .4 * sin(t * 30) : 1) * (R.done ? 1.2 + .4 * sin(t * 6) : 1), p = at(i, 1), n = at(i + 1, 1), p2 = at(i, 1.09), n2 = at(i + 1, 1.09); gl.line(...p, ...n, 1.5, hc, al); gl.line(...p2, ...n2, .7, hc, al * .5); if (!(i % 2)) gl.spr(0, ...p, 7, hc, al); }
      if (!R.done && rnd() < .1 * live().length) fx.p(0, cx + G.rand(-.5, .5) * s, cy + G.rand(-.5, .5) * s, r.z - cz, 0, 0, r.speed, .3, s * .16, 2, rnd() < .5 ? HOT : WHITE, .8); }
    for (const o of r.objs) {
      if (o.k === 'seek') { const z = hz(o.z); gl.mesh('pod', o.x, o.y, z, G.qEuler(0, PI / 2, o.an), .45, .45, .7, BLACK, o.c, 1.2, o.fl * .6); gl.spr(0, o.x, o.y, z, 1.6, o.c, .8); gl.spr(1, o.x, -2.3, z, 1.8, RED, .5, 0, .08, 1); continue; }
      if (o.k !== 'foe' || o.dead || (o.st === 'in' && o.e < 0)) continue;
      const z = hz(o.z), q = G.qEuler(PI + o.yaw, .05, o.roll), g = o.camo.glow, ch = o.chg > 0 ? 1 - o.chg / o.ch0 : 0, s = o.s; G.hull.put({ mesh: o.mesh, x: o.x, y: o.y, z, q, s, camo: o.camo, glow: g, heat: .3 + ch, fl: o.fl * o.fl * .13, spin: t * 3 });
      const n = G.qRot(q, [0, 0, -1]); gl.spr(0, o.x - n[0] * s * 1.7, o.y, o.z ? z - n[2] * s * 1.7 : z, 1.3 * s, g, .8); gl.spr(2, o.x - n[0] * s * 2.6, o.y, z - n[2] * s * 2.6, .3 * s, g, 1.1, 0, 1, 0, -n[0], 0, -n[2], (o.st === 'leave' ? 4 : 1.5) * s); gl.spr(0, o.x + n[0] * s * 1.2, o.y + .1 * s, z + n[2] * s * 1.2, (.5 + ch * 1.7) * s, ch ? WHITE : g, .5 + ch); if (ch) gl.spr(3, o.x + n[0] * s * 1.6, o.y, z + n[2] * s * 1.6, (1 + ch * 4) * s, g, ch, t * 3); gl.spr(0, o.x, -2.3, z, 1.8 * s, g, .22, 0, 0, 1);
      if (o === R.aim && o.st === 'fight') for (let i = 0; i < 6; i++) { const a = t * .8 + i * PI / 3, q = o.r * 1.3, c0 = cos(a), s0 = sin(a); for (const d of [-.28, .28]) gl.line(o.x + c0 * q, o.y + s0 * q, z + 1, o.x + cos(a + d) * q * .97, o.y + sin(a + d) * q * .97, z + 1, .12, CYAN, .9); }
      if (o.st === 'fight' && (o.hp < o.max || o.ace)) { const w = .9 * s + .4, y = o.y + 1.25 * s + .7, f = max(0, o.hp / o.max); gl.line(o.x - w, y, z + 1, o.x + w, y, z + 1, .3, RED, .25); gl.line(o.x - w, y, z + 1, o.x - w + 2 * w * f, y, z + 1, .22, f > .5 ? MINT : f > .25 ? C('#ffd166') : RED, 1.5); }
    }
    for (const b of R.shots) { const z = hz(b.z), v = hypot(b.vx, b.rel); if (b.orb) { gl.spr(0, b.x, b.y, z, b.r * 2.6, b.c, .9); gl.spr(0, b.x, b.y, z, b.r * 1.1, WHITE, 1.2); gl.spr(1, b.x, b.y, z, b.r * 1.7, b.c, .7, 0, .16); } else { gl.spr(2, b.x, b.y, z, .34, b.c, 2.2, 0, 0, 0, b.vx / v, 0, b.rel / v, 1.9); gl.spr(2, b.x, b.y, z, .15, WHITE, 1.8, 0, 0, 0, b.vx / v, 0, b.rel / v, 1.5); gl.spr(0, b.x, b.y, z, 1.1, b.c, .6); } gl.spr(0, b.x, -2.3, z, b.r * 2, b.c, .3, 0, 0, 1); }
    for (const b of R.beams) { if (b.t < 0 || b.t > 1.1) continue; const z = hz(b.o.z), c = b.o.camo.glow; if (b.t < .85) { const a = b.t / .85; gl.line(b.x, -2.2, 8, b.x, -2.2, z, .5 + 1.4 * (1 - a), RED, .25 + .6 * a * (.6 + .4 * sin(t * 40))); gl.line(b.x, .1, 6, b.o.x, b.o.y, z, .06 + .06 * a, c, .5 + a * .5); } else { const a = 1 - (b.t - .85) / .25; gl.line(b.x, .2, 12, b.x, .2, z, 1.5 * a + .2, c, 2 * a); gl.line(b.x, .2, 12, b.x, .2, z, .6 * a + .1, WHITE, 2 * a); gl.line(b.x, -2.2, 12, b.x, -2.2, z, 2.6, c, a); gl.spr(0, b.x, .2, z, 5 * a, c, 1); } }
  }
  return { begin, move, seek, hit, down, lose, step, draw, live, stars, fill, get R() { return R; } };
})();
