'use strict';
// Prestige. With the whole galaxy charted a pilot may Ascend: the star chart starts again from Haven Station, a little tougher,
// and everything else is kept (ships, upgrades, weapons, camos, Stardust, rank, badges). Each Ascension adds 10% to the Stardust
// from every flight and a star to the pilot's emblem. Nothing needs it; it is there to be admired.
G.ascend = (() => {
  const A = () => G.save.asc, STEP = .1, CAP = 10;
  const n = () => A().n, can = () => G.nCharted() >= G.TOTAL;
  const k = () => 1 + STEP * Math.min(CAP, n()), bonus = v => n() ? Math.round(v * (k() - 1)) : 0;
  const emblem = (m = n()) => m ? '★'.repeat(Math.min(m, 3)) + (m > 3 ? m : '') : '';
  function go() {
    if (!can()) return false; const S = G.save, a = A();
    a.camos = [...new Set([...a.camos, ...Object.keys(G.CAMO).filter(G.camoHas)])]; a.stars = Math.max(a.stars, G.nStars()); a.n++; a.at = Date.now();
    S.sectors = {}; S.at = ''; S.cursor = '1,0'; S.raid = null; S.limbo = null; Object.assign(S.daily, { key: '', hold: {}, done: [] }); S.evt.key = '';
    G.store(); return true;
  }
  return { n, can, k, bonus, emblem, go, STEP };
})();
