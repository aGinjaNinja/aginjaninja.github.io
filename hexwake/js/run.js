'use strict';
// The expedition: flight, hazards, weapons, loot, power-ups, finish.
G.run = (() => {
  const W = G.FW, gl = G.gl, fx = G.fx, { sin, cos, hypot, abs, min, max, random: rnd, PI } = Math, TAU = G.TAU;
  const WHITE = G.col('#ffffff'), RED = G.col('#ff3b52'), GOLD = G.col('#ffd166'), ORE = G.col('#c9a27a'), CORE = G.col('#9dffce'), CYAN = G.col('#7df9ff'), SHLD = G.col('#5cc8ff'), DARK = G.col('#3a3a48'), IRON = [.02, .02, .028], IRONC = G.col('#ff2a10'), HOTC = G.col('#ff9a4a');
  const GRIP = 1.36; // how far the ship moves on screen for each inch a finger drags
  const TIERS = [0, 30, 75, 140, 230], TMUL = [1, 1.25, 1.5, 1.75, 2];
  const PTS = { gem: [10, 20, 40, 80], kill: 20, near: 100, ring: 50, ore: 2, core: 200 }, LEGS = 8; // points | parts of the course a score is remembered by
  const dust = Array.from({ length: 110 }, () => ({ x: G.rand(-46, 46), y: G.rand(-7, 18), z: G.rand(0, 220) }));
  let r = null, scen = [], kit = null; // kit: the ship of a challenge, in place of the player's own
  const snd = (k, ...a) => { if (!r.demo) G.S[k](...a); };
  const rz = z => -(z - r.z);

  function start(sec, o = {}) {
    kit = o.duel ? G.share.kitOf(o.duel.kit) : null; const st = G.calcStats(), lvl = G.genLevel(sec, st), b = sec.biome, rn = G.rng(sec.seed ^ 0x5a5a), e = gl.env, dark = sec.mods.includes('dark');
    r = {
      sec, st, lvl, b, demo: !!o.demo, t: 0, T: 0, z: 0, x: lvl.path(0), vx: 0, roll: 0, speed: 0, slow: 1, boost: st.boostMax * .7, boosting: false, spent: false, ringT: 0, hull0: o.duel ? 1 : 1 + G.save.lives, shield: st.shield, shCd: st.shieldT, inv: 0,
      phase: 'intro', pt: 0, objs: [], next: 0, bul: [], loot: [], q: [], haul: { dust: 0, ore: 0, cores: 0, gems: [0, 0, 0, 0] }, chain: 0, chainT: 0, tier: 0, best: 0, near: 0, kills: 0, lost: 0, pu: {}, fire: 0, novaR: 0, novaZ: 0, novaX: 0,
      tx: null, pop: null, burn: 0, gm: o.demo || o.duel ? 1 : G.daily.mul('gem'), xm: o.demo || o.duel ? 1 : G.daily.mul('xp'), D: o.demo || sec.raid ? 0 : G.danger(sec.ring, st), star: G.pace(sec, st), tip: '', tipT: 0, tutor: o.demo || o.duel || sec.raid ? 0 : o.tutor ? 2 : G.save.tut ? 0 : 1, duel: o.duel || null, goal: o.duel ? o.duel.s : 0, pts: 0, hits: 0, legs: [], pace: null, lead: 0, ahead: 0, leadT: 0, cr: 0, bfx: -9, camX: lvl.path(0) * .6, fol: 0, fov: 1, adv: 0, hist: [],
    };
    G.ghost.start(r);
    if (r.duel) r.pace = [0, ...(G.share.legs(r.duel) || Array.from({ length: LEGS - 1 }, (_, i) => r.goal * (i + 1) / LEGS)), r.goal];
    gl.sky(b.neb, sec.seed % 1000);
    const nm = v => { const l = hypot(...v); return v.map(a => a / l); }, side = rn.chance(.5) ? 1 : -1;
    Object.assign(e, { sun: nm([-side * rn.r(.15, .6), rn.r(.05, .14), -1]), sunC: b.cSun, amb: b.cAmb.map(v => v * (dark ? .7 : 1.5)), rim: b.cRim, fog: b.cFog.map(v => v * (dark ? .3 : 1)), fogD: dark ? .0115 : .0052, floor: b.cFloor, floorI: dark ? .55 : 1, bgI: dark ? .14 : .4, floorY: -2.6, W, pl: [...nm([side * rn.r(.12, .62), rn.r(.07, .2), -1]), rn.r(.09, .22)], plC: b.cPl[0], plD: b.cPl[1], ring: rn.chance(.5) ? 1 : 0, rn: nm([rn.r(-.4, .4), 1, rn.r(.1, .5)]) });
    scen = Array.from({ length: 34 }, () => { const s = rn.r(1.6, 8), sd = rn.chance(.5) ? 1 : -1; return { x: sd * rn.r(W + 8 + s, 74), y: rn.r(-16, 11), z: rn() * 260, s, v: rn.i(0, 3), q: [rn.r(-1, 1), rn.r(-1, 1), rn.r(-1, 1)], w: rn.r(-.3, .3), em: rn.chance(.3) ? .8 : .1 }; });
    r.raid = sec.raid ? G.foes.begin(r, { hurt, chain, drop, snd }) : null;
    fx.clear(); fx.fly = true; G.cam.shift = [0, 0]; e.room = 0; gl.post.lens = []; G.hull.prep(G.camo());
    if (!r.demo) { G.audio.music(r.raid ? 4 : 2, b); snd('launch'); }
    return r;
  }

  // ---- scoring helpers ----
  const points = n => { if (r.phase === 'fly' || r.phase === 'exit') r.pts += n * TMUL[r.tier]; };
  // Points count for more the faster the course is flown: twice the 1-star pace doubles them.
  const swift = () => max(1, r.sec.par[1] * min(1, r.z / r.lvl.L) / max(1, r.t)), live = () => r.pts * swift(), r10 = v => Math.round(v / 10) * 10;
  // A challenge: how far ahead of the friend's score at this point of the course, or behind it.
  function race(dt) {
    const f = G.clamp(r.z / r.lvl.L) * LEGS, i = min(LEGS - 1, Math.floor(f)), was = r.ahead; r.lead = live() - G.lerp(r.pace[i], r.pace[i + 1], f - i); r.leadT -= dt;
    const e = 40 + r.goal * .008, n = r.lead > e ? 1 : r.lead < -e ? -1 : was; if (n === was || r.leadT > 0 || f < .5) return; r.ahead = n; r.leadT = 3;
    if (n > 0) { fx.text('IN THE LEAD', r.x, 5, r.z + 5, '#9dffce', 28, 1.4); fx.ripple(r.x, r.z, 1, CORE); snd('ring'); } else if (was > 0) { fx.text('OVERTAKEN', r.x, 5, r.z + 5, '#ff8ae0', 25, 1.3); snd('empty'); }
  }
  function chain(n) {
    if (r.phase !== 'fly') return;
    r.chain += n; r.chainT = 2.8; r.best = max(r.best, r.chain);
    let t = 0; while (t < 4 && r.chain >= TIERS[t + 1]) t++;
    if (t > r.tier) { r.tier = t; snd('tier', t); fx.text('CHAIN ×' + TMUL[t], r.x, 4, r.z + 4, '#ffd166', 34, 1.3); fx.p(1, r.x, 0, r.z, 0, 0, r.speed, .6, 1, 11, GOLD, 1.6, 0, 0, 1, .06); fx.ripple(r.x, r.z, 1, GOLD); fx.ca(.25); }
  }
  const prop = v => { const f = Math.floor(v); return f + (rnd() < v - f ? 1 : 0); };
  function drop(x, z, kind, t, n, sp = 8) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = sp * (.3 + rnd()); r.loot.push({ k: kind, t, x, y: 0, z, vx: cos(a) * v, vy: rnd() * 5, vz: sin(a) * v + r.speed * .5, l: 0, an: rnd() * 6, loot: true }); } }
  function collect(o) {
    const g = o.k === 'gem' ? G.GEMS[o.t] : null, c = g ? g.col : o.k === 'ore' ? ORE : CORE;
    if (g) {
      const n = g.v * (r.pu.prism ? 2 : 1), v = n * TMUL[r.tier] * r.gm; points(PTS.gem[o.t] * n / g.v); r.haul.dust += v; r.haul.gems[o.t]++; chain(1); r.boost = min(r.st.boostMax, r.boost + .6 + o.t);
      snd('gem', r.chain % 20, o.t); tally(v, g, o.t);
      if (o.t > 1) { fx.ripple(r.x, r.z, .7, c); fx.p(3, r.x, .3, r.z, 0, 0, r.speed, .35, 5, 1, c, 1.2); }
    } else if (o.k === 'ore') { r.haul.ore++; points(PTS.ore); snd('ore'); r.boost = min(r.st.boostMax, r.boost + .5); } else { r.haul.cores++; points(PTS.core); snd('power'); fx.text('+1 CORE', r.x, 3, r.z + 2, '#9dffce', 30, 1.5); fx.flash(CORE, .2); fx.ripple(r.x, r.z, 1.2, CORE); }
    if (o.t || r.T - r.cr > .09) { r.cr = r.T; fx.p(1, r.x, .2, r.z + .4, 0, 0, r.speed, .26, .5, 1.9 + (o.t || 0) * .6, c, .5, 0, 0, 0, .12); } fx.burst(r.x, .2, r.z + .9, c, 3, 7, .2, .3, r.speed);
  }
  // Gems add up in one running total above the ship instead of a pile of small numbers.
  function tally(v, g, t) {
    let p = r.pop; if (p && p.l > .12) { p.v += v; if (t >= p.t) { p.t = t; p.c = g.col.css; } p.l = p.L * .94; p.y += (G.cam.project(r.x, 1.7, 0).y - p.y) * .5; } else { p = r.pop = fx.text('', r.x, 1.7, r.z, g.col.css, 17, .8, { vy: 1.4 }); p.v = v; p.t = t; }
    p.str = '+' + G.fmt(p.v); p.size = min(30, 17 + p.t * 3 + p.v / 60); p.x = G.cam.project(r.x, 1.7, 0).x;
  }
  function destroy(o, by) {
    if (o.foe) return G.foes.down(o); if (o.dead) return; o.dead = true; if (o.k === 'seek') { fx.boom(o.x, o.y, o.z, .8, o.c, r.speed * .5); snd('boom', .5); return chain(2); } r.kills++; points(PTS.kill);
    const m = r.st.mining, b = r.b;
    if (o.k === 'rock') {
      const c = o.rich ? G.GEMS[o.t].col : b.cAcc, s = o.titan ? 3 : G.clamp(o.r * .62, .5, 2);
      fx.boom(o.x, 0, o.z, s, c, r.speed * .25); fx.debris(o.x, 0, o.z, 5 + s * 6 | 0, o.r, b.cRock, c, o.rich ? 1.2 : .15, 6 + s * 5); snd('boom', s / 2); chain(o.titan ? 6 : 1);
      drop(o.x, o.z, 'ore', 0, prop((o.titan ? 11 : o.r > 2 ? 3 : o.r > 1.2 ? 1.5 : .6) * m));
      if (o.rich) { const n = prop((o.titan ? 13 : 1.6 + o.r * 1.2) * m); for (let i = 0; i < n; i++) drop(o.x, o.z, 'gem', rnd() < .55 ? o.t : max(0, o.t - 1), 1, 11); } else if (rnd() < .24 * m) drop(o.x, o.z, 'gem', rnd() < .12 + r.st.luck * .2 ? 1 : 0, 1);
      if (o.titan) { fx.stop(.1); fx.text('TITAN DOWN', o.x, 4, o.z, '#ffd166', 32, 1.4); }
    } else if (o.k === 'spire') {
      const c = G.GEMS[o.t].col; fx.boom(o.x, 0, o.z, .9, c, r.speed * .25); fx.debris(o.x, 0, o.z, 12, o.r, c, c, 1.4, 11); snd('crystal'); chain(2);
      for (let i = 0, n = prop((3 + o.r * 1.6) * m); i < n; i++) drop(o.x, o.z, 'gem', rnd() < .3 ? max(o.t, 1) : o.t ? 1 : 0, 1, 10);
    } else if (o.k === 'mine') {
      fx.boom(o.x, 0, o.z, 1.7, RED, r.speed * .25); snd('boom', 1); chain(1); fx.p(1, o.x, -1, o.z, 0, 0, 0, .5, 1, 8, RED, 1.6, 0, 0, 1, .08);
      for (const q of r.objs) if (!q.dead && q !== o && q.hp && hypot(q.x - o.x, q.z - o.z) < 7.5 + (q.r || 0)) r.q.push({ t: .07 + rnd() * .09, f: () => dmg(q, 14) });
    } else if (o.k === 'cache') { fx.boom(o.x, 0, o.z, 1.2, CORE, r.speed * .25); snd('crystal'); drop(o.x, o.z, 'core', 0, 1, 2); drop(o.x, o.z, 'gem', 2, 4, 9); drop(o.x, o.z, 'gem', 3, 1, 6); chain(3); fx.text('RELIC CACHE', o.x, 4, o.z, '#9dffce', 26, 1.2); } else { fx.boom(o.x, 0, o.z, 1.8, b.cAcc, r.speed * .25); fx.debris(o.x, 0, o.z, 10, 2, DARK, b.cAcc, .6, 10); snd('boom', 1); chain(2); }
    if (by === 'ram') fx.quake(.14);
  }
  function dmg(o, d) { if (o.foe) return G.foes.hit(o, d); if (o.dead || !o.hp) return; o.hp -= d; o.fl = 1; if (o.hp <= 0) destroy(o); }
  function cutArc(o) { o.off = true; const px = o.hitX; fx.boom(px, 0, o.z, 1.1, r.b.cAcc, 0); snd('boom', .6); chain(2); drop(px, o.z, 'gem', 1, prop(2 * r.st.mining)); fx.text('ARC CUT', px, 3, o.z, r.b.acc, 20); r.kills++; points(PTS.kill); }

  function hurt(o) {
    if (r.inv > 0 || r.phase !== 'fly' || r.pu.comet || (r.raid && r.raid.done)) return; // a raid that is won stays won
    r.hits++;
    if (r.shield > 0) {
      r.shield--; r.shCd = r.st.shieldT; r.inv = 1.2; r.slow = .72; snd('shield'); fx.shake(.45); fx.flash(SHLD, .3); fx.ca(.6); fx.shock(r.x, 0, r.z, .9); fx.p(4, r.x, 0, r.z, 0, 0, r.speed, .5, 2, 5, SHLD, 2, 0, 0, 0, .3, PI / 6); fx.spark(r.x, 0, r.z, SHLD, 40, 26, .6, r.speed); fx.ripple(r.x, r.z, 1.6, SHLD); fx.text('SHIELD HELD', r.x, 3, r.z, '#8fdcff', 22);
      if (r.st.burst) { for (const q of r.objs) { const d = hypot(q.x - r.x, q.z - r.z); if (q.hp && !q.dead && q !== o && d < r.st.burst) r.q.push({ t: d * .012, f: () => q.foe ? dmg(q, 30 * r.st.dmg) : destroy(q) }); } for (let i = 0; i < 3; i++) fx.p(1, r.x, -.5, r.z, 0, 0, r.speed * .6, .5 + i * .12, 2, r.st.burst * (.6 + i * .2), SHLD, 1.5, 0, 0, 1, .05); snd('nova'); fx.shake(.4); }
      if (o && o.hp) destroy(o, 'ram'); return;
    }
    const spare = r.demo || (!r.duel && G.save.lives > 0); r.lost++; r.chain = r.tier = 0; r.phase = spare ? 'dead' : 'fail'; r.pt = 0; r.boosting = false; r.pu = {}; if (spare && !r.demo) { G.save.lives--; G.store(); } // 'dead': an extra life takes over on the spot. 'fail': the level has to be started again.
    if (o && o.hp && !o.titan) destroy(o, 'ram');
    const gl0 = livery().glow; snd('hurt'); fx.boom(r.x, 0, r.z, 2.6, gl0, r.speed * .3); fx.debris(r.x, 0, r.z, 26, 1.6, livery().hull, gl0, 1, 14); fx.shake(1); fx.flash(RED, .55); fx.ca(1.4); fx.stop(.12); fx.shock(r.x, 0, r.z, 1.6); r.speed *= .4;
    if (r.phase === 'fail') snd('fail');
  }
  const livery = G.camo;

  function power(id) {
    const p = G.POWER[id]; snd(id === 'nova' ? 'nova' : 'power'); fx.text(p.name.toUpperCase(), r.x, 4.5, r.z + 3, p.col.css, 30, 1.4); fx.flash(p.col, .14); fx.ripple(r.x, r.z, 1, p.col); fx.p(1, r.x, 0, r.z, 0, 0, r.speed, .6, 2, 9, p.col, .4, 0, 0, 1, .06); fx.spark(r.x, 0, r.z, p.col, 30, 22, .7, r.speed); chain(3);
    if (p.dur) r.pu[id] = { t: p.dur * r.st.dur, T: p.dur * r.st.dur };
    if (id === 'shield') r.shield = min(r.shield + 1, 5); if (id === 'hull') r.shield = min(r.shield + 2, 5);
    if (id === 'nova') { r.novaR = 1; r.novaZ = r.z; r.novaX = r.x; fx.shock(r.x, 0, r.z, 2); fx.shake(.8); fx.flash(WHITE, .5); fx.ca(1); }
  }

  // ---- weapons ----
  function shoot(dt) {
    const id = r.demo ? 'pulse' : G.weapon(), w = G.WEAPONS[id], st = r.st, over = r.pu.over;
    r.fire -= dt; if (r.fire > 0) return;
    const rg = { pulse: 105, scatter: 58, lance: 130, seeker: 95, arc: 50 }[id];
    const tg = r.objs.filter(o => !o.dead && !o.safe && (o.hp || (o.k === 'arc' && !o.off)) && o.z > r.z + 1 && o.z < r.z + rg && abs((o.k === 'arc' ? (abs(o.x - r.x) < abs(o.x2 - r.x) ? o.x : o.x2) : o.x) - r.x) < (o.r || 1) + (id === 'seeker' ? 13 : id === 'arc' ? 10 : id === 'scatter' ? 9 : min(9, 2.5 + (o.z - r.z) * .13)));
    if (r.raid) r.raid.aim = null; if (!tg.length) { r.fire = 0; return; }
    r.fire = w.every / st.rate / (over ? 2 : 1); const n = st.barrels + (over ? 1 : 0), d = w.dmg * st.dmg, z = r.z + 1.8; snd('laser', id);
    const B = (x, vx, o = {}) => r.bul.push({ x, z, vx, vz: r.speed + 125, l: rg / 125, d, w: id, c: w.col, ...o });
    const foe = tg.reduce((a, o) => o.foe && (!a || abs(o.x - r.x) < abs(a.x - r.x)) ? o : a, null); if (foe) { r.raid.aim = foe; if (id === 'seeker') tg.sort((a, b) => (b.foe || 0) - (a.foe || 0)); } // raiders are shot at first, and led
    const aim = foe ? { x: foe.x + foe.vx * (foe.z - r.z) / (id === 'lance' ? 230 : 125) - r.x, dz: foe.z - r.z } : tg.reduce((a, o) => { const x = (o.k === 'arc' ? (abs(o.x - r.x) < abs(o.x2 - r.x) ? o.x : o.x2) : o.x) - r.x, dz = o.z - r.z; return dz > 5 && (!a || dz < a.dz) ? { x, dz } : a; }, null), av = aim ? G.clamp(aim.x / ((aim.dz - 1.8) / (id === 'lance' ? 230 : 125)), -34, 34) : 0;
    if (id === 'pulse') for (let i = 0; i <= n; i++) B(r.x + (i - n / 2) * .75, av + (i - n / 2) * 1.2);
    else if (id === 'scatter') { const k = 5 + n; for (let i = 0; i < k; i++) B(r.x, av * .7 + (i / (k - 1) - .5) * 40 + G.rand(-2, 2)); } else if (id === 'lance') { for (let i = 0; i <= Math.floor(n / 2); i++) B(r.x + (i - Math.floor(n / 2) / 2) * 1.6, av * 1.4, { vz: r.speed + 230, l: rg / 230, pierce: 1, hit: new Set(), d: d * (1 + n * .18), big: 1 }); } else if (id === 'seeker') for (let i = 0; i <= n; i++) B(r.x + (i - n / 2) * .9, (i - n / 2) * 14 + (n ? 0 : G.rand(-9, 9)), { vz: r.speed + 60, l: 1.5, home: tg[Math.floor(rnd() * min(tg.length, 4))] });
    else { tg.sort((a, b) => (b.foe || 0) - (a.foe || 0) || hypot(a.x - r.x, a.z - r.z) - hypot(b.x - r.x, b.z - r.z)); let px = r.x, pz = z; for (const o of tg.slice(0, 2 + n)) { const ox = o.k === 'arc' ? (abs(o.x - r.x) < abs(o.x2 - r.x) ? o.x : o.x2) : o.x; bolt(px, pz, ox, o.z, w.col, 1); if (o.k === 'arc') { o.php = (o.php === undefined ? 5 : o.php) - d; o.hitX = ox; if (o.php <= 0) cutArc(o); } else dmg(o, d); fx.spark(ox, 0, o.z, w.col, 4, 10, .25); px = ox; pz = o.z; } }
    fx.p(0, r.x, 0, z, 0, 0, r.speed, .07, 1.6, .5, w.col, .8);
  }
  function bolt(x0, z0, x1, z1, c, a, y = .2) { let px = x0, py = y, pz = z0; const n = 7; for (let i = 1; i <= n; i++) { const t = i / n, j = i < n ? .9 : 0, x = G.lerp(x0, x1, t) + G.rand(-j, j), yy = y + G.rand(-j, j) * .7, z = G.lerp(z0, z1, t) + G.rand(-j, j) * .6; r.hist.push([px, py, pz, x, yy, z, c, a, .07]); px = x; py = yy; pz = z; } }

  // ---- update ----
  function spawn() {
    while (r.next < r.lvl.objs.length && r.lvl.objs[r.next].z < r.z + 190) {
      const s = r.lvl.objs[r.next++], o = { ...s, y: 0, an: rnd() * 6, born: r.T, fl: 0 }, k = (1 + .42 * (r.sec.ring - 1)) * (1 + .9 * r.D);
      if (o.k === 'gem') { r.loot.push({ ...o, l: 0 }); continue; }
      if (o.k === 'rock') { o.hp = o.iron ? 0 : (o.titan ? 46 : o.r < 1.2 ? 2 : o.r < 2 ? 5 : 12) * k; o.v = Math.floor(rnd() * 4); o.ax0 = o.x; o.ax = [rnd() - .5, rnd() - .5, rnd() - .5]; o.av = G.rand(-.9, .9) / max(1, o.r * .6); }
      if (o.k === 'spire') { o.hp = (4 + o.r * 2) * k; o.ax = [0, 1, .1]; } if (o.k === 'mine') o.hp = 2 * k; if (o.k === 'cache') { o.hp = 6; o.r = 1.1; } if (o.k === 'well') r.well = o;
      r.objs.push(o);
    }
  }
  // A word the first time something new is met.
  function tell(o) { if (r.demo || r.t < 2.6 || r.T < r.tipT + 1 || G.coach.busy) return; const k = o.iron ? 'iron' : 'sweep', T = G.save.tips; if (T[k]) return; T[k] = 1; G.store(); r.tip = k === 'iron' ? 'Red seams cannot be shot' : 'Let sweeping rocks pass'; r.tipT = r.T + 4.5; }
  const nearMiss = (gap, o) => { if (gap < 1.15 && gap > -.5 && r.phase === 'fly' && r.inv <= 0 && !o.nm && !r.pu.comet) { o.nm = 1; r.near++; points(PTS.near); chain(2); r.boost = min(r.st.boostMax, r.boost + 9 * r.st.nearK); snd('near'); fx.text('CLOSE CALL', r.x + (o.x > r.x ? -3 : 3), 1.5, r.z, '#ffffff', 19, .8); fx.p(2, (r.x + o.x) / 2, 0, r.z, 0, 0, 0, .3, .25, .05, WHITE, 1.2, 0, 0, 0, 0); fx.ca(.22); } };

  function step(dt, inp) {
    const st = r.st, p = r.phase; r.T += dt; r.pt += dt;
    const chrono = r.pu.chrono && p === 'fly' ? .55 : 1, wdt = dt * chrono; // world dt
    if (p === 'fly' || p === 'dead') r.t += wdt;
    // steering
    let want = 0;
    if (r.demo) { const la = r.lvl.path(r.z + 16); want = G.clamp((la - r.x) * 5, -st.lat, st.lat); inp = { boost: sin(r.T * .7) > .1 }; } else if (inp.mode === 'mouse') { const a = G.cam.project(0, 0, 0), b = G.cam.project(1, 0, 0); want = G.clamp(((inp.px - a.x) / (b.x - a.x) - r.x) * 9, -st.lat * 1.15, st.lat * 1.15); } else if (inp.mode === 'touch') { if (inp.dx) { r.tx = G.clamp((r.tx === null ? r.x : r.tx) + inp.dx, -W, W); inp.dx = 0; } if (r.tx !== null) want = G.clamp((r.tx - r.x) * 16, -st.lat * 2.2, st.lat * 2.2); } else want = inp.axis * st.lat;
    if (p === 'dead' || p === 'fail' || p === 'down') want = 0; if (p === 'exit') want = G.clamp((0 - r.x) * 3, -st.lat, st.lat);
    r.vx = G.damp(r.vx, want, st.resp * (inp.mode === 'touch' ? 4 : 1), dt); r.x += r.vx * dt;
    const lim = W - .9; if (abs(r.x) > lim) { r.x = G.clamp(r.x, -lim, lim); r.vx *= .5; if (rnd() < .3 && p === 'fly') fx.spark(r.x + Math.sign(r.x) * .8, -.5, r.z, r.b.cFloor, 2, 9, .3, r.speed * .6); }
    r.roll = G.damp(r.roll, -r.vx / st.lat * .8, 10, dt);
    // boost
    const wb = inp.boost && p === 'fly';
    if (wb && !r.spent && r.boost > 2) { if (!r.boosting) { if (r.T - r.bfx > 1) { snd('boost'); fx.quake(.1); fx.ripple(r.x, r.z, .7, livery().glow); fx.p(1, r.x, 0, r.z - 1, 0, 0, r.speed, .4, .6, 5, livery().glow, 1, 0, 0, 2, .08); } r.bfx = r.T; } r.boosting = true; r.burn += dt; r.boost -= 29 * st.drain * dt; if (r.boost <= 0) { r.boost = 0; r.spent = true; snd('empty'); } } else { r.boosting = false; r.boost = min(st.boostMax, r.boost + st.boostRegen * dt); }
    if (r.spent && (r.boost > st.boostMax * .18 && !wb)) r.spent = false; if (r.spent && !wb && r.boost > 6) r.spent = false;
    r.slow = min(1, r.slow + dt * .45); r.ringT = max(0, r.ringT - dt);
    let v = st.speed * r.sec.speedK * (r.D || G.HARD && !r.raid && !r.demo ? 1 + (.05 * G.HARD + .1 * r.D) * min(1, r.z / r.lvl.L) : 1) * (1 + (r.boosting ? .6 : 0) + (r.ringT ? .25 : 0) + (r.pu.comet ? .25 : 0)) * r.slow;
    if (p === 'intro') v *= .4 + r.pt; if (p === 'dead') v *= .3; if (p === 'fail') v *= .16; if (p === 'down') v = 0; if (p === 'exit') v = 190; if (p === 'warp') v = 130; if (p === 'drift') v = 9;
    r.speed = G.damp(r.speed, v, p === 'exit' ? 5 : 3.4, dt); r.z += r.speed * wdt;
    if (p === 'fly' && !r.raid) { if (r.legs.length < LEGS - 1 && r.z >= r.lvl.L * (r.legs.length + 1) / LEGS) r.legs.push(live()); if (r.duel) race(dt); }
    if (p === 'intro' && r.pt > .95) { r.phase = 'fly'; r.pt = 0; if (st.head && !r.demo) power(G.pick(Object.keys(G.POWER).filter(k => G.POWER[k].dur && G.has(G.POWER, k)))); }
    if (p === 'dead' && r.pt > .95) { if (!r.demo) { const n = G.save.lives; fx.text('EXTRA LIFE', r.x, 5, r.z + 5, '#ff9fb0', 34, 1.6); fx.text(n ? n + ' LEFT' : 'NONE LEFT', r.x, 3, r.z + 5, '#ffffff', 19, 1.6); } r.phase = 'fly'; r.inv = 2.6; r.shield = min(5, r.shield + st.guard); r.slow = .55; r.x = r.lvl.path(r.z + 10); r.vx = 0; r.tx = r.x; snd('spawn'); fx.flash(livery().glow, .2); fx.p(1, r.x, 0, r.z, 0, 0, r.speed, .6, 7, .5, livery().glow, 2, 0, 0, 0, .12); fx.ripple(r.x, r.z, 1.4, livery().glow); for (const o of r.objs) if (o.hp && !o.titan && !o.foe && hypot(o.x - r.x, o.z - r.z) < 17) destroy(o); }
    if (p === 'exit' && r.pt > 1.15) { r.phase = 'warp'; r.objs = []; r.loot = []; r.bul = []; end(!(r.raid && r.raid.over)); }
    if (p === 'fail' && r.pt > .6) { r.phase = 'down'; r.pt = 0; G.main.down(); } // waits for the player to choose
    if (p === 'fly' && r.z >= r.lvl.L && r.raid && !r.raid.done) G.foes.lose(); else if (p === 'fly' && r.z >= r.lvl.L) { r.phase = 'exit'; r.pt = 0; if (r.duel && r10(live()) > r.goal) { fx.text('SCORE BEATEN', r.x, 5, r.z + 4, '#ff8ae0', 36, 1.6); snd('tier', 4); } snd('gate'); fx.flash(WHITE, .7); fx.ca(1.2); fx.shake(.4); fx.shock(r.x, 0, r.z + 4, 2.2); fx.spark(r.x, 0, r.z, r.b.cAcc, 90, 50, 1, r.speed); r.boosting = false; if (!r.demo) G.audio.music(1); }
    r.inv = max(0, r.inv - dt);
    if (st.shield && r.shield < st.shield && p === 'fly') { r.shCd -= dt; if (r.shCd <= 0) { r.shield++; r.shCd = st.shieldT; snd('spawn'); fx.p(4, r.x, 0, r.z, 0, 0, r.speed, .5, 5, 2, SHLD, 1.2, 0, 0, 0, .2, PI / 6); } }
    for (const k in r.pu) if ((r.pu[k].t -= dt) <= 0) delete r.pu[k];
    if (r.chain && p === 'fly' && (r.chainT -= dt) <= 0) { if (r.chain > 9) fx.text('CHAIN ' + r.chain, r.x, 3, r.z, '#b9a9e8', 18); r.chain = r.tier = 0; }
    for (let i = r.q.length; i--;) if ((r.q[i].t -= dt) <= 0) r.q.splice(i, 1)[0].f();
    if (r.novaR) { r.novaR += 190 * dt; for (const o of r.objs) if (!o.dead && o.k !== 'ring' && o.k !== 'pod' && o.k !== 'well' && hypot(o.x - r.novaX, o.z - r.novaZ) < r.novaR) { if (o.k === 'arc') { if (!o.off) { o.hitX = (o.x + o.x2) / 2; cutArc(o); } } else if (o.foe) { if (o.nv !== r.novaZ) { o.nv = r.novaZ; dmg(o, 26 * r.st.dmg); } } else destroy(o); } fx.p(1, r.novaX, -1, r.novaZ, 0, 0, 0, .12, r.novaR, r.novaR + 4, GOLD, .8, 0, 0, 1, .03); if (r.novaR > 165) r.novaR = 0; }
    if (p === 'warp' || p === 'drift') return;
    spawn();
    if (p === 'fly') shoot(dt);
    objects(wdt, dt); bullets(dt); loot(wdt, dt); if (r.raid) G.foes.step(wdt);
  }

  function objects(dt) {
    const fly = r.phase === 'fly', ram = r.pu.comet; let pull = 0;
    for (const o of r.objs) {
      if (o.dead) continue; o.fl = max(0, o.fl - dt * 8); if (o.foe) { G.foes.move(o, dt); continue; } if (o.k === 'seek') { G.foes.seek(o, dt); continue; } const dz = o.z - r.z;
      if (o.vx) { o.x += o.vx * dt; if (abs(o.x - o.ax0) > 1.5) { o.x = o.ax0 + Math.sign(o.x - o.ax0) * 1.5; o.vx *= -1; } } if (o.av) o.an += o.av * dt; if (o.sweep) { o.x = o.cx + o.sweep * G.clamp(dz, -90, 185) * .15; if (dz < 130 && rnd() < dt * 40) fx.p(0, o.x + o.sweep * o.r * .6, 0, o.z, o.sweep * G.rand(2, 5), G.rand(-1, 1), 0, .55, o.r * .8, .1, o.iron ? IRONC : HOTC, .8); } if ((o.iron || o.sweep) && dz < 85 && dz > 20 && fly) tell(o);
      if (o.k === 'orb') { o.px = o.x; o.x = o.x0 + sin(r.t * o.sp + o.ph) * o.amp; if (dz < 130 && rnd() < .5) fx.p(0, o.x, 0, o.z, G.rand(-2, 2), G.rand(0, 3), 0, .5, 1.6, .2, r.b.cAcc, .6); }
      const dx = o.x - r.x, ad = abs(dx);
      if (o.k === 'ring') { if (!o.got && abs(dz) < 1.6 && ad < 3) { o.got = 1; points(PTS.ring); r.ringT = 1.5; r.boost = min(r.st.boostMax, r.boost + 26); chain(2); snd('ring'); fx.text('SLIPSTREAM', r.x, 3, r.z + 2, r.b.acc, 22); fx.flash(r.b.cAcc, .12); fx.ripple(r.x, r.z, 1.3, r.b.cAcc); fx.ca(.5); fx.p(1, o.x, 0, o.z, 0, 0, r.speed * .8, .6, 2.6, 9, r.b.cAcc, 2, 0, 0, 2, .08); fx.spark(o.x, 0, o.z, r.b.cAcc, 30, 18, .6, r.speed); } } else if (o.k === 'pod') { if (hypot(dx, dz) < 2.3 && fly) { o.dead = true; power(o.p); } else if (fly && dz < 14 && dz > -3 && ad < 6) o.x -= Math.sign(dx) * min(ad, 9 * dt); } else if (o.k === 'arc') {
        if (fly && !o.off && abs(dz) < .9 && r.x > o.x - .5 && r.x < o.x2 + .5) { if (ram) { o.hitX = r.x; cutArc(o); } else { o.off = true; hurt(null); } } else if (dz < 0 && !o.nm && !o.off && dz > -3) nearMiss(min(abs(o.x - r.x), abs(o.x2 - r.x)) - .9, o);
      } else if (o.k === 'hulk') { if (fly && ad < o.w + r.st.rad + .03 && abs(dz) < o.d + .7) { if (ram) destroy(o, 'ram'); else { hurt(null); if (r.phase === 'fly') r.x = o.x - Math.sign(dx || 1) * (o.w + 1.2); } } else if (dz < -o.d && dz > -o.d - 3) nearMiss(ad - o.w - r.st.rad - .08, o); } else {
        if (o.k === 'well' && abs(dz) < 26) { const d = max(2, hypot(dx, dz)); pull += Math.sign(dx) * 13 * max(0, 1 - d / 26); }
        const d = hypot(dx, dz), rad = (o.r || 1) * (o.k === 'rock' ? .86 : .9) + r.st.rad;
        if (fly && d < rad) { if (ram && o.k !== 'well') destroy(o, 'ram'); else if (o.k === 'cache' || (r.st.drill && o.k === 'rock' && o.r < 1.35 && !o.iron)) destroy(o, 'ram'); else hurt(o); } else if (dz < 0 && dz > -3 && o.k !== 'cache') nearMiss(ad - (o.r || 1) - r.st.rad - .08, o);
      }
      if (dz < -16) o.dead = true;
    }
    if (pull && fly && !ram) r.x += pull * dt;
    if (r.objs.some(o => o.dead)) r.objs = r.objs.filter(o => !o.dead);
  }
  function bullets(dt) {
    for (const b of r.bul) {
      b.l -= dt; if (b.l <= 0) continue;
      if (b.home) { if (b.home.dead || b.home.z < b.z) b.home = null; else { b.vx = G.damp(b.vx, G.clamp((b.home.x - b.x) * 8, -70, 70), 9, dt); b.vz += 90 * dt; } if (rnd() < .6) fx.p(0, b.x, 0, b.z, 0, 0, r.speed * .6, .25, .5, .05, b.c, .7); }
      const st = b.vz * dt; b.x += b.vx * dt; b.z += st; if (abs(b.x) > W + 8) { b.l = 0; continue; }
      for (const o of r.objs) {
        if (o.dead || o.safe || b.z < o.z - 8 || b.z - st > o.z + 8 || o.k === 'ring' || o.k === 'pod' || o.k === 'well') continue;
        let hit = false;
        if (o.k === 'arc') { if (o.off) continue; for (const px of [o.x, o.x2]) if (abs(b.x - px) < 1.2 && b.z >= o.z && b.z - st <= o.z + .6) { hit = true; o.php = (o.php === undefined ? 4 + r.sec.ring : o.php) - b.d; o.hitX = px; o.fl = 1; if (o.php <= 0) cutArc(o); } } else if (o.k === 'hulk') hit = abs(b.x - o.x) < o.w && b.z > o.z - o.d && b.z - st < o.z + o.d;
        else { const R = (o.r || 1) + (b.big ? .7 : .25), cz = G.clamp(o.z, b.z - st, b.z); hit = hypot(b.x - o.x, cz - o.z) < R; if (hit && b.hit) { if (b.hit.has(o)) continue; b.hit.add(o); } }
        if (!hit) continue;
        if (o.hp) { dmg(o, b.d); if (b.w === 'seeker') { fx.p(1, b.x, 0, b.z, 0, 0, 0, .3, .5, 3.4, b.c, 1.2, 0, 0, 0, .12); for (const q of r.objs) if (q !== o && q.hp && !q.dead && hypot(q.x - b.x, q.z - b.z) < 3.6 + q.r) dmg(q, b.d * .6); } }
        if (!o.dead) snd('hit'); fx.spark(b.x, 0, max(b.z - st, o.z - (o.r || 1)), b.c, b.big ? 14 : 5, 13, .3); fx.p(0, b.x, 0, o.z - (o.r || 1), 0, 0, 0, .12, b.big ? 2.4 : 1.2, .3, b.c, .9);
        if (!(b.pierce && o.hp)) { b.l = 0; break; }
      }
    }
    r.bul = r.bul.filter(b => b.l > 0);
  }
  function loot(wdt) {
    const fly = r.phase === 'fly' || r.phase === 'exit', mg = r.st.magnet * (r.pu.magnet ? 4.5 : 1);
    for (const o of r.loot) {
      o.l += wdt; o.an += wdt * 3;
      if (o.vx !== undefined) { o.x = G.clamp(o.x + o.vx * wdt, -W, W); o.y += o.vy * wdt; o.z += o.vz * wdt; const k = Math.exp(-2.4 * wdt); o.vx *= k; o.vz *= k; o.vy = (o.vy - o.y * 14 * wdt) * k; }
      const dx = r.x - o.x, dz = r.z - o.z, d = hypot(dx, dz);
      if (fly && !o.hom && d < (o.loot ? (o.l > .32 ? mg + 9 : 0) : mg)) { o.hom = .001; }
      if (o.hom && fly) { o.hom += wdt; const v = 14 + o.hom * 130, m = min(v * wdt, d); o.x += dx / (d || 1) * m; o.z += dz / (d || 1) * m + r.speed * wdt * min(1, o.hom * 3.5); o.y = G.damp(o.y, 0, 8, wdt); }
      if (fly && d < 1.7) { o.dead = true; collect(o); } else if (dz > 26) o.dead = true;
    }
    r.loot = r.loot.filter(o => !o.dead);
  }
  const sum = (win, stars, fell) => ({ sec: r.sec, win, stars, fell, time: r.t, lost: r.lost, haul: r.haul, best: r.best, near: r.near, kills: r.kills, hits: r.hits, burn: r.burn, gm: r.gm, xm: r.xm, score: win && !r.raid && !r.lost ? r10(live()) : 0, legs: r.legs.slice(), star: r.star, duel: r.duel, goal: r.goal, raid: r.raid, prog: min(1, r.z / r.lvl.L) }); // fell: it ended in a crash
  function end(win, fell) {
    if (r.demo) { G.main.demoNext(); return; }
    const s = r.sec, stars = !win ? 0 : r.raid ? G.foes.stars() : r.lost === 0 && r.t <= r.star[3] ? 3 : r.lost === 0 && r.t <= r.star[2] ? 2 : r.lost === 0 || (r.lost === 1 && r.t <= r.star[1]) ? 1 : 0;
    G.main.finish(sum(win, stars, fell));
  }

  function update(dt, inp) {
    if (!r) return; const n = Math.ceil(dt / .0175), z0 = r.z; for (let i = 0; i < n; i++) step(dt / n, inp); if (!r) return; r.adv = r.z - z0; G.ghost.tick(r);
    for (const h of r.hist) h[8] -= dt; r.hist = r.hist.filter(h => h[8] > 0);
    // camera
    const C = G.cam, asp = innerWidth / innerHeight, por = G.clamp((1.15 - asp) / .6), sp = G.clamp((r.speed / r.st.speed - 1) / .9, -.3, 1.2), it = r.phase === 'intro' ? 1 - G.ease.out(min(1, r.pt / 1.0)) : 0;
    const tch = !r.demo && (G.isTouch || inp.mode === 'touch'), fol = tch ? G.lerp(.47, .52, por) : G.lerp(.62, .84, por), wide = tch ? por : 0; r.fol = r.fol ? G.damp(r.fol, fol, 4, dt) : fol; // under a finger the view holds steadier, so the ship goes where the finger sends it
    r.camX = G.damp(r.camX, r.x * r.fol, tch ? 20 : 7, dt); r.fov = G.damp(r.fov, G.lerp(58, 72, por) + wide * 3 + max(0, sp) * 13, 4, dt);
    const s = fx.sh, y = G.lerp(10.5, 15.5, por) + wide * 1.6, z = G.lerp(13, 15.5, por) + wide * 1.6;
    C.eye = [r.camX + s[0] + it * 6, y + s[1] - it * 7.5, z - max(0, sp) * 1.5 + it * 10]; C.tgt = [r.camX * .96 + s[0] * .6, 0, G.lerp(-20, -17, por)]; C.roll = -r.vx * .0009 + s[2] + it * .25; C.fov = r.fov * PI / 180;
    gl.post.radial = G.damp(gl.post.radial, r.phase === 'exit' ? .3 : r.boosting || r.ringT || r.pu.comet ? .085 : 0, 5, dt);
    const sc = C.project(r.x, 0, 0); gl.post.ctr = [G.clamp(.5 + (sc.x / innerWidth - .5) * .4), .58];
    gl.env.scroll = r.z; gl.env.shipX = r.x; fx.oz = r.z; fx.cv = r.speed;
    gl.post.sat = G.damp(gl.post.sat, r.phase === 'fail' || r.phase === 'down' || r.phase === 'drift' ? .35 : r.pu.chrono ? .7 : 1.14, 4, dt);
    if (r.phase === 'warp') gl.env.floorI = G.damp(gl.env.floorI, 0, 2, dt);
    trail(dt);
  }
  function trail(dt) {
    if (/^(dead|fail|down|drift)$/.test(r.phase)) return;
    const c = r.pu.comet ? G.POWER.comet.col : livery().glow, hot = r.boosting || r.pu.comet || r.ringT > 0, q = G.qEuler(-r.vx * .011, -.03, r.roll), tp = G.SHIPS[G.shipId()].tip;
    G.hull.engines(q, 1, (x, y, z, R) => { if (rnd() < dt * 60) fx.p(0, r.x + x, y, r.z - z - .1, G.rand(-.6, .6), G.rand(-.4, .4), r.speed * .55, .35 + rnd() * .2, (hot ? .75 : .45) * R / .25, .04, c, hot ? .9 : .6); });
    for (const s of [-1, 1]) if (abs(r.vx) > 12 && rnd() < .6) { const v = G.qRot(q, [s * tp[0], tp[1], tp[2]]); fx.p(2, r.x + v[0], v[1], r.z - v[2], 0, 0, r.speed * .4, .3, .05, .01, WHITE, .7, .02); }
    if (hot) for (let i = 0; i < 2; i++) { const a = rnd() * TAU, q = 7 + rnd() * 16; fx.p(2, r.x + cos(a) * q, 2 + sin(a) * q * .7, r.z + 50 + rnd() * 50, 0, 0, -60, .7, .06, .06, c, .8, .05); }
    if (r.phase === 'warp' || r.phase === 'exit') for (let i = 0; i < 7; i++) { const a = rnd() * TAU, q = 5 + rnd() * 26; fx.p(2, cos(a) * q, sin(a) * q * .8 + 3, r.z + 160, 0, 0, -50, 1.1, .12, .12, rnd() < .5 ? r.b.cAcc : rnd() < .5 ? WHITE : r.b.cRim, 1.1, .09); }
    if (r.pu.comet) fx.p(0, r.x + G.rand(-1, 1), G.rand(-.5, .5), r.z + 1, G.rand(-8, 8), G.rand(0, 5), r.speed * .4, .5, 1.6, .2, c, .8);
  }

  // ---- draw ----
  function draw(t) {
    if (!r) return; const b = r.b, ac = b.cAcc, spd = r.speed;
    for (const d of dust) { d.z -= r.adv; if (d.z < -16) { d.z += 225; d.x = r.camX + G.rand(-46, 46); } gl.spr(2, d.x, d.y, -d.z, .05, WHITE, .5 * G.clamp(d.z / 20 + .8), 0, 0, 0, 0, 0, 1, .12 + spd * .016); }
    for (const s of scen) { let z = ((s.z - r.z * .8) % 260 + 260) % 260 - 24; const f = G.smooth(236, 190, z); s.q && gl.mesh('rock' + s.v, s.x, s.y, -z, G.qAxis(...s.q, t * s.w + s.s), s.s * f, s.s * f, s.s * f, b.cRock, ac, s.em); }
    if (r.phase !== 'warp') { const st = 20, z0 = Math.floor(r.z / st) * st; for (let i = -1; i < 9; i++) { const z = z0 + i * st, f = G.clamp(1.2 - i / 9); for (const sd of [-1, 1]) { gl.spr(0, sd * (W + .5), -2, rz(z), 1.5, ac, .8 * f); gl.spr(2, sd * (W + .5), -.6, rz(z), .22, ac, .9 * f, 0, 0, 0, 0, 1, 0, 2.1); } } }
    gl.post.lens = [];
    for (const o of r.objs) {
      const z = rz(o.z), g = G.ease.out(G.clamp((r.T - o.born) * 2.2)), R = (o.r || 1) * g;
      if (z < -215) continue;
      if (o.k === 'rock') { const c = o.rich ? G.GEMS[o.t].col : o.iron ? IRONC : o.sweep ? HOTC : ac; gl.mesh('rock' + o.v, o.x, 0, z, G.qAxis(...o.ax, o.an), R, R, R, o.iron ? IRON : b.cRock, c, (o.rich ? 1.35 : o.iron ? 1.15 : o.sweep ? .6 : .1) + o.fl * .5, o.fl * .22); if (o.iron) { gl.spr(0, o.x, 0, z, R * 2, IRONC, .2); gl.spr(4, o.x, 0, z, R * 1.42, IRONC, .5 + .2 * sin(t * 4 + o.an * 3), PI / 6, .1); } if (o.sweep) gl.spr(0, o.x, 0, z, R * 2.6, c, .34); if (o.rich) gl.spr(0, o.x, 0, z, R * 2.3, c, .22 + .08 * sin(t * 4 + o.an)); } else if (o.k === 'spire') { const c = G.GEMS[o.t].col; gl.mesh('spire', o.x, -.4, z, G.qAxis(0, 1, 0, o.an), R * 1.15, R * 1.5, R * 1.15, c.map(v => v * .4 + .05), c, .75 + .2 * sin(t * 3 + o.an), o.fl * .7); gl.spr(0, o.x, .2, z, R * 2.4, c, .25); } else if (o.k === 'mine') { const bl = .5 + .5 * sin(t * 9 + o.an), s = g * 1.15; gl.mesh('mine', o.x, 0, z, G.qEuler(t + o.an, t * .7, 0), s, s, s, DARK, RED, .4 + bl * 1.6, o.fl * .7); gl.spr(0, o.x, 0, z, 1.6 + bl, RED, .3 + bl * .4); gl.spr(1, o.x, -2.2, z, 2.6, RED, .35, 0, .05, 1); } else if (o.k === 'ring') { const s = 2.7 * g * (o.got ? 1.3 : 1 + .05 * sin(t * 6)); gl.mesh('ring', o.x, 0, z, G.qAxis(0, 0, 1, t * 1.4), s, s, s, ac, o.got ? WHITE : ac, 1.4); gl.spr(4, o.x, 0, z, s * 1.05, ac, .4, t * 1.4, .25, 2); for (let i = 1; i < 4; i++) gl.spr(4, o.x, 0, z - ((t * 9 + i * 3) % 9) + 1, s * .8, ac, .16, t, 0, 2); } else if (o.k === 'pod') { const c = G.POWER[o.p].col, y = .3 + .25 * sin(t * 3 + o.an); gl.mesh('pod', o.x, y, z, G.qEuler(t * 2, .3, 0), g, g, g, DARK, c, 1.2); gl.spr(0, o.x, y, z, 3, c, .5); gl.spr(1, o.x, y, z, 1.8 + .3 * sin(t * 5), c, .7, 0, .08); gl.line(o.x, -2.4, z, o.x, 7, z, .5, c, .3, 0); gl.spr(1, o.x, -2.3, z, 2.2, c, .6, 0, .08, 1); } else if (o.k === 'cache') { gl.mesh('cache', o.x, .2, z, G.qEuler(t * .8, .2, .1), g * 1.2, g * 1.2, g * 1.2, G.col('#8f8fa8'), CORE, 1.3, o.fl * .7); gl.spr(0, o.x, .2, z, 3.2, CORE, .45 + .15 * sin(t * 4)); gl.line(o.x, -2.4, z, o.x, 14, z, .6, CORE, .4, 0); } else if (o.k === 'hulk') { gl.mesh('hulk', o.x, -.4, z, G.Q0, o.w * g, 1.5, o.d, G.col('#7d8472'), RED, .7 + .5 * sin(t * 4 + o.an)); gl.spr(0, o.x - o.w, .6, z + o.d, 1, RED, .6); gl.spr(0, o.x + o.w, .6, z + o.d, 1, RED, .6); } else if (o.k === 'orb') { gl.mesh('orb', o.x, 0, z, G.qAxis(0, 1, 0, t), R * .8, R * .8, R * .8, WHITE, ac, 2.2); gl.spr(0, o.x, 0, z, R * 3.4, ac, .9); gl.spr(5, o.x, 0, z, R * 2, ac, .9, t * 2 + o.an, o.an); gl.spr(1, o.x, -2.3, z, 2.4, ac, .5, 0, .06, 1); gl.line(o.x0 - o.amp, -2.4, z, o.x0 + o.amp, -2.4, z, .25, ac, .3); } else if (o.k === 'arc') { for (const px of [o.x, o.x2]) if (!(o.off && px === o.hitX)) { gl.mesh('pylon', px, 0, z, G.Q0, g, g, g, G.col('#5f7690'), ac, o.off ? .05 : 1.4, o.fl * .6); gl.spr(0, px, 1.8, z, 1.8, ac, o.off ? .05 : .8); } if (!o.off) for (let k = 0; k < 2; k++) { let px = o.x, py = 1.2, pz = z; const n = max(4, abs(o.x2 - o.x) / 1.3 | 0); for (let i = 1; i <= n; i++) { const tt = i / n, j = i < n ? .55 : 0, x = G.lerp(o.x, o.x2, tt), y = (k ? .2 : 1.2) + G.rand(-j, j), zz = z + G.rand(-j, j) * .6; gl.line(px, py, pz, x, y, zz, k ? .16 : .26, k ? ac : WHITE, 1.3); px = x; py = y; pz = zz; } gl.line(o.x, .6, z, o.x2, .6, z, 1.5, ac, .22); } } else if (o.k === 'well') {
        gl.mesh('orb', o.x, 0, z, G.Q0, R, R, R, G.col('#000000'), WHITE, 0); for (let i = 0; i < 4; i++) gl.spr(1, o.x, .1 * i, z, R * (1.5 + i * .7) + .15 * sin(t * 3 + i), i % 2 ? ac : b.cRim, .9 - i * .17, t * (2 - i * .3), .1, 1); gl.spr(7, o.x, -.1, z, R * 5, ac, .35, -t * 2, 0, 1);
        const p = G.cam.project(o.x, 0, z), q = G.cam.project(o.x + R, 0, z); if (p.w > 3) gl.post.lens.push([p.x / innerWidth, 1 - p.y / innerHeight, min(.2, abs(q.x - p.x) / innerHeight), G.clamp((170 - p.w) / 40)]);
      }
    }
    for (const o of r.loot) {
      const z = rz(o.z); if (z < -190) continue; const y = (o.y || 0) + .15 * sin(t * 3 + o.z);
      if (o.k === 'gem') { const g = G.GEMS[o.t], s = .62 + o.t * .12; gl.mesh('gem', o.x, y, z, G.qEuler(t * 2.2 + o.z, 0, .25), s, s, s, g.col, g.col, 1.15); gl.spr(0, o.x, y, z, s * 2.1, g.col, .3); if (r.gm > 1) gl.spr(3, o.x, y, z, s * 2.6, WHITE, .3 + .25 * sin(t * 7 + o.z * 2), t * .9 + o.z); if (o.t > 1) gl.spr(3, o.x, y, z, s * 3.4, g.col, .55 + .35 * sin(t * 6 + o.z), t * .6); } else if (o.k === 'ore') { gl.mesh('chip', o.x, y, z, G.qEuler(o.an, o.an * .7, 0), .42, .42, .42, ORE, GOLD, .5); gl.spr(0, o.x, y, z, .8, ORE, .25); } else { gl.mesh('pod', o.x, y, z, G.qEuler(o.an, .5, 0), .7, .7, .7, CORE, CORE, 1.6); gl.spr(3, o.x, y, z, 4, CORE, .9, t); }
    }
    for (const q of r.bul) { const l = q.big ? 5 : q.w === 'seeker' ? 1 : 1.5, v = hypot(q.vx, q.vz); gl.spr(2, q.x, .05, rz(q.z), q.big ? .5 : .24, q.c, 2, 0, 0, 0, q.vx / v, 0, -q.vz / v, l); gl.spr(2, q.x, .05, rz(q.z), q.big ? .2 : .1, WHITE, 1.6, 0, 0, 0, q.vx / v, 0, -q.vz / v, l * .8); gl.spr(0, q.x, .05, rz(q.z), q.big ? 1.8 : .8, q.c, .5); }
    for (const h of r.hist) gl.line(h[0], h[1], rz(h[2]), h[3], h[4], rz(h[5]), .2, h[6], h[7] * h[8] * 16);
    if (r.raid) G.foes.draw(t);
    { const z = rz(r.lvl.L); if (z > -260 && z < 30 && r.phase !== 'warp') { const pu = 1 + .03 * sin(t * 5); for (const [s, w, dz] of [[14, .25, 0], [12.4, -.4, -1.5], [15.8, -.15, 1.2]]) gl.mesh('gate', 0, 1.5, z + dz, G.qAxis(0, 0, 1, t * w), s, s, s * .5, G.col('#b9c4dd'), ac, 1.5); gl.spr(7, 0, 1.5, z, 14.5 * pu, ac, .75, 0, 0, 2); gl.spr(7, 0, 1.5, z - .5, 9 * pu, b.cRim, .6, 1, 0, 2); gl.spr(0, 0, 1.5, z, 24, ac, .3); gl.line(0, 1, z, 0, 90, z, 2.2, ac, .5); } }
    G.ghost.draw(r, t);
    // ship
    if (!/^(dead|fail|down|drift)$/.test(r.phase)) {
      const L = livery(), y = .12 * sin(t * 2.4), q = G.qEuler(-r.vx * .011, -.03, r.roll), bl = r.inv > 0 && sin(t * 34) > .2, hot = r.boosting || r.ringT > 0 || r.pu.comet, gc = r.pu.comet ? G.POWER.comet.col : L.glow;
      if (!bl) G.hull.ship(r.x, y, 0, q, 1, { glow: gc, heat: hot ? 1 : 0, weapon: r.demo ? null : G.weapon(), flame: (hot ? 3.4 : 1.5) * G.clamp(spd / 30, .4, 1.2) });
      gl.spr(0, r.x, -2.4, 0, 3, gc, .16, 0, 0, 1);
      if (r.shield > 0) for (let i = 0; i < r.shield; i++) gl.spr(4, r.x, y, 0, 2.5 + i * .34, SHLD, .16 + .05 * sin(t * 3 + i), PI / 6 + t * (.3 + i * .2), .12);
      if (r.pu.comet) { gl.spr(0, r.x, y, -.8, 5, gc, 1); gl.spr(5, r.x, y, -.6, 3.4, gc, 1.2, t * 5, 2); } if (r.pu.magnet) for (let i = 0; i < 3; i++) gl.spr(1, r.x, -.6, 0, (1 - (t * 1.4 + i / 3) % 1) * 15, GOLD, .16, 0, .03, 1); if (r.pu.prism) gl.spr(3, r.x, y, 0, 4.4, G.POWER.prism.col, .35, t * 2);
    }
    fx.draw();
  }
  function overlay() { if (!r || r.demo) return; for (const o of r.objs) if (o.k === 'pod') { const z = rz(o.z); if (z > -150 && z < 4) { const p = G.cam.project(o.x, .4, z), s = G.clamp(620 / p.w, 12, 40); fx.icon(G.POWER[o.p].ico, p.x, p.y, s, '#fff', G.clamp(1.4 - p.w / 130)); } } }
  return { start, update, draw, overlay, get s() { return r; }, get grip() { return GRIP / (1 - (r && r.fol || .5)); }, TMUL, TIERS, abort() { if (r && !r.demo && /^(intro|fly|dead|fail|down)$/.test(r.phase)) { const f = r.phase === 'fail' || r.phase === 'down'; r.phase = 'drift'; end(false, f); } }, fallen: () => sum(false, 0, true), revive() { if (r && r.phase === 'down') { r.phase = 'dead'; r.pt = .5; } }, gift(n) { if (r && !r.demo && /^(intro|fly|dead)$/.test(r.phase)) { fx.text(`+${n} LIVES FROM A FRIEND`, r.x, 6, r.z + 6, '#ff9fb0', 30, 2.2); snd('jackpot', 2); } }, leave() { if (r) r.phase = 'drift'; }, stop() { r = kit = null; }, get kit() { return kit; } };
})();
