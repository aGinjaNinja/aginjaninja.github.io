'use strict';
// Flight school: the first flight teaches itself, a step at a time. Steer, boost, loot, then the stars.
// Each step waits for the player to do it (or moves on after a while), shows the keys or the touch to use, and points at what it talks about.
// A first flight that ends early picks up where it left off; Settings can fly it again from the start.
G.coach = (() => {
  const $ = id => document.getElementById(id);
  const STEPS = [
    { h: 'Steer', t: T => T ? 'Drag anywhere. Your ship follows your finger.' : 'Move the mouse, or hold the arrow keys.', keys: T => T ? null : ['←', '→', 'or', 'A', 'D'], done: m => m.span > 2.4, max: 14 },
    { h: 'Boost', t: T => T ? 'Hold the bolt button. The gold inside it is the boost you have left. It fills again on its own.' : 'Hold Space for speed. The gold in the hexagon is the boost you have left. It fills again on its own.', keys: T => T ? null : ['Space'], spot: 'h-tb', done: m => m.burn > .9, max: 14 },
    { h: 'Loot', t: () => 'Your guns fire by themselves. Break rocks and fly through the gems.', done: m => m.gems >= 4 || m.kills >= 2, max: 12 },
    { h: 'Three stars', t: () => 'Reach the gate before the gold marker on the bar above.', spot: 'h-ghost', done: m => m.t > 5, max: 6 },
  ];
  let c = null; // the lesson under way: { r, i, t0, last, ok, end, base, lo, hi, burn }
  const card = () => $('h-coach'), tips = () => G.save.tips || (G.save.tips = {});
  function spot(id) { for (const e of document.querySelectorAll('.coached')) e.classList.remove('coached'); if (id) $(id).classList.add('coached'); }
  function show(html, cls) { const el = card(), top = document.querySelector('#hud .h-top'); el.hidden = false; el.className = ''; void el.offsetWidth; el.className = cls; el.innerHTML = html; if (top) el.style.top = Math.round(top.getBoundingClientRect().bottom + 10) + 'px'; } // under the bars, stars and timer, whatever the screen
  function step() {
    const s = STEPS[c.i], T = G.isTouch, K = s.keys && s.keys(T), r = c.r;
    c.t0 = r.T; c.ok = 0; c.base = { gems: r.haul.gems.reduce((a, b) => a + b, 0), kills: r.kills }; c.lo = c.hi = off(r); c.burn = 0;
    show(`<small>Flight school · ${c.i + 1} of ${STEPS.length}</small><b>${s.h}</b><p>${s.t(T)}</p>${K ? `<span class="keys">${K.map(k => k === 'or' ? '<em>or</em>' : `<kbd>${k}</kbd>`).join('')}</span>` : ''}`, 'in'); spot(s.spot);
  }
  const off = r => r.x - r.lvl.path(r.z); // across the track, from its middle
  function reset() { c = null; const el = card(); if (el) { el.hidden = true; el.className = ''; } spot(null); }
  // Called with every HUD update of a run that teaches (r.tutor: 1 a first flight, 2 flown again from Settings). True while a lesson is on screen.
  function update(r) {
    if (r.phase !== 'fly') { if (c && c.r === r && r.phase !== 'intro') reset(); return !!c; }
    if ((!c || c.r !== r) && r.t < 2.8) return false; // the hex's name is on screen first
    if (!c || c.r !== r) { const from = r.tutor === 1 ? Math.min(tips().co || 0, STEPS.length) : 0; if (from >= STEPS.length) return false; c = { r, i: from, last: r.T, end: 0 }; step(); }
    const dt = Math.max(0, r.T - c.last); c.last = r.T;
    if (c.end) { if (r.T > c.end) { reset(); c = { r, i: STEPS.length, end: 0, done: 1 }; } return !c.done; }
    if (c.done) return false;
    const s = STEPS[c.i], x = off(r); c.lo = Math.min(c.lo, x); c.hi = Math.max(c.hi, x); if (r.boosting) c.burn += dt;
    const m = { span: c.hi - c.lo, burn: c.burn, gems: r.haul.gems.reduce((a, b) => a + b, 0) - c.base.gems, kills: r.kills - c.base.kills, t: r.T - c.t0 };
    if (c.ok) { if (r.T > c.ok) next(r); return true; }
    if (s.done(m)) { c.ok = r.T + .9; card().classList.add('ok'); G.S.click(); } else if (m.t > s.max) next(r);
    return true;
  }
  function next(r) {
    c.i++; if (r.tutor === 1) { tips().co = Math.max(tips().co || 0, c.i); G.store(); }
    if (c.i < STEPS.length) return step();
    spot(null); c.end = r.T + 3.2; show(`<small>Flight school</small><b>You are ready</b><p>Fly through the gate to chart this hex.</p>`, 'in ok');
  }
  return { update, reset, get busy() { return !!c && !c.done; }, STEPS };
})();
