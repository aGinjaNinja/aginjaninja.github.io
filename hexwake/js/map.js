'use strict';
// The Star Chart: a living map of space under a hex grid. Glide freely through charted hexes; an uncharted side costs an expedition.
G.map = (() => {
  const gl = G.gl, fx = G.fx, S = 2, { sin, cos, PI, hypot, abs, max, min, sign } = Math, WHITE = G.col('#ffffff'), GOLD = G.col('#ffd166'), GREY = G.col('#8c93a8'), PINK = G.col('#ff6fd8'), EVC = G.col('#ffb13d'), RED = G.col('#ff3b52'), HOT = G.col('#ff8a4a'), MINT = G.col('#7dffcf');
  const X = s => s.x * S, Z = s => s.y * S, SC = G.SECT, CH = G.chart, FRONT_FOG = .5, SZ = .74;
  const tile = {}; for (const s of G.SECTORS) tile[s.key] = { known: 0, front: 0, fog: 1, pop: 0, hold: 0 };
  let sel = '0,0', at = '0,0', fxX = 0, fzZ = 0, cx = 0, cz = 0, dist = 18.5, dT = 18.5, launch = null, rev = null, slide = null, queued = null, side = -1, T = 0, al = null, auto = 0, tr = null, lowK = 0;
  const ship = { x: 0, z: 0, yaw: 0, bank: 0 };
  const near = k => SC[at].nb.includes(k), free = k => G.charted(k) && !G.held(k), open = k => !!SC[k] && !free(k) && near(k); // an uncharted side of the hex the ship is in
  const ownKnown = s => free(s.key) && !(rev && rev.key === s.key && !rev.hit), inRange = s => ((G.reachable(s.key) || G.held(s.key)) && !tile[s.key].hold) || (rev && rev.key === s.key && !rev.hit);
  const tz = k => free(k) && near(k) && !!G.daily.at(k); // a hex beside the ship with treasure waiting in it
  const target = s => ownKnown(s) ? 0 : inRange(s) ? FRONT_FOG : 1;

  function enter(key) {
    CH.warm(); gl.env.view = CH; fx.fly = false; G.cam.shift = [0, 0]; Object.assign(gl.env, { room: 0, sun: [0, .2, -1], sunC: [1, .95, 1.05], lit: [-.45, .8, .4], amb: [.4, .38, .52], rim: [.5, .45, .8], fog: [.01, .008, .03], fogD: .0012, floorI: 0, pl: [0, 0, 0, 0], ring: 0 });
    Object.assign(gl.post, { sat: 1.12, radial: 0, lens: [], ctr: [.5, .5] }); fx.clear(); fx.oz = 0; fx.cv = 0; fx.sh = [0, 0, 0];
    const V = G.save; if (!free(V.at)) V.at = (SC[V.at] && SC[V.at].nb.find(free)) || (free(V.cursor) ? V.cursor : '0,0');
    launch = slide = queued = rev = al = tr = null; auto = 0; G.ui.finding(false); if (G.daily.list().length) G.hull.prep({ pat: 'galaxy' }); shipAt(V.at); sel = key && (open(key) || key === at || tz(key)) ? key : SC[at].nb.find(tz) || (open(V.cursor) ? V.cursor : at);
    for (const s of G.SECTORS) Object.assign(tile[s.key], { known: ownKnown(s) ? 1 : 0, front: inRange(s) ? 1 : 0, fog: target(s), pop: 0, hold: 0 });
    focus(true); G.audio.music(1, SC[sel].home ? G.BIOMES[0] : SC[sel].biome); G.ui.sector(SC[sel]);
  }
  const leave = () => { gl.env.lit = [-.53, .68, .5]; gl.env.view = null; };
  function focus(snap) { const a = SC[at], s = SC[sel], k = open(sel) || tz(sel) ? .55 : near(sel) || sel === at ? 0 : 1; fxX = G.lerp(X(a), X(s), k); fzZ = G.lerp(Z(a), Z(s), k); if (snap) { cx = fxX; cz = fzZ; dist = dT + 9; } }
  const shipAt = k => { at = k; ship.x = X(SC[k]); ship.z = Z(SC[k]); };

  // ---- Choosing a direction ----
  function aim(k, quiet) { if (k === sel) return; if (!quiet) G.S.move(); sel = k; G.save.cursor = k; focus(); if (k !== at) fx.p(4, X(SC[k]), .1, -Z(SC[k]), 0, 0, 0, .4, S * .8, S * 1.25, SC[k].biome.cAcc, 1, 0, 0, 1, 0, PI / 6); G.ui.sector(SC[k]); }
  function path(to) { const from = { [at]: null }, q = [at]; while (q.length) { const k = q.shift(); if (k === to) break; for (const n of SC[k].nb) if (free(n) && from[n] === undefined) { from[n] = k; q.push(n); } } if (from[to] === undefined) return null; const p = []; for (let k = to; k !== at; k = from[k]) p.unshift(k); return p; }
  function glide(p, then) { const i = p.findIndex(k => G.daily.at(k)); if (i >= 0) { p = p.slice(0, i + 1); then = null; } slide = { pts: [{ x: ship.x, z: ship.z }, ...p.map(k => ({ x: X(SC[k]), z: Z(SC[k]), k }))], t: 0, T: .42 * p.length ** .78, i: 0, then }; at = p[p.length - 1]; sel = at; G.save.at = at; G.save.cursor = at; G.S.near(); focus(); }
  function step(k) { if (free(k)) glide([k]); else aim(k); }
  const N = (q, r) => { const k = (SC[at].q + q) + ',' + (SC[at].r + r); return SC[k] ? k : null; };
  // Left and right are single hex sides. Up and down each have two: uncharted sides come first, press again for the other.
  function move(dx, dy, rep) {
    if (launch || rev || al || tr) return; if (slide) { queued = [dx, dy, rep]; return; } if (rep && sel !== at) return; // a held key glides on, but never flips between targets
    const no = () => { if (!rep) G.S.deny(); };
    if (dx) { const k = N(dx, 0); return k ? step(k) : no(); }
    const c = dy < 0 ? [N(1, -1), N(0, -1)] : [N(0, 1), N(-1, 1)], have = c.filter(Boolean); if (!have.length) return no();
    let k = have.find(tz); if (k) { /* treasure first */ } else if (have.includes(sel) && have.length > 1) k = have.find(h => h !== sel); else { const un = have.filter(h => !free(h)), ls = un.length ? un : have, lean = sign(SC[sel].x - SC[at].x) || -side; k = ls.length < 2 ? ls[0] : lean > 0 ? c[0] : c[1]; }
    if (free(k)) side = k === c[0] ? 1 : -1; step(k);
  }
  // Click or tap: charted hexes are a free glide from anywhere, uncharted ones on the border are approached and targeted.
  function tap(k) {
    if (!SC[k] || launch || rev || al || tr) return; if (slide) { queued = k; return; } if (k === at || open(k)) return aim(k); if (free(k)) { const p = path(k); return p ? glide(p) : G.S.deny(); }
    if (G.reachable(k) || G.held(k)) { const p = SC[k].nb.filter(free).map(path).filter(Boolean).sort((a, b) => a.length - b.length)[0]; return p ? glide(p, k) : G.S.deny(); }
    sel = k; fx.p(4, X(SC[k]), .1, -Z(SC[k]), 0, 0, 0, .4, S * .8, S * 1.1, GREY, .7, 0, 0, 1, 0, PI / 6); G.S.deny(); G.ui.sector(SC[k]);
  }
  const select = k => { if (open(k) || k === at) aim(k, true); };
  const next = () => SC[at].nb.find(open) || at; // an uncharted side to point at
  function pick(px, py) { const d = G.cam.ray(px, py), e = G.cam.eye; if (d[1] >= 0) return null; const k = -e[1] / d[1], [q, r] = CH.hexAt((e[0] + d[0] * k) / S, (e[2] + d[2] * k) / S), key = q + ',' + r; return SC[key] ? key : null; }
  // Dragging and pinching keep the spot under the fingers under them. The view is taken over where it is, mid-glide or not.
  const ground = (px, py) => { const d = G.cam.ray(px, py), e = G.cam.eye; if (d[1] >= 0) return null; const k = -e[1] / d[1]; return [e[0] + d[0] * k, e[2] + d[2] * k]; };
  function lens() { const C = G.cam, por = innerWidth < innerHeight, d = dist * (por ? 1.25 : 1), sh = fx.sh, ox = por ? 0 : d * G.lerp(.17, .07, lowK), oz = por ? d * G.lerp(.16, .04, lowK) : 0; C.tgt = [cx + ox + sh[0], 0, cz + oz]; C.eye = [cx + ox + sh[0] + sin(T * .2) * .15, d * .86 + sh[1], cz + oz + d * .6]; C.asp = innerWidth / innerHeight; C.update(); }
  function hold(px, py, a) { const b = ground(px, py); if (a && b) { cx = G.clamp(cx + a[0] - b[0], -15, 15); cz = G.clamp(cz + a[1] - b[1], -13, 13); } fxX = cx; fzZ = cz; lens(); }
  function pan(dx, dy, x, y) {
    if (x === undefined || launch || rev || tr) { const k = dist / innerHeight * .95; fxX = G.clamp(fxX - dx * k, -15, 15); fzZ = G.clamp(fzZ - dy * k * 1.2, -13, 13); cx = fxX; cz = fzZ; return; }
    lens(); hold(x, y, ground(x - dx, y - dy));
  }
  // Two fingers: r, how much further apart they are than a moment ago; x, y, their midpoint, moved by dx, dy.
  function pinch(x, y, dx, dy, r) {
    if (launch || rev || tr || al) { if (r !== 1) zoom(1 / r - 1); return; }
    lens(); const a = ground(x - dx, y - dy); dist = dT = G.clamp(dist / r, 11, 42); lens(); hold(x, y, a);
  }
  const overview = () => { fxX = fzZ = 0; dT = innerWidth < innerHeight ? 40 : 34; };
  const zoom = d => { dT = G.clamp(dT * (1 + d), 11, 42); };
  function go(ev) { const s = SC[sel]; if (tz(sel) && !launch && !rev && !slide && !al && !tr) { tap(sel); return true; } if (launch || rev || slide || al || tr || (sel === at ? s.home : !open(sel))) { G.S.deny(); return false; } launch = { t: 0, x: ship.x, z: ship.z, ev: !!ev }; G.S.launch(); G.ui.launching(true); return true; }
  // A raid: sirens, the camera swings to the hex, raiders jump in round it.
  let away = 0; // how far out the view was before it swung to a raid
  function alarm(k, then) { away = dT; al = { t: 0, k, then, n: 0 }; fxX = X(SC[k]); fzZ = Z(SC[k]); dT = min(dT, 17); G.S.alarm(); fx.flash(RED, .22); }
  // The raid is left for later: back to the ship, as it was seen before.
  function home() { if (launch || rev || slide || al || tr) return; if (away) dT = away; away = 0; focus(); if (sel !== at && !near(sel)) { fxX = X(SC[at]); fzZ = Z(SC[at]); } G.S.move(); }
  // Go to the hex under attack; now = launch as soon as the ship gets there.
  function defend(now) { const m = G.raid.get(); if (!m || launch || rev || slide || al || tr) return; const k = m.key; if (k === at || open(k)) { const was = sel === k; aim(k); if (now || was) go(); } else { tap(k); auto = now && slide ? 1 : 0; } }
  // Today's signal: the camera swings over to it and back.
  function ping(k, then) { al = { t: 0, k, then, n: 0, ping: 1 }; fxX = X(SC[k]); fzZ = Z(SC[k]); dT = min(dT, 19); }
  const seek = k => { if (launch || rev || slide || al || tr || !G.daily.at(k)) return; if (k === at) find(); else tap(k); };
  // Treasure just uncovered makes itself known.
  function glint(k) {
    const g = G.daily.fresh(k); if (!g) return; const x = X(SC[k]), z = Z(SC[k]), css = G.daily.col(g), c = G.col(css); tile[k].pop = 1; G.hull.prep({ pat: 'galaxy' }); G.S.jackpot(g.tier + 1); fx.flash(c, .1 + g.tier * .06); fx.shake(.3); for (let i = 0; i < 2 + g.tier; i++) fx.p(1, x, .2, -z, 0, 0, 0, .6 + i * .2, .6, 5 + i * 4, i % 2 ? WHITE : c, 1.4, 0, 0, 1, .06);
    for (let i = 0; i < 26 + g.tier * 12; i++) fx.p(2, x + G.rand(-.6, .6), .1, -z + G.rand(-.6, .6), 0, G.rand(4, 16), 0, 1.1, .1, .02, i % 3 ? c : WHITE, 1.4, .08); fx.text(G.daily.name(g).toUpperCase(), x, 1.7, -z, css, 28 + g.tier * 5, 2, { vy: .7 });
  }
  const glints = () => { const L = G.daily.list(); L.forEach(glint); };
  // The ship has moved into a hex with treasure: it is paid at once, then the crate rises and bursts.
  function find() { const g = G.daily.claim(at); if (!g) return false; queued = null; auto = 0; sel = at; focus(); tr = { t: 0, k: at, g, c: G.col(G.daily.col(g)), n: 0, hit: 0, open: 0, gems: [] }; G.ui.finding(true); G.S.ping(); return true; }
  function found() { for (const g of tr.gems) fx.burst(g.x, g.y, -g.z, g.c, 2, 3, .22, .4); tr = null; focus(); G.ui.finding(false); G.ui.sector(SC[sel]); setTimeout(G.main.arrive, 900); }
  // A newly charted sector: the fog burns off, the ship glides in from where it launched, and fresh borders light up.
  function reveal(key, fresh, done, from, stay) { // stay: where the ship waits when the hex holds treasure to be found
    at = stay || key; sel = key; focus(); if (stay) { fxX = X(SC[key]); fzZ = Z(SC[key]); } for (const k of fresh) Object.assign(tile[k], { hold: 1, front: 0, fog: 1 });
    rev = { t: 0, key, stay, from: !stay && from && from !== key && SC[key].nb.includes(from) ? from : null, fresh: [...fresh], done, hit: false, i: 0 }; Object.assign(tile[key], { known: 0, front: 1, fog: FRONT_FOG }); if (rev.from) { ship.x = X(SC[rev.from]); ship.z = Z(SC[rev.from]); }
  }

  function update(dt) {
    T += dt; let vx = 0, vz = 0;
    if (slide) {
      const sl = slide, n = sl.pts.length - 1; sl.t += dt / sl.T; const u = G.ease.inOut(G.clamp(sl.t)) * n, i = min(n - 1, Math.floor(u)), f = u - i, a = sl.pts[i], b = sl.pts[i + 1]; vx = b.x - a.x; vz = b.z - a.z; ship.x = G.lerp(a.x, b.x, f); ship.z = G.lerp(a.z, b.z, f);
      while (sl.i < i + (f > .5 ? 1 : 0)) { sl.i++; const p = sl.pts[sl.i]; if (p.k) { tile[p.k].pop = max(tile[p.k].pop, .32); if (sl.i < n) G.S.near(); } }
      if (n > 1) { fxX = ship.x; fzZ = ship.z; } const g = G.camo().glow; if (sl.t > 0) for (let q = 0; q < 2; q++) fx.p(0, ship.x + G.rand(-.1, .1), .5, -ship.z - SZ + G.rand(-.1, .1), -vx * .4, 0, vz * .4, .45, .34, .04, g, .7);
      if (sl.t >= 1) { const th = sl.then; slide = null; if (!rev) { G.store(); fx.p(1, ship.x, .1, -ship.z - SZ, 0, 0, 0, .5, .5, 2.4, SC[at].biome.cAcc, 1, 0, 0, 1, .1); focus(); if (th) aim(th, true); else G.ui.sector(SC[sel]); if (auto) { auto = 0; const m = G.raid.get(); if (m && sel === m.key) { queued = null; go(); } } if (!launch && G.daily.at(at)) find(); const q = queued; queued = null; if (q) typeof q === 'string' ? tap(q) : move(...q); } }
    }
    if (al) {
      const s = SC[al.k], t = (al.t += dt); if (al.ping) { if (al.n < 2 && t > .45 + al.n * .6) { al.n++; G.S.ping(); fx.p(1, X(s), .2, -Z(s), 0, 0, 0, 1.1, .4, 6.5, MINT, 1.4, 0, 0, 1, .05); fx.p(4, X(s), .12, -Z(s), 0, 0, 0, .8, S * .4, S * 1.3, MINT, 1.3, 0, 0, 1, .05, PI / 6); tile[al.k].pop = .6; if (al.n === 1) fx.text('DAILY BONUS', X(s), 1.8, -Z(s), '#7dffcf', 30, 1.4, { vy: .6 }); } } else if (al.n < 3 && t > .55 + al.n * .42) { const a = al.n * 2.1 + .6, x = X(s) + cos(a) * 1.3, z = Z(s) + sin(a) * 1.3; al.n++; G.S.warn(); G.S.boom(.4); fx.p(3, x, .6, -z, 0, 0, 0, .3, 3, .3, WHITE, 1); fx.p(1, x, .5, -z, 0, 0, 0, .5, .3, 3, RED, 1.2, 0, 0, 0, .1); fx.burst(x, .5, -z, RED, 12, 5, .3, .6); fx.p(4, X(s), .1, -Z(s), 0, 0, 0, .7, S * .5, S * 1.6, RED, 1.3, 0, 0, 1, .05, PI / 6); fx.quake(.3); if (al.n === 1) fx.text(G.held(al.k) ? 'HEX LOST' : 'UNDER ATTACK', X(s), 1.6, -Z(s), '#ff5d73', 30, 2, { vy: .6 }); }
      if (t > (al.ping ? 1.9 : 2.3)) { const f = al.then, p = al.ping; al = null; if (p) { dT = max(dT, 18.5); focus(); } f(); }
    }
    if (tr) {
      const s = SC[tr.k], x = X(s), z = Z(s), c = tr.c, big = tr.g.tier, t = (tr.t += dt);
      if (!tr.hit) {
        if (Math.random() < .9) { const a = Math.random() * 6.283; fx.p(2, x + cos(a) * 3.2, .3 + Math.random() * 1.6, -(z + sin(a) * 3.2), -cos(a) * 8, 0, sin(a) * 8, .38, .07, .02, c, 1.4, .06); }
        while (tr.n < 3 && t > .35 + tr.n * .36) { tr.n++; G.S.crack(tr.n); fx.shake(.14 + tr.n * .08); fx.ca(.2 + tr.n * .15); fx.p(4, x, .12, -z, 0, 0, 0, .45, S * 1.15, S * .3, c, 1.1, 0, 0, 1, .06, PI / 6); fx.spark(x, .8, -z, c, 12 + tr.n * 8, 4 + tr.n * 1.5, .5); tile[tr.k].pop = .2 + tr.n * .2; }
        if (t > 1.45) {
          tr.hit = t; tile[tr.k].pop = 1; G.S.nova(); G.S.jackpot(1 + big * 2); fx.boom(x, .7, -z, .8 + big * .25, c); fx.flash(c, .3 + big * .12); fx.shake(.55 + big * .2); fx.ca(1); fx.shock(x, .5, -z, 1 + big * .4); if (big > 1) G.cg.celebrate();
          for (let i = 0; i < 3 + big; i++) fx.p(1, x, .2, -z, 0, 0, 0, .7 + i * .2, 1, 6 + i * 5, i % 2 ? WHITE : c, 1.3, 0, 0, 1, .05); for (let i = 0; i < 34; i++) fx.p(2, x + G.rand(-.5, .5), .2, -z + G.rand(-.5, .5), 0, G.rand(6, 22), 0, 1.2, .1, .02, i % 3 ? c : WHITE, 1.4, .08);
          for (let i = 0; i < 26 + big * 16; i++) { const a = Math.random() * 6.283, v = .4 + Math.random() * 1.5, g = G.GEMS[Math.random() < .1 + big * .12 ? 3 : Math.random() < .3 ? 2 : Math.random() < .5 ? 1 : 0]; tr.gems.push({ x, y: .9, z: z - .1, vx: cos(a) * v, vy: 3 + Math.random() * 3.4, vz: sin(a) * v, s: .09 + Math.random() * .08, c: g.col, an: Math.random() * 6, w: G.rand(-7, 7) }); }
        }
      }
      for (const g of tr.gems) { g.vy -= 8 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.an += g.w * dt; if (g.y < .12) { g.y = .12; if (g.vy < -1.2 && Math.random() < .1) G.S.gem(Math.floor(Math.random() * 9), 0); g.vy = abs(g.vy) * .42; g.vx *= .7; g.vz *= .7; g.w *= .6; } }
      if (t > 2.2 && !tr.open) { tr.open = 1; G.ui.found(tr.g, found); }
    }
    if (launch) {
      launch.t += dt; const s = SC[sel], k = G.ease.inOut(min(1, launch.t / .75)); vx = X(s) - launch.x; vz = Z(s) - launch.z; ship.x = G.lerp(launch.x, X(s), k); ship.z = G.lerp(launch.z, Z(s), k);
      fx.p(0, ship.x, 1, -ship.z, G.rand(-1, 1), G.rand(-1, 1), G.rand(-1, 1), .5, .5, .05, G.camo().glow, .8); tile[sel].fog = G.damp(tile[sel].fog, 0, 5, dt);
      const d = max(0, launch.t - .55); dist = G.damp(dist, 2.4, d * 9, dt); cx = G.damp(cx, X(s), d * 9, dt); cz = G.damp(cz, Z(s), d * 9, dt); gl.post.radial = min(.32, d * .5); if (launch.t > .6 && Math.random() < .6) fx.p(1, X(s), .2, -Z(s), 0, 0, 0, .4, .3, 4, s.biome.cAcc, 1, 0, 0, 1, .1);
      if (launch.t > 1.1 && !launch.done) { launch.done = true; G.main.launch(G.raid.mission(s.key) || (launch.ev && G.event.mission(s.key)) || s); }
    } else if (rev) {
      const s = SC[rev.key], t = (rev.t += dt), tl = tile[rev.key]; dist = G.damp(dist, 13.5, 2.5, dt);
      if (!rev.hit) {
        tl.pop = G.ease.out(min(1, t)) * .75; if (Math.random() < .85) { const a = Math.random() * 6.283, R = 4; fx.p(2, X(s) + cos(a) * R, .4 + Math.random() * 2.4, -(Z(s) + sin(a) * R), -cos(a) * 9, 0, sin(a) * 9, .42, .07, .02, s.biome.cAcc, 1.4, .06); }
        if (t > .95) {
          rev.hit = true; tl.pop = 1; G.S.chart(); fx.boom(X(s), .4, -Z(s), .62, s.biome.cAcc); fx.shake(.5); fx.ca(.8); fx.flash(s.biome.cAcc, .16); for (let i = 0; i < 3; i++) fx.p(1, X(s), .2, -Z(s), 0, 0, 0, .7 + i * .25, 1, 8 + i * 7, i ? s.biome.cAcc : WHITE, 1.4, 0, 0, 1, .05);
          for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, v = G.rand(2, 5); fx.p(5, X(s) + cos(a) * 1.1, .2, -(Z(s) + sin(a) * 1.1), cos(a) * v, G.rand(.5, 2), -sin(a) * v, G.rand(.7, 1.3), .9, 2, GREY, .22, 0, 1.6, 0, Math.random() * 20, Math.random() * 6); }
          for (const k of s.nb) if (G.charted(k)) tile[k].pop = .5; if (s.beacon) for (let i = 0; i < 40; i++) fx.p(2, X(s) + G.rand(-.4, .4), 0, -Z(s) + G.rand(-.4, .4), 0, G.rand(10, 34), 0, 1.4, .12, .02, GOLD, 1.5, .1);
          fx.text('CHARTED', X(s), 1.4, -Z(s), '#ffffff', 28, 1.6, { vy: .9 }); if (rev.from) slide = { pts: [{ x: ship.x, z: ship.z }, { x: X(s), z: Z(s), k: rev.key }], t: -.25, T: .7, i: 0 };
        }
      } else {
        const i = Math.floor((t - 1.75) / .24); while (rev.i <= i && rev.i < rev.fresh.length) { const k = rev.fresh[rev.i], n = SC[k]; tile[k].hold = 0; tile[k].pop = 1; G.S.unlock(rev.i); fx.p(1, X(n), .2, -Z(n), 0, 0, 0, .6, .5, 4.2, n.biome.cAcc, 1.5, 0, 0, 1, .08); fx.burst(X(n), .3, -Z(n), n.biome.cAcc, 14, 5, .4, .8); fx.text(n.beacon ? 'BEACON FOUND' : 'IN RANGE', X(n), 1.2, -Z(n), '#fff3c4', 15, 1.3, { vy: 1 }); rev.i++; }
        if (rev.stay && t > 1.6 && !rev.tz) { rev.tz = 1; glint(rev.key); }
        if (t > (rev.stay ? 2.7 : 2.1) + rev.fresh.length * .24) { const d = rev.done; rev = null; slide = null; shipAt(at); focus(); G.ui.sector(SC[sel]); d && d(); }
      }
    } else { dist = G.damp(dist, tr ? 11 : dT, tr ? 2.6 : 4, dt); gl.post.radial = 0; }
    if (!rev && Math.random() < dt * 14) for (const k of G.daily.list()) { const c = G.col(G.daily.col(G.daily.at(k))); fx.p(0, X(SC[k]) + G.rand(-1, 1), .1, -Z(SC[k]) + G.rand(-.8, .8), 0, G.rand(.5, 1.5), 0, 1.3, .13, .02, c, 1); }
    if (!launch) { cx = G.damp(cx, fxX, 6, dt); cz = G.damp(cz, fzZ, 6, dt); }
    // ship heading: along the glide, toward the targeted side, or idling
    const tv = vx || vz ? [vx, vz] : open(sel) || tz(sel) ? [X(SC[sel]) - ship.x, Z(SC[sel]) - ship.z] : null; if (tv) { let d = Math.atan2(-tv[0], -tv[1]) - ship.yaw; d = Math.atan2(sin(d), cos(d)); ship.yaw += d * (1 - Math.exp(-9 * dt)); ship.bank = G.damp(ship.bank, G.clamp(d, -.9, .9), 8, dt); } else ship.bank = G.damp(ship.bank, sin(T * .8) * .08, 4, dt);
    const por = innerWidth < innerHeight, d = dist * (por ? 1.25 : 1), dive = launch ? G.clamp((launch.t - .55) * 2) : 0, sh = fx.sh, ox = por ? 0 : d * G.lerp(.17, .07, lowK) * (1 - dive), oz = por ? d * G.lerp(.16, .04, lowK) * (1 - dive) : 0, C = G.cam; lowK = G.damp(lowK, G.ui.low ? 1 : 0, 7, dt);
    C.fov = 50 * PI / 180; C.roll = sh[2]; C.tgt = [cx + ox + sh[0], 0, cz + oz]; C.eye = [cx + ox + sh[0] + sin(T * .2) * .15, d * .86 + sh[1], cz + oz + d * .6];
    for (const s of G.SECTORS) { const tl = tile[s.key]; if (!(launch && s.key === sel)) tl.fog = G.damp(tl.fog, target(s), 2.4, dt); tl.known = G.damp(tl.known, ownKnown(s) ? 1 : 0, 5, dt); tl.front = G.damp(tl.front, inRange(s) ? 1 : 0, 5, dt); if (!(rev && !rev.hit && rev.key === s.key)) tl.pop = max(0, tl.pop - dt * 1.1); }
  }

  // A sealed crate in colour c; lid = [y, tumble] once it has been blown off.
  const CR = new Map(); function crate(x, y, z, q, s, c, heat, lid) { let m = CR.get(c); if (!m) CR.set(c, m = c === GOLD ? G.CAMO.gold : { pat: 'galaxy', c: [[.006, .006, .014], c.map(v => v * .55), c, c.map(v => v * .6 + .2)], glow: c, metal: .1, rough: .2, panel: 0, coat: 1, k: 1 }); const o = { x, y, z, q, s, camo: m, glow: c, heat, fl: 0 }; G.hull.put({ mesh: 'crate', ...o }); if (!lid) G.hull.put({ mesh: 'crateLid', ...o, y: y + .58 * s }); else if (lid[0] < 12 && lid[0] > -1) G.hull.put({ mesh: 'crateLid', ...o, y: lid[0], z: z - lid[1] * .1, q: G.qMul(G.qAxis(1, 0, .4, lid[1]), q) }); }
  function draw(t) {
    CH.sync(tile, SC[at], SC[sel], { aim: (open(sel) || tz(sel)) && !slide ? 1 : 0, ship: slide || launch ? 0 : 1 });
    const fogOf = (x, z) => { const [q, r] = CH.hexAt(x / S, z / S), e = tile[q + ',' + r]; return e ? e.fog : 1; }, tint = (c, f) => { const g = (c[0] + c[1] + c[2]) * .26, k = 1 - f * .45; return [G.lerp(c[0], g, f * .85) * k, G.lerp(c[1], g, f * .85) * k, G.lerp(c[2], g, f * .85) * k]; };
    for (const f of CH.fields) {
      const b = f.s.biome, k = tile[f.s.key].fog; for (const o of f.it) {
        const a = t * .06 + o.an * .02, x = f.x + o.x * cos(a) - o.z * sin(a), z = f.z + o.x * sin(a) + o.z * cos(a), q = G.qAxis(...o.ax, o.an + t * o.av);
        if (f.kind === 'rocks') gl.mesh('rock' + o.v, x, o.y, z, q, o.r, o.r, o.r, tint(b.cRock, k), b.cAcc, .12 * (1 - k)); else if (f.kind === 'spires') gl.mesh('spire', x, o.y - .1, z, G.qAxis(o.ax[0] * .7, 1, o.ax[2] * .7, o.an), o.r * .55, o.r, o.r * .55, tint(b.cRock, k), b.cAcc, .9 * (1 - k * .8)); else gl.mesh('hulk', x, o.y, z, G.qAxis(...o.ax, o.an + t * o.av * .3), o.r * o.w, o.r * .6, o.r, tint(b.cRock, k), b.cAcc, .5 * (1 - k));
      }
    }
    { const st = CH.STAR[0], b = G.BIOMES[0]; for (const o of CH.ringRocks) { const a = o.a + t * .022, x = st.x + cos(a) * o.d, z = st.z + sin(a) * o.d, k = fogOf(x, z); gl.mesh('rock' + o.v, x, o.y, z, G.qAxis(...o.ax, o.an + t * o.av), o.r, o.r, o.r, tint(b.cRock, k), b.cAcc, .1 * (1 - k)); } }
    const dares = G.share.hot(), evk = G.event.key(); for (const s of G.SECTORS) {
      const tl = tile[s.key], c = ownKnown(s), a = inRange(s), A = s.biome.cAcc, x = X(s), z = Z(s), sv = G.save.sectors[s.key];
      if (sv && c) for (let i = 0; i < 3; i++) gl.spr(6, x + (i - 1) * .5, .05, z + 1.12, i < sv.stars ? .29 : .18, i < sv.stars ? GOLD : A, i < sv.stars ? .75 : .18, PI, 0, 1);
      if (s.home) { const g = t * .35, hx = cos(g) * 1.15, hz = sin(g) * .9 - .3; gl.mesh('gate', hx, .12, hz, G.qMul(G.qAxis(1, 0, 0, 1.2), G.qAxis(0, 0, 1, t * .5)), .3, .3, .26, G.col('#cfd6ee'), GOLD, 1.2); gl.spr(0, hx, .15, hz, .5, GOLD, .3); gl.spr(3, hx, .2, hz, .6, GOLD, .25, t * .2); }
      if (dares.has(s.key)) { gl.spr(3, x, .4, z - .2, 1.2, PINK, .7 + .3 * sin(t * 5), t); gl.spr(1, x, .15, z, 1.1 + .12 * sin(t * 4), PINK, .7, 0, .07, 1); }
      if (G.raid.on(s.key) && !(al && !al.ping && al.t < .55)) {
        const pu = .5 + .5 * sin(t * 5), dn = G.held(s.key) ? .55 : 1; gl.spr(4, x, .1, z, S * 1.02, RED, (.5 + .5 * pu) * dn, PI / 6, .1 + .12 * pu, 1); gl.spr(4, x, .12, z, S * (1.02 + (t * .7 % 1) * .4), RED, (1 - t * .7 % 1) * .7, PI / 6, 0, 1); gl.line(x, 0, z, x, 5, z, .2, RED, .35 + .3 * pu, 0);
        const A = G.raid.aceOf(G.raid.on(s.key)); for (let i = 0; i < (A ? 4 : 3); i++) { const boss = A && i === 3, F = boss ? A : G.FOES[i === 1 ? 'fang' : 'dart'], a = t * (boss ? .5 : .9) + i * 2.1, q = boss ? 1.5 : 1.15 + .12 * sin(t * 2 + i), ex = x + cos(a) * q, ez = z - .3 + sin(a) * q * .8, ey = .7 + .12 * sin(t * 3 + i * 2); G.hull.put({ mesh: F.mesh, x: ex, y: ey, z: ez, q: G.qEuler(-a + PI, 0, .5), s: boss ? .24 : .15, camo: F.camo, glow: F.camo.glow, heat: .6, fl: 0, spin: t * 3 }); gl.spr(0, ex, ey, ez, boss ? .7 : .45, F.camo.glow, .35); const f = (t * 1.6 + i * .37) % 1; if (f < .3) { const u = f / .3; gl.spr(2, G.lerp(ex, x, u), G.lerp(ey, -.4, u), G.lerp(ez, z - .4, u), .06, F.camo.glow, 1.6, 0, 0, 0, (x - ex) / 1.4, -.6, (z - ez) / 1.4, .18); } else if (f < .4) gl.spr(0, x, -.2, z - .4, .6, HOT, (.4 - f) * 8); }
      }
      if (s.key === evk && !G.raid.on(s.key)) { const pu = .5 + .5 * sin(t * 2.6), f = t * .5 % 1; gl.spr(4, x, .1, z, S * 1.04, EVC, .45 + .4 * pu, PI / 6 + t * .2, .07 + .06 * pu, 1); gl.spr(4, x, .12, z, S * (1.04 + f * .5), EVC, (1 - f) * .6, PI / 6, 0, 1); gl.spr(3, x, 1.1 + .12 * sin(t * 2), z - .2, 1.5, EVC, .55 + .3 * pu, t * .7); gl.line(x, 0, z, x, 7, z, .2, EVC, .3 + .2 * pu, 0); } // the weekly event
      if (s.beacon) { const b = c ? 1 : a ? .5 : .14; gl.line(x, 0, z, x, c ? 9 : 3.5, z, c ? .22 : .14, c ? GOLD : A, b * .5, 0); gl.spr(3, x, .3, z, c ? 1.5 : 1, c ? GOLD : A, b, t * .5); }
    }
    for (const k of G.daily.list()) {
      if ((tr && tr.k === k) || (rev && rev.key === k && !rev.tz)) continue; const g = G.daily.at(k), s = SC[k], x = X(s), z = Z(s), c = G.col(G.daily.col(g)), pu = .5 + .5 * sin(t * 3.2), dn = free(k) ? 1 : .35, f = t * .6 % 1;
      gl.spr(4, x, .1, z, S * 1.01, c, (.5 + .45 * pu) * dn, PI / 6, .08 + .07 * pu, 1); gl.spr(4, x, .12, z, S * (1 - f * .75), c, f * .8 * dn, PI / 6, 0, 1); gl.line(x, 0, z - .15, x, 6 + g.tier * 2, z - .15, .16 + g.tier * .06, c, (.3 + .25 * pu) * dn, 0);
      const y = .62 + .1 * sin(t * 2 + s.q); crate(x, y, z - .15, G.qEuler(t * .9, .12, .1 * sin(t * 1.7)), .37 + g.tier * .04, c, .6 + pu * .6); gl.spr(0, x, y, z - .15, 1.4, c, .34 * dn); gl.spr(3, x, y + .2, z - .15, 1.3 + g.tier * .3, c, (.4 + .35 * pu) * dn, t * .6);
    }
    if (tr) {
      const x = X(SC[tr.k]), z = Z(SC[tr.k]) - .1, c = tr.c, k = G.ease.out(min(1, tr.t / .9)), q = tr.hit ? tr.t - tr.hit : 0, wb = tr.hit ? 0 : tr.n * .05 * sin(t * 43), y = G.lerp(.5, .8, k), sc = G.lerp(.3, .62, k), Q = G.qMul(G.qAxis(0, 0, 1, wb), G.qEuler(T * 1.1 + tr.n * .7, .12, 0)), by = y + .3, on = tr.hit ? min(1, q * 4) : tr.n * .18;
      crate(x, y, z, Q, sc, c, tr.hit ? 1.6 : .4 + tr.n * .5, tr.hit ? [y + .58 * sc + 5.4 * q, q * 6] : null); gl.spr(0, x, y, z, 1.6 + tr.n * .3, c, .25 + tr.n * .08); gl.spr(4, x, .1, z, S, c, .6, PI / 6, .12, 1);
      for (let i = 0; i < 12; i++) { const a = i / 12 * G.TAU + t * (i % 2 ? .2 : -.16), L = tr.hit ? 4.2 : 1.6; gl.line(x + cos(a) * .25, by, z + sin(a) * .25, x + cos(a) * L * .7, by + L * (.5 + .25 * sin(i * 2.3 + t)), z + sin(a) * L * .7, tr.hit ? .34 : .13, c, (tr.hit ? .16 : .3) * on, 1); } if (tr.hit) { gl.line(x, .2, z, x, 24, z, .6 + .12 * sin(t * 9), c, .5 * on, 0); gl.line(x, .2, z, x, 24, z, .2, WHITE, .5 * on, 0); gl.spr(3, x, by, z, 2.6, c, .5 * on, t * .3); gl.spr(0, x, y + .6 * sc, z, sc * 1.3, c, 1.3 * on, 0, 0, 1); gl.spr(0, x, y + .63 * sc, z, sc * .8, WHITE, on, 0, 0, 1); }
      for (const g of tr.gems) { gl.mesh('gem', g.x, g.y, g.z, G.qEuler(g.an, g.an * .7, .3), g.s, g.s, g.s, g.c, g.c, 1.1); gl.spr(0, g.x, g.y, g.z, g.s * 2.2, g.c, .3); }
    }
    // traffic drifting between charted hexes, and a passing comet
    const C0 = G.SECTORS.filter(ownKnown); for (let i = 0; i < min(10, C0.length); i++) { const v = t * .16 + i * .37, s = C0[(i * 7 + Math.floor(v)) % C0.length], n = s.nb.map(k => SC[k]).filter(ownKnown); if (!n.length) continue; const e = n[(i + s.q + 8) % n.length], f = v % 1; gl.spr(0, G.lerp(X(s), X(e), f), .12, G.lerp(Z(s), Z(e), f) + .25, .22, G.HOME.cAcc, .55 * sin(f * PI)); }
    { const f = (t * .035) % 1, i = Math.floor(t * .035) % 5, a = i * 1.3 + .4, x = (f - .5) * 60, px = x * cos(a) - (i - 2) * 4 * sin(a), pz = x * sin(a) + (i - 2) * 4 * cos(a), al = sin(f * PI); gl.line(px - cos(a) * 3.2, -2, pz - sin(a) * 3.2, px, -2, pz, .14, G.col('#bff4ff'), .55 * al, 1); gl.spr(0, px, -2, pz, .5, WHITE, .7 * al); }
    // ship and the lane to the chosen side
    const L = G.camo(), y = .5 + .07 * sin(t * 2);
    if ((open(sel) || tz(sel)) && !slide && !launch && !rev && !tr) { const s = SC[sel], dx = X(s) - ship.x, dz = Z(s) - ship.z; for (let i = 0; i < 9; i++) { const f = (i / 9 + t * .45) % 1; gl.spr(0, ship.x + dx * f, .35 + .45 * sin(f * PI), ship.z + SZ * (1 - f) + dz * f, .3, tz(sel) ? GOLD : s.biome.cAcc, 1.1 * sin(f * PI)); } }
    const sz = ship.z + SZ * (launch ? max(0, 1 - launch.t * 2) : 1) + (tr ? .4 * G.ease.out(min(1, tr.t)) : 0); G.hull.ship(ship.x, y, sz, G.qEuler(ship.yaw, 0, ship.bank * .8), .31); gl.spr(0, ship.x, y, sz, .85, L.glow, .2); gl.spr(1, ship.x, .08, sz, .42, L.glow, .5, 0, .12, 1);
    fx.draw();
  }
  // Region name tags; fx.overlay keeps them on screen and clear of the panels and each other.
  function tags() {
    G.ui.tip(tr || rev || launch ? '' : G.nCharted() > 3 ? '' : SC[at].nb.some(tz) ? G.isTouch ? 'Treasure! Tap the glowing hex' : 'Treasure! Press Space or click the glowing hex' : G.isTouch ? 'Tap any side of your hex to head that way' : 'Arrow keys pick a side. Space flies there'); if (launch || tr) return [];
    return G.BIOMES.map((b, i) => { const a = i * PI / 3, p = G.cam.project(cos(a) * 18.6, 0, sin(a) * 16.8), list = G.SECTORS.filter(s => s.biome === b); return { x: p.x, y: p.y, w: p.w, str: b.name, sub: `${list.filter(s => G.charted(s.key)).length}/${list.length}`, c: b.acc }; }).filter(o => o.w > 1 && o.x > -20 && o.x < innerWidth + 20);
  }
  return { enter, leave, update, draw, tags, select, move, pick, tap, pan, pinch, zoom, overview, go, reveal, shipAt, next, open, alarm, home, defend, ping, seek, glints, find, get finding() { return !!tr; }, get sel() { return sel; }, get at() { return at; }, get busy() { return !!(launch || rev || slide || al || tr); }, get revealing() { return !!(rev || al || tr); }, skip(tap) { if (rev) rev.t += .5; if (al) al.t += .5; if (tr) tr.open ? G.ui.collect(tap) : tr.t += .5; } };
})();
