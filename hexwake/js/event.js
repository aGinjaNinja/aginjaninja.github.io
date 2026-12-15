'use strict';
// The weekly event: each week one hex the player has won gets a course never flown before and a twist. It pays double,
// and winning it is the only way to earn that week's camo (data.js, 'Event'). The six camos come round in turn.
G.event = (() => {
  const TWISTS = ['vol', 'dark', 'hyper', 'dense', 'rush', 'rich'], CAMOS = ['vortex', 'solstice', 'riptide', 'polaris', 'bloom', 'static'], MIN = 3, PAY = 2;
  const E = () => G.save.evt, week = () => Math.floor((G.daily.today() + 3) / 7); // weeks start on Monday, by the player's own calendar
  const camoOf = w => CAMOS[w % CAMOS.length];
  // This week's hex, picked once a week from the hexes the player has won. '' until enough are charted.
  function key() {
    const e = E(), w = week(); if (e.wk !== w) Object.assign(e, { wk: w, key: '', tw: '', won: 0 });
    if (e.key && G.charted(e.key)) return e.key; e.key = '';
    const L = Object.keys(G.save.sectors).filter(k => G.SECT[k] && !G.SECT[k].home && !G.raid.on(k)).sort(); if (L.length < MIN) return '';
    const rn = G.rng(G.hash(w, G.save.daily.salt || 1, 41)), k = L[Math.floor(rn() * L.length)], s = G.SECT[k]; let i = Math.floor(rn() * TWISTS.length); while (s.mods.includes(TWISTS[i % TWISTS.length])) i++;
    Object.assign(e, { key: k, tw: TWISTS[i % TWISTS.length] }); G.store(); return k;
  }
  // Time left this week: '3 days', or hours and minutes on the last day.
  const left = () => { const d = (week() + 1) * 7 - 3 - G.daily.today(); return d > 1 ? `${d} days` : G.daily.left(); };
  // The event flight in hex k: a new course with the twist on top of the hex's own, at double the full bounty. Null if k is not this week's hex.
  function mission(k) {
    if (!k || k !== key()) return null; const e = E(), s = G.SECT[k], tw = e.tw, sp = s.speedK * (tw === 'hyper' ? 1.22 : 1);
    return { ...s, event: e.wk, seed: G.hash(s.seed, e.wk, 31), mods: [tw, ...s.mods.filter(m => m !== tw)], speedK: sp, par: s.par.map(t => t * s.speedK / sp), bounty: Math.round(s.bounty * PAY / 10) * 10, threat: Math.min(5, s.threat + 1) };
  }
  // An event flight is over. A win this week earns the week's camo; the Garage shows it as a new unlock.
  function done(o) { if (!o.win) return; const e = E(), c = camoOf(o.sec.event); if (!e.won) e.wins = (e.wins || 0) + 1; e.won = 1; e.got[c] = 1; }
  const info = () => { const k = key(); if (!k) return null; const e = E(), c = camoOf(e.wk); return { key: k, tw: e.tw, name: G.MODS[e.tw].name, desc: G.MODS[e.tw].desc, camo: c, camoName: G.CAMO[c].name, got: !!e.got[c], won: !!e.won, left: left() }; };
  return { key, mission, done, info, camoOf, CAMOS, PAY, MIN };
})();
