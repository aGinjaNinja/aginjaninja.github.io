'use strict';
// Juice: particles, debris, shockwaves, floor ripples, shake, hit-stop, flashes, floating text, UI sparks.
G.fx = (() => {
  const N = 2400, P = Array.from({ length: N }, () => ({ l: 0 })), D = Array.from({ length: 170 }, () => ({ l: 0 })), T = [], U = [], R = [], SH = [];
  const ov = G.$('ov'), cx = ov.getContext('2d'), gl = G.gl, { sin, cos, random: rnd, PI } = Math, WHITE = G.col('#ffffff');
  let oT = 0, boxT = 0, boxes = [], pi = 0, di = 0, trauma = 0, stop = 0, fl = 0, flc = [1, 1, 1], ca = 0;
  const fx = {
    oz: 0, cv: 0, sh: [0, 0, 0], fly: false, // origin z, camera speed, shake offset, in flight
    // Core emitter. type: 0 glow 1 ring 2 streak 3 flare 4 hex 5 puff
    p(type, x, y, z, vx, vy, vz, life, s0, s1, c, a = 1, str = 0, drag = 0, flat = 0, p1 = 0, rot = 0) {
      const o = P[pi = (pi + 1) % N]; o.t = type; o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.l = o.L = life; o.s0 = s0; o.s1 = s1; o.c = c; o.a = a; o.str = str; o.drag = drag; o.flat = flat; o.p1 = p1; o.rot = rot;
    },
    spark(x, y, z, c, n, sp, life = .5, vz = 0) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, u = rnd() * 2 - 1, k = Math.sqrt(1 - u * u), v = sp * (.35 + rnd() * .65); fx.p(2, x, y, z, cos(a) * k * v, u * v, sin(a) * k * v + vz, life * (.5 + rnd() * .7), .09, .02, c, 1.6, .045, 2.6); } },
    burst(x, y, z, c, n, sp, size = .5, life = .6, vz = 0) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, v = sp * (.2 + rnd() * .8); fx.p(0, x, y, z, cos(a) * v, (rnd() - .4) * v, sin(a) * v + vz, life * (.5 + rnd() * .8), size * (.5 + rnd()), 0, c, .9, 0, 2.2); } },
    debris(x, y, z, n, s, c, acc, em, sp) { for (let i = 0; i < n; i++) { const o = D[di = (di + 1) % D.length], a = rnd() * 6.283, v = sp * (.3 + rnd()); Object.assign(o, { x: x + cos(a) * s * .4, y, z: z + sin(a) * s * .4, vx: cos(a) * v, vy: (rnd() - .25) * v, vz: sin(a) * v + sp * .5, l: .9 + rnd() * .5, L: 1.2, s: s * (.16 + rnd() * .26), c, acc, em, ax: rnd() - .5, ay: rnd() - .5, az: rnd() - .5, an: rnd() * 6, av: (rnd() - .5) * 14 }); } },
    ripple(x, z, s, c) { R.push({ x, z, age: 0, s, c }); if (R.length > 8) R.shift(); },
    shock(x, y, z, s) { SH.push({ x, y, z, t: 0, s }); if (SH.length > 6) SH.shift(); },
    shake(a) { trauma = Math.min(1, trauma + a); }, quake(a) { trauma = Math.max(trauma, a); }, stop(t) { stop = Math.max(stop, t); }, ca(a) { ca = Math.max(ca, a); },
    flash(c, a) { a *= G.save.set.flash; if (a >= fl) { fl = a; flc = c; } },
    // Composite explosion. s ~ 0.5 (pebble) .. 3 (titan). Only a large one is felt; a run of small ones never adds up to a shaking screen.
    boom(x, y, z, s, c, vz = 0) {
      fx.p(0, x, y, z, 0, 0, vz, .22 + s * .05, s * 4.6, s * 1.2, WHITE, 1.3); fx.p(0, x, y, z, 0, 0, vz, .5 + s * .1, s * 5.5, s * 2, c, 1);
      fx.p(1, x, y, z, 0, 0, vz, .4 + s * .12, s * .6, s * 4.6, c, 1.5, 0, 0, 0, .12); fx.p(1, x, -1.6, z, 0, 0, vz, .6 + s * .14, s, s * 7, c, .9, 0, 0, 1, .07);
      fx.p(3, x, y, z, 0, 0, vz, .26, s * 5.5, s * 2, WHITE, .9, 0, 0, 0, 0, rnd());
      fx.spark(x, y, z, c, 10 + s * 12 | 0, 12 + s * 11, .5 + s * .12, vz); fx.burst(x, y, z, c, 4 + s * 4 | 0, 4 + s * 4, s * .7, .7, vz);
      for (let i = 0; i < 2 + s * 2; i++) fx.p(5, x + (rnd() - .5) * s, y, z + (rnd() - .5) * s, (rnd() - .5) * 4, rnd() * 2, (rnd() - .5) * 4 + vz, .8 + rnd() * .6, s * 1.1, s * 2.8, c, .4, 0, 1, 0, rnd() * 20, rnd() * 6);
      fx.ripple(x, z, .5 + s * .5, c); if (s > 1.5) fx.quake(Math.min(.6, (s - 1.4) * .37)); if (s > 1.6) { fx.shock(x, y, z, s * .5); fx.flash(c, .05 + s * .04); }
    },
    // Floating text. In flight it is pinned to the screen where it appeared, so it cannot streak past the camera.
    text(str, x, y, z, c, size = 18, life = .9, o = {}) {
      const t = { str, x, y, z, c, size, l: life, L: life, vy: 3, ...o }; if (fx.fly) { const p = G.cam.project(x, y, -(z - fx.oz)); if (p.w < 1) return t; t.ui = 1; t.x = p.x; t.y = p.y; t.vy = -(o.vy || 3) * 13; }
      T.push(t); if (T.length > 24) T.shift(); return t;
    },
    // Screen-space sparks drawn above the DOM (css px).
    ui(x, y, n, cols, sp = 420, o = {}) { for (let i = 0; i < n; i++) { const a = o.dir === undefined ? rnd() * 6.283 : o.dir + (rnd() - .5) * (o.spread || 1), v = sp * (.2 + rnd() * .8); U.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, l: .5 + rnd() * .8, L: 1.2, s: (o.size || 3) * (.5 + rnd()), c: G.pick(cols), g: o.g === undefined ? 500 : o.g, k: o.conf ? 1 : 0, r: rnd() * 6, w: (rnd() - .5) * 12 }); } if (U.length > 700) U.splice(0, U.length - 700); },
    // Sparks that swirl out and then fly home to (x1, y1), calling each() as they land.
    send(x0, y0, x1, y1, n, cols, each) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = 40 + rnd() * 110; U.push({ x: x0, y: y0, x0, y0, x1, y1, cx: x0 + cos(a) * d, cy: y0 + sin(a) * d, t: -i * .03, T: .55 + rnd() * .3, l: 9, s: 2.5 + rnd() * 3, c: G.pick(cols), k: 0, to: each || (() => {}) }); } },
    moved() { boxT = 0; }, // the layout changed: re-measure what floating text must avoid
    clear() { P.forEach(o => o.l = 0); D.forEach(o => o.l = 0); T.length = R.length = SH.length = 0; trauma = fl = ca = stop = 0; },
    timeScale(dt) { if (stop > 0) { stop -= dt; return .06; } return 1; },
    update(dt, rdt) {
      for (const o of P) if (o.l > 0) { o.l -= dt; const k = o.drag ? Math.exp(-o.drag * dt) : 1; o.vx *= k; o.vy *= k; o.vz *= k; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; }
      for (const o of D) if (o.l > 0) { o.l -= dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.an += o.av * dt; }
      for (const t of T) { t.l -= rdt; t.y += t.vy * rdt; t.vy *= .95; } for (let i = T.length; i--;) if (T[i].l <= 0) T.splice(i, 1);
      for (const r of R) r.age += dt * .95; for (const s of SH) s.t += dt; for (let i = SH.length; i--;) if (SH[i].t > .6) SH.splice(i, 1);
      trauma = Math.max(0, trauma - rdt * 1.5); const q = trauma * trauma * G.save.set.shake * 1.5; fx.sh = [(rnd() - .5) * q * 1.6, (rnd() - .5) * q * 1.6, (rnd() - .5) * q * .035];
      fl = Math.max(0, fl - rdt * (1.2 + fl * 2)); ca = G.damp(ca, 0, 5, rdt);
      gl.post.flash = [...flc.slice(0, 3), fl]; gl.post.ca = ca * .02 + .0012; gl.post.ripples = R;
      for (const u of U) { if (u.to) { u.t += rdt / u.T; if (u.t >= 1) { u.l = 0; u.to(); } else if (u.t > 0) { const k = u.t * u.t * (3 - 2 * u.t), q = 1 - k; u.x = q * q * u.x0 + 2 * q * k * u.cx + k * k * u.x1; u.y = q * q * u.y0 + 2 * q * k * u.cy + k * k * u.y1; } continue; } u.l -= rdt; u.vy += u.g * rdt; u.x += u.vx * rdt; u.y += u.vy * rdt; u.vx *= 1 - 1.6 * rdt; u.vy *= 1 - 1.2 * rdt; u.r += u.w * rdt; } for (let i = U.length; i--;) if (U[i].l <= 0) U.splice(i, 1);
    },
    draw() {
      const oz = fx.oz;
      for (const o of P) if (o.l > 0) {
        const t = 1 - o.l / o.L, s = o.s0 + (o.s1 - o.s0) * (1 - (1 - t) * (1 - t)), a = o.a * (1 - t) * (o.t === 5 ? Math.min(1, t * 6) : 1);
        if (o.str) { const vz = -(o.vz - fx.cv * .3), l = Math.hypot(o.vx, o.vy, vz) || 1; gl.spr(o.t, o.x, o.y, -(o.z - oz), s, o.c, a, 0, o.p1, 0, o.vx / l, o.vy / l, vz / l, Math.max(s, l * o.str)); }
        else gl.spr(o.t, o.x, o.y, -(o.z - oz), s, o.c, a, o.rot, o.p1, o.flat);
      }
      for (const o of D) if (o.l > 0) { const s = o.s * Math.min(1, o.l * 2.5); gl.mesh('chip', o.x, o.y, -(o.z - oz), G.qAxis(o.ax * 1.4, o.ay * 1.4, o.az * 1.4, o.an), s, s, s, o.c, o.acc, o.em * Math.min(1, o.l)); }
      const as = innerWidth / innerHeight;
      gl.post.shocks = SH.map(s => { const p = G.cam.project(s.x, s.y, -(s.z - oz)), k = s.t / .6; return [p.x / innerWidth, 1 - p.y / innerHeight, k * .55 * Math.min(1.4, s.s) * 22 / Math.max(8, p.w), p.w > 0 ? s.s * (1 - k) * (as < 1 ? .7 : 1) : 0]; });
    },
    overlay(world, tags) {
      const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, w = Math.round(W * dpr), h = Math.round(H * dpr), now = performance.now(), dt = Math.min(.05, (now - oT) / 1000); oT = now;
      if (ov.width !== w || ov.height !== h) { ov.width = w; ov.height = h; }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
      if (world) {
        if (now - boxT > 180) { boxT = now; boxes = []; for (const e of document.querySelectorAll(tags ? '#map>*' : '.h-top,#h-banner,#h-chain.on,#h-pu>div,#h-bst>div,#h-hint,#h-tb,#h-boss')) { const b = e.getBoundingClientRect(); if (b.width && b.height && (e.id !== 'h-hint' || e.textContent) && (e.id !== 'h-banner' || +getComputedStyle(e).opacity > .15)) { const m = e.id === 'h-chain' ? 16 : 0, q = e.parentElement.id === 'h-pu' ? 14 : 0; boxes.push({ l: b.left - m, r: b.right + q, t: b.top - m - q, b: b.bottom + q }); } } }
        const Z = boxes.slice(), hit = b => Z.find(q => b.l < q.r && b.r > q.l && b.t < q.b && b.b > q.t);
        for (const o of tags || []) {
          const k = W < 700 ? 11 : 13, pad = 8; cx.font = `700 ${k}px "Chakra Petch",sans-serif`; const a = cx.measureText(o.str).width, b = cx.measureText(o.sub).width, bw = a + b + 7 + pad * 2, bh = k + 12, x = G.clamp(o.x, bw / 2 + 6, W - bw / 2 - 6), box = { l: x - bw / 2 - 3, r: x + bw / 2 + 3, t: o.y - bh / 2 - 3, b: o.y + bh / 2 + 3 };
          if (Math.abs(x - o.x) > bw * .6 || hit(box)) continue; Z.push(box);
          cx.globalAlpha = .9; cx.fillStyle = 'rgba(11,7,23,.78)'; cx.beginPath(); cx.roundRect(x - bw / 2, o.y - bh / 2, bw, bh, bh / 2); cx.fill(); cx.fillStyle = o.c; cx.fillText(o.str, x - bw / 2 + pad + a / 2, o.y + .5); cx.fillStyle = '#e9e2fb'; cx.fillText(o.sub, x + bw / 2 - pad - b / 2, o.y + .5);
        }
        for (let i = T.length; i--;) { // newest first: each one keeps its place and pushes older ones up and out of the way
          const t = T[i]; let x = t.x, y = t.y; if (!t.ui) { const p = G.cam.project(t.x, t.y, -(t.z - fx.oz)); if (p.w < 1) continue; x = p.x; y = p.y; }
          const k = t.l / t.L, pop = k > .82 ? G.ease.back((1 - k) / .18) : 1; let sz = t.size * (W < 480 ? .9 : 1); cx.font = `italic 700 ${sz}px "Chakra Petch",sans-serif`; let tw = cx.measureText(t.str).width * 1.12; if (tw > W - 24) { sz *= (W - 24) / tw; tw = W - 24; } const hh = sz * .56;
          x = G.clamp(x, tw / 2 + 8, W - tw / 2 - 8); let ty = G.clamp(y, 40, H - 24), b, n = 0; const at = () => ({ l: x - tw / 2, r: x + tw / 2, t: ty - hh, b: ty + hh }); while ((b = hit(at())) && n++ < 14) ty = b.t - hh - 1; if (ty < 30) { t.off = 0; continue; }
          t.off = t.off === undefined ? ty - y : G.damp(t.off, ty - y, 30, dt); if (Z.some(q => x - tw / 2 < q.r && x + tw / 2 > q.l && y + t.off - hh < q.b && y + t.off + hh > q.t)) t.off = ty - y; Z.push(at()); y += t.off;
          cx.globalAlpha = Math.min(1, k * 2.4); cx.font = `italic 700 ${Math.max(1, sz * pop)}px "Chakra Petch",sans-serif`; cx.lineWidth = Math.max(.1, sz * pop * .18); cx.strokeStyle = 'rgba(8,4,18,.75)'; cx.strokeText(t.str, x, y); cx.fillStyle = t.c; cx.fillText(t.str, x, y);
        }
      }
      cx.globalAlpha = 1;
      if (U.length) { cx.globalCompositeOperation = 'lighter'; for (const u of U) { if (u.to && u.t < 0) continue; cx.globalAlpha = Math.min(1, u.l * 2); cx.fillStyle = u.c; if (u.k) { cx.save(); cx.translate(u.x, u.y); cx.rotate(u.r); cx.fillRect(-u.s, -u.s * .5, u.s * 2, u.s); cx.restore(); } else { cx.beginPath(); cx.arc(u.x, u.y, u.s * Math.min(1, u.l * 1.6), 0, 6.283); cx.fill(); } } cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1; }
    },
    icon(name, x, y, s, c, al = 1) { cx.save(); cx.globalAlpha = al; cx.translate(x - s / 2, y - s / 2); cx.scale(s / 24, s / 24); cx.strokeStyle = c; cx.lineWidth = 2.2; cx.lineCap = 'round'; cx.stroke(new Path2D(G.ICON[name])); cx.restore(); },
  };
  return fx;
})();
