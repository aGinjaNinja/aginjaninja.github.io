'use strict';
// The vault: a sealed crate drops in, the player cracks it open, and it pours out what it holds.
// Everything in it was already paid and saved when the crate was won; this is only the show.
G.vault = (() => {
  if (!G.gl) return null;
  const gl = G.gl, E = gl.env, post = gl.post, fx = G.fx, H = G.hull, $ = G.$, { sin, cos, tan, atan, PI, min, max, hypot, random: rnd } = Math, TAU = G.TAU, WHITE = G.col('#ffffff'), FLOOR = -1.2, ORD = [1, 1.5, 2, 3, 5];
  const COL = { 1: '#7df9ff', 1.5: '#7dffcf', 2: '#b07bff', 3: '#ff5db0', 5: '#ffd166' }, NAME = { 1: 'Common', 1.5: 'Bright', 2: 'Rare', 3: 'Stellar', 5: 'Supernova' };
  const nrm = v => { const l = hypot(...v); return v.map(a => a / l); };
  let on = false, rec = null, end = null, T = 0, y = 0, vy = 0, land = 0, yaw = 0, wob = 0, heat = 0, lvl = 1, opened = 0, lid = null, sink = 0, rays = 0, zoom = 1, zT = .62, punch = 0, ship = null, stage = '', play = 0, rush = false, wake = null, pop = null, fv = 0, sh = [0, 0], gemN = 0;
  const gems = [], hue = [0, 0, 0];

  function enter(c, done) {
    rec = c; end = done; on = true; T = 0; y = 13; vy = -4; land = 0; yaw = .4; wob = heat = opened = sink = rays = punch = fv = 0; lid = ship = null; lvl = 1; zoom = .75; zT = .62; gems.length = gemN = 0; rush = false; stage = 'drop';
    gl.sky(G.BIOMES[/rival|taken/.test(c.kind) ? 5 : c.kind === 'gift' ? 2 : 1].neb, 77); const col = G.col(COL[1]); hue.splice(0, 3, col[0], col[1], col[2]);
    Object.assign(E, { view: null, room: 1, sun: nrm([.1, .3, -1]), lit: nrm([-.45, .82, .36]), sunC: [.9, .86, .8], amb: [.2, .2, .28], rim: [.4, .38, .7], fog: [.016, .01, .034], fogD: .013, floorI: .85, floorY: FLOOR, floor: [...hue], W: 58, scroll: 0, shipX: 0, bgI: .36, pl: [0, 0, 0, 0], ring: 0 });
    Object.assign(post, { sat: 1.16, radial: 0, lens: [], ctr: [.5, .5], vig: .75 }); fx.clear(); fx.fly = false; fx.oz = 0; fx.cv = 0; fx.sh = [0, 0, 0]; G.audio.music(1, G.BIOMES[1]);
    $('v-k').textContent = { gift: 'A gift', rival: 'Challenge won', taken: 'Challenge taken up', supply: 'Supply drop' }[c.kind] || 'Friend crate'; $('v-t').textContent = c.title; $('v-s').textContent = c.sub || ''; for (const id of ['v-reel', 'v-num', 'v-chips', 'v-next', 'v-go']) $(id).innerHTML = ''; tip(''); $('vault').dataset.st = 'drop'; H.prep({ pat: 'galaxy' }); for (const k of c.camos || []) H.prep(G.CAMO[k]);
    run(++play);
  }
  function leave() { on = false; play++; E.room = 0; E.lit = [-.53, .68, .5]; post.vig = .55; gems.length = 0; G.cam.shift = [0, 0]; }

  // ---- the show ----
  const alive = id => on && play === id, tip = t => { $('v-tip').textContent = t; };
  const nap = ms => rush ? Promise.resolve() : new Promise(r => { const t = setTimeout(() => { wake = null; r(); }, ms); wake = () => { clearTimeout(t); wake = null; r(); }; });
  const tapOr = ms => rush ? Promise.resolve() : new Promise(r => { const t = setTimeout(() => { pop = null; r(); }, ms); pop = () => { clearTimeout(t); pop = null; r(); }; });
  function tap() { if (!on) return; G.audio.init(); if (pop) pop(); else if (wake && stage !== 'sealed') wake(); }
  function skip() { if (!on || stage === 'end') return; rush = true; if (pop) pop(); if (wake) wake(); }
  const tint = m => { lvl = m; };
  const kick = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  const center = () => { const p = G.cam.project(0, .6, 0); return [p.x, p.y]; };

  async function run(id) {
    while (alive(id) && land < 1 && !rush) await nap(30); if (!alive(id)) return; y = 0; land = max(land, 1);
    stage = 'sealed'; $('vault').dataset.st = 'sealed'; tip(G.isTouch ? 'Tap to crack it open' : 'Press Space or click to crack it open');
    const peak = ORD.indexOf(rec.mult), step = i => ORD[Math.round(peak * i / 3)]; // the glow climbs toward what is inside
    for (let i = 1; i <= 3; i++) { await tapOr(i > 1 ? 1500 : 4200); if (!alive(id)) return; crack(i, step(i)); await nap(i < 3 ? 130 : 520); if (!alive(id)) return; }
    tip(''); burst(); stage = 'pour'; $('vault').dataset.st = 'open'; await nap(850); if (!alive(id)) return;
    // Stardust, then the multiplier
    $('v-num').innerHTML = `<b>+0</b><span>Stardust</span>`; await count($('v-num').firstChild, 0, rec.base, 620, id); if (!alive(id)) return; await nap(220);
    await reel(id); if (!alive(id)) return; suck(); await count($('v-num').firstChild, rec.base, rec.dust, 1100, id); if (!alive(id)) return; kick($('v-num'), 'slam'); G.S.total(); fx.shake(.25); { const [x, z] = center(); fx.ui(x, z, 90, [COL[rec.mult], '#fff', '#ffd166'], 760); } await nap(380);
    for (const [k, n, v] of [['life', 'Lives', rec.lives], ['ore', 'Ore', rec.ore], ['core', rec.cores === 1 ? 'Core' : 'Cores', rec.cores]]) if (v) { if (!alive(id)) return; $('v-chips').insertAdjacentHTML('beforeend', `<div class="it ${k} pop"><svg viewBox="0 0 24 24" class="ic"><path d="${G.ICON[k]}"/></svg><b>+${G.fmt(v)}</b><span>${n}</span></div>`); G.S.unlock(k === 'ore' ? 1 : 4); if (k === 'life') { G.S.jackpot(2); const e = $('v-chips').lastChild.getBoundingClientRect(); fx.ui(e.left + e.width / 2, e.top + e.height / 2, 60, ['#ff8fa3', '#ffd166', '#ffffff'], 520); } fx.burst(0, .8, 0, G.col({ ore: '#e2b98f', core: '#9dffce', life: '#ff8fa3' }[k]), 22, 7, .4, .8); await nap(330); }
    await nap(250); for (const k of rec.camos || []) { if (!alive(id)) return; await camo(k, id); }
    if (!alive(id)) return; finale();
  }
  function crack(i, m) {
    tint(m); wob = .3; heat += .8; punch = 1; fx.shake(.28 + i * .12); fx.ca(.3 + i * .25); fx.ripple(0, 0, .7 + i * .3, G.col(COL[m])); fx.spark(0, .5, 0, G.col(COL[m]), 22 + i * 16, 9 + i * 4, .6); fx.p(1, 0, FLOOR + .1, 0, 0, 0, 0, .5, 1, 5 + i * 2, G.col(COL[m]), 1.3, 0, 0, 1, .08); fx.flash(G.col(COL[m]), .06 * i); rays = i * .16; G.S.crack(i); tip(['', 'Again', 'One more', ''][i]);
  }
  function burst() {
    const c = G.col(COL[rec.mult]), big = ORD.indexOf(rec.mult); opened = .001; lid = { y: 0, vy: 15, r: 0, vr: 7 }; heat = 3.4; wob = .4; zT = .86; rays = 1; G.S.nova(); G.S.chart(); fx.flash(WHITE, .75); fx.ca(1.2); fx.shake(.9); fx.shock(0, .6, 0, 2); fx.boom(0, .8, 0, 2.2, c); for (let i = 0; i < 4; i++) fx.p(1, 0, FLOOR + .1, 0, 0, 0, 0, .7 + i * .18, 1, 8 + i * 6, i % 2 ? WHITE : c, 1.4, 0, 0, 1, .05);
    const n = 70 + big * 26; for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = 1.4 + rnd() * 5, g = G.GEMS[rnd() < .1 + big * .05 ? 3 : rnd() < .3 ? 2 : rnd() < .5 ? 1 : 0]; gems.push({ x: cos(a) * .4, y: 1, z: sin(a) * .4, vx: cos(a) * v, vy: 8 + rnd() * 9, vz: sin(a) * v, s: .16 + rnd() * .17, c: g.col, an: rnd() * 6, w: G.rand(-7, 7), d: rnd() * .35, vac: 0 }); } gemN = n;
  }
  async function reel(id) {
    const el = $('v-reel'), n = 24; let last = 0; tip(''); $('vault').dataset.st = 'reel';
    for (let i = 0; i < n; i++) { let v = rec.mult; if (i < n - 1) do v = ORD[Math.floor(rnd() * 5)]; while (v === last || (i === n - 2 && v === rec.mult)); last = v; el.innerHTML = `<b style="--c:${COL[v]}">×${v}</b>`; kick(el, 'flick'); G.S.reel(i / n); await nap(34 + (i / n) ** 3 * 250); if (!alive(id)) return; }
    const c = G.col(COL[rec.mult]), big = ORD.indexOf(rec.mult); el.innerHTML = `<b style="--c:${COL[rec.mult]}">×${rec.mult}</b><span style="color:${COL[rec.mult]}">${NAME[rec.mult]}</span>`; kick(el, 'slam'); tint(rec.mult); G.S.jackpot(big); fx.flash(c, .12 + big * .05); fx.shake(.3 + big * .16); fx.ca(.3 + big * .3); fx.ripple(0, 0, 1 + big * .3, c); const [x, z] = center(); fx.ui(x, z, 40 + big * 60, [COL[rec.mult], '#ffffff', '#ffd166'], 560 + big * 160, big > 2 ? { conf: 1, size: 6, g: 560 } : {}); if (big > 2) { fx.shock(0, .6, 0, 1.6); for (let i = 0; i < 60; i++) fx.p(2, G.rand(-5, 5), FLOOR, G.rand(-4, 3), 0, G.rand(9, 26), 0, 1.2, .1, .02, rnd() < .5 ? c : WHITE, 1.4, .08); }
    await nap(520);
  }
  function suck() { for (const g of gems) if (!g.vac) g.vac = .001 + rnd() * .5; }
  async function count(el, a, b, ms, id) { const t0 = performance.now(); while (!rush) { const k = min(1, (performance.now() - t0) / ms); el.textContent = '+' + G.fmt(a + (b - a) * G.ease.out(k)); G.S.tick(k); if (k >= 1) break; await new Promise(r => setTimeout(r, 16)); if (!alive(id)) return; } el.textContent = '+' + G.fmt(b); }
  // The crate drops away and the player's own ship comes up wearing the new camo.
  async function camo(k, id) {
    const c = G.CAMO[k]; stage = 'camo'; $('vault').dataset.st = 'camo'; zT = 1; sink = max(sink, .001); tip(''); if (!ship) { ship = { a: G.save.livery, b: k, t: -1.1, y: -5 }; G.S.spawn(); await nap(700); } else ship = { ...ship, a: ship.b, b: k, t: -.15 };
    if (!alive(id)) return; const g = c.glow; $('v-k').textContent = 'New camo'; $('v-t').textContent = c.name; $('v-s').textContent = 'Only friends can unlock it.'; if (c.set !== 'Shared') $('v-s').textContent = c.how; $('v-reel').innerHTML = ''; kick($('v-t'), 'slam'); hue.splice(0, 3, g[0], g[1], g[2]); lvl = 0; G.S.swap(); await nap(900); if (!alive(id)) return; G.S.power(); G.S.star(2); fx.flash(g, .25); fx.shake(.35); for (let i = 0; i < 3; i++) fx.p(1, 0, FLOOR + .1, 0, 0, 0, 0, .7 + i * .2, 1, 7 + i * 4, g, 1.3, 0, 0, 1, .06); const [x, z] = center(); fx.ui(x, z, 120, [c.glow.css, '#ffffff', '#ffd166'], 820, { conf: 1, size: 5, g: 560 }); await nap(1500);
  }
  function finale() {
    stage = 'end'; rush = false; $('vault').dataset.st = 'end'; const X = G.share, ic = k => `<svg viewBox="0 0 24 24" class="ic"><path d="${G.ICON[k]}"/></svg>`, b = (a, t, c = 'ghost') => `<button class="btn nav ${c}" data-act="${a}">${t}</button>`, cam = (rec.camos || []).slice(-1)[0], nx = X.next(); let h = '';
    if (cam) h += b('vwear', ic('paint') + 'Wear ' + G.CAMO[cam].name, 'shine'); if (rec.kind === 'rival' && X.can() && X.duel(rec.duel)) h += b('vchallenge', ic('trophy') + (X.live ? 'Challenge a friend' : 'Send your score back'), cam ? 'ghost' : 'shine'); else if (rec.kind === 'friend') h += b('vinvite', ic('share') + `Share for ${X.LIVES} more lives`, cam ? 'ghost' : 'shine');
    $('v-go').innerHTML = h + b('vdone', rec.back || 'Back to Star Chart', h ? 'ghost' : 'shine'); if (rec.kind === 'friend' && nx) $('v-next').innerHTML = `<span>Next prize</span><b>${nx.name}</b><div class="mt"><i style="width:${nx.have / nx.n * 100}%"></i></div><em>${nx.n - nx.have} more friend${nx.n - nx.have === 1 ? '' : 's'}</em>`; const f = $('v-go').querySelector('.btn'); if (f) f.focus({ preventScroll: true });
  }
  function wear() { const k = rec.camos[rec.camos.length - 1], b = $('v-go').querySelector('[data-act=vwear]'); G.save.livery = k; G.store(); G.S.power(); G.S.buy(); if (b) { const q = b.getBoundingClientRect(); fx.ui(q.left + q.width / 2, q.top + q.height / 2, 70, [G.CAMO[k].glow.css, '#fff', '#ffd166'], 620); b.innerHTML = `<svg viewBox="0 0 24 24" class="ic"><path d="${G.ICON.check}"/></svg>Wearing it`; b.disabled = true; b.classList.remove('shine'); } const n = $('v-go').querySelector('.btn:not(:disabled)'); if (n) n.focus({ preventScroll: true }); }

  // ---- simulation ----
  function update(dt) {
    T += dt; if (land < 2) { vy -= 46 * dt; y += vy * dt; if (y <= 0) { y = 0; if (!land) { vy = 5.2; G.S.drop(); fx.shake(.8); fx.ca(.5); fx.ripple(0, 0, 1.6, G.col(COL[1])); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; fx.p(5, cos(a) * 1.2, FLOOR + .2, sin(a) * 1.2, cos(a) * G.rand(4, 9), G.rand(.3, 1.4), sin(a) * G.rand(4, 9), G.rand(.5, 1), .8, 2.4, G.col('#8fa4d8'), .3, 0, 2, 0, rnd() * 20, rnd() * 6); } fx.spark(0, FLOOR + .2, 0, G.col(COL[1]), 40, 15, .5); } else { vy = 0; G.S.hit(); } land++; } }
    yaw += (stage === 'sealed' ? .55 : .3) * dt * (1 + wob * 2); wob = G.damp(wob, 0, 5, dt); heat = G.damp(heat, opened ? 1.6 : .25 + rays * 3, 2.2, dt); punch = G.damp(punch, 0, 6, dt); zoom = G.damp(zoom, zT, 3, dt); if (opened) opened += dt; if (lid) { lid.y += lid.vy * dt; lid.vy -= 9 * dt; lid.r += lid.vr * dt; }
    if (stage === 'sealed' && rnd() < dt * 3) wob = max(wob, .07); // something inside is knocking
    if (lvl) { const c = G.col(COL[lvl]); for (let i = 0; i < 3; i++) hue[i] = G.damp(hue[i], c[i], 7, dt); } E.floor = soft().map(v => v * .9 + .02); if (sink) sink += dt; rays = opened ? G.damp(rays, stage === 'end' ? .5 : .85, .6, dt) : rays;
    let left = 0; for (const g of gems) {
      if (g.vac) { g.vac += dt; if (g.vac > .5) { const k = (g.vac - .5) * 26, dx = -g.x, dy = 5.6 - g.y, dz = -1 - g.z, d = hypot(dx, dy, dz) || 1; g.vx += dx / d * k * dt * 60 * .12; g.vy += dy / d * k * dt * 60 * .12; g.vz += dz / d * k * dt * 60 * .12; if (d < 1.3) { g.dead = 1; G.S.gem(Math.floor((1 - gems.length / max(1, gemN)) * 16), 0); fx.burst(g.x, g.y, -g.z, g.c, 2, 3, .22, .3); } } else left++; } else g.vy -= 19 * dt;
      const q = g.vac > .5 ? Math.exp(-2.4 * dt) : 1; g.vx *= q; g.vy *= q; g.vz *= q; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.an += g.w * dt; if (!(g.vac > .5) && g.y < FLOOR + g.s) { g.y = FLOOR + g.s; g.vy = Math.abs(g.vy) * .42; g.vx *= .7; g.vz *= .7; if (g.vy > 1.6 && rnd() < .12) G.S.gem(Math.floor(rnd() * 8), 0); }
    } for (let i = gems.length; i--;) if (gems[i].dead || gems[i].vac > 3.2) gems.splice(i, 1);
    if (ship) { ship.t = min(1, ship.t + dt / .95); ship.y = G.damp(ship.y, .55, 4, dt); } if (opened && rnd() < dt * 26) { const a = rnd() * TAU, R = 1 + rnd() * 5; fx.p(0, cos(a) * R, FLOOR, sin(a) * R, 0, G.rand(1, 4), 0, 1.6, .16, .02, rnd() < .5 ? [...hue] : WHITE, .8); }
    // camera: the crate sits left of the text when the screen is wide, above it when it is tall
    const asp = innerWidth / innerHeight, wide = asp > 1.05, D = 9.2, fw = wide ? .52 : 1, fh = wide ? 1 : .5, tv = G.clamp(max(2.85 / (D * asp * fw), 2.2 / (D * fh)), .22, .95), a = .3 * sin(T * .22), d = D * (wide ? zoom : zoom * 1.22) * (1 - punch * .07), s = fx.sh, C = G.cam, want = wide ? [-.44, 0] : [0, innerHeight < 690 ? .52 : .42]; if (!fv) { fv = tv; sh = want; } fv = G.damp(fv, tv, 8, dt); sh = [G.damp(sh[0], want[0], 8, dt), G.damp(sh[1], want[1], 8, dt)];
    C.fov = 2 * atan(fv); C.shift = sh; C.roll = s[2]; const ty = G.lerp(.35, .5, G.smooth(.62, 1, zoom)); C.tgt = [s[0], ty + s[1], 0]; C.eye = [sin(a) * d + s[0], ty + d * .24 + s[1], cos(a) * d];
  }

  const soft = () => { const k = min(1, .42 / (hue[0] * .3 + hue[1] * .59 + hue[2] * .11)); return hue.map(v => v * k); }; // pale colours would burn out the glow
  const CR = () => ({ pat: 'galaxy', c: [[.006, .006, .014], hue.map(v => v * .55), hue, hue.map(v => v * .6 + .2)], glow: hue, metal: .1, rough: .2, panel: 0, coat: 1, k: 1 });
  function draw(t) {
    const cr = CR(), drop = sink ? G.ease.inOut(min(1, sink / .8)) * 5 : 0, cy = y - drop + (land > 1 ? .08 * sin(t * 1.6) : 0), tilt = wob * sin(T * 41) * .5, q = G.qMul(G.qAxis(0, 0, 1, tilt), G.qMul(G.qAxis(1, 0, 0, wob * .4 * cos(T * 37)), G.qAxis(0, 1, 0, yaw))), s = 1.3 * (1 + .05 * punch);
    if (drop < 4.9) { H.put({ mesh: 'crate', x: 0, y: cy, z: 0, q, s, camo: cr, glow: soft(), heat, fl: punch * .12 }); if (!lid) H.put({ mesh: 'crateLid', x: 0, y: cy + .58 * s * 1 + (rays > .4 ? .03 * sin(T * 60) : 0), z: 0, q, s, camo: cr, glow: soft(), heat, fl: punch * .12 }); gl.spr(0, 0, cy, 0, 2.6 + heat * .5, soft(), .12 + heat * .06); gl.spr(0, 0, FLOOR + .03, 0, 3.2, soft(), .16 + heat * .05, 0, 0, 1); }
    if (lid && lid.y < 22) H.put({ mesh: 'crateLid', x: sin(lid.r) * .6, y: cy + .75 + lid.y, z: -lid.y * .12, q: G.qMul(G.qAxis(1, 0, .4, lid.r), q), s, camo: cr, glow: [...hue], heat: 1 });
    if (rays > .02) { const hs = soft(), k = rays, by = opened ? cy + .6 : cy + .3; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * (i % 2 ? .16 : -.12), L = opened ? 9 : 3.4; gl.line(cos(a) * .6, by, sin(a) * .6, cos(a) * L * .7, by + L * (.5 + .25 * sin(i * 2.3 + t)), sin(a) * L * .7, opened ? .75 : .3, hs, (opened ? .13 : .3) * k, 1); } if (opened) { gl.line(0, by - .4, 0, 0, 40, 0, 1.5 + .3 * sin(t * 9), hs, .45 * k); gl.line(0, by - .4, 0, 0, 40, 0, .5, WHITE, .6 * k * max(.2, 1 - opened * .6)); gl.spr(3, 0, by, 0, 5 * k, hs, .55 * k, t * .3); gl.spr(0, 0, by, 0, 3.4, hs, .4 * k); } }
    for (const g of gems) { gl.mesh('gem', g.x, g.y, g.z, G.qEuler(g.an, g.an * .7, .3), g.s, g.s, g.s, g.c, g.c, 1.1); gl.spr(0, g.x, g.y, g.z, g.s * 2, g.c, .3); }
    if (ship) { const k = G.ease.inOut(G.clamp(ship.t)), pos = G.lerp(-3.1, 3.1, k), sq = G.qEuler(2.55 + T * .35, .05 + .03 * sin(t), .05 * sin(t * .8)), sy = ship.y + .08 * sin(t * 1.2); H.ship(0, sy, 0, sq, 1, ship.t < 0 ? { camo: G.CAMO[ship.a], flame: .4 } : ship.t < 1 ? { camo: G.CAMO[ship.b], camo2: G.CAMO[ship.a], sweep: [1, pos], flame: .4 } : { camo: G.CAMO[ship.b], flame: .5 }); if (ship.t > 0 && ship.t < 1) { const v = G.qRot(sq, [0, 0, pos]), c = G.CAMO[ship.b].glow; gl.spr(1, v[0], sy + v[1], v[2], 2.3, c, 1.2 * sin(k * PI), 0, .06); gl.spr(0, v[0], sy + v[1], v[2], 2.4, c, .5 * sin(k * PI)); } gl.spr(0, 0, FLOOR + .03, 0, 4.4, hue, .25, 0, 0, 1); for (let i = 0; i < 3; i++) { const w = (t * .4 + i / 3) % 1; gl.spr(4, 0, FLOOR + .06, 0, 1 + w * 4, hue, .5 * (1 - w), PI / 6, 0, 1); } }
    fx.draw();
  }
  return { enter, leave, update, draw, tap, skip, wear, done: () => end && end(), get on() { return on; }, get stage() { return stage; }, get rec() { return rec; } };
})();
