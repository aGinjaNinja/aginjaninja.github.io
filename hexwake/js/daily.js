'use strict';
// Daily bonuses. A hex the player wins may hide treasure, found by moving the ship into it on the Star Chart, and every day one of
// their own hexes sends a signal. Both hold gem multipliers and XP boosts that last a few flights. XP fills the pilot's rank.
G.daily = (() => {
  const CAP = 5, DRY = 2, MIN = 3, LAST = 3; // treasures a day from wins | wins without one before the next is sure (the first win of a day always has one) | sectors charted before daily signals start | flights a boost lasts
  // What a hex may hide and how likely it is, drawn fresh for every hex each day. Numbers are weights; the middle one of a level is its chance.
  const KINDS = { gem: { name: 'Gem multiplier', w: 26 }, xp: { name: 'XP boost', w: 24 }, dust: { name: 'Stardust hoard', w: 14 }, ore: { name: 'Ore lode', w: 12 }, core: { name: 'Core cache', w: 12 }, any: { name: 'Mystery', w: 8 }, jackpot: { name: 'Jackpot', w: 6 } };
  const LEVELS = [['Long shot', .12, 14], ['Slim', .28, 20], ['Possible', .42, 22], ['Likely', .6, 20], ['Very likely', .8, 14], ['Certain', 1, 10]];
  // Seven days in a row, then round again with more of everything. A missed day starts over. gem and xp are multipliers.
  const ROAD = [{ gem: 2, dust: 600 }, { xp: 2, ore: 15 }, { gem: 2, cores: 1 }, { xp: 3, dust: 1200 }, { gem: 3, ore: 30 }, { xp: 3, cores: 2 }, { gem: 5, xp: 3, dust: 3000, cores: 5 }];
  const RANKS = ['Cadet', 'Scout', 'Pilot', 'Pathfinder', 'Ace', 'Captain', 'Commander', 'Commodore', 'Admiral', 'Legend'], TOP = 99; // a new title every fifth rank
  const { min, max, abs, floor, round, random: rnd } = Math, D = () => G.save.daily, N = () => G.nCharted(), r10 = v => round(v / 10) * 10;
  const today = () => { const d = new Date(); return floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }; // the player's own calendar day
  const left = () => { const d = new Date(), m = max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4)); return m > 59 ? `${floor(m / 60)}h ${m % 60}m` : m + 'm'; };
  const far = (a, b) => { const p = G.SECT[a], q = G.SECT[b]; return (abs(p.q - q.q) + abs(p.r - q.r) + abs(p.q + p.r - q.q - q.r)) / 2; };
  const won = k => !!G.SECT[k] && !!G.save.sectors[k], clear = k => won(k) && !G.held(k);

  // ---- The day ----
  // Today's signal goes up in a won hex a short glide from the ship.
  function place() {
    const me = G.SECT[G.save.at] ? G.save.at : '0,0', L = Object.keys(G.save.sectors).filter(k => clear(k) && k !== me && !D().hold[k] && !G.raid.on(k)); if (!L.length) return '';
    const W = L.map(k => [0, .6, 1, 1, .7, .4][far(k, me)] || .15); let t = rnd() * W.reduce((a, b) => a + b, 0); return L[max(0, W.findIndex(w => (t -= w) <= 0))];
  }
  function tick() {
    const d = D(), t = today(), next = t > d.day; if (next || d.day > t + 1) Object.assign(d, { day: t, n: 0, wins: 0, dry: 0, key: '', got: next ? 0 : 1, done: [] }); if (!d.salt) d.salt = 1 + floor(rnd() * 1e9); // a clock set far ahead and back again waits for tomorrow
    if (d.got || N() < MIN || clear(d.key)) return; d.key = place(); if (d.key) { d.news = 1; G.store(); }
  }
  const streak = () => D().last === D().day - 1 ? D().streak + 1 : 1; // the day about to be claimed
  const run = () => D().last >= D().day - 1 ? D().streak : 0; // days in a row so far
  function dayLoot(n) { const q = ROAD[(n - 1) % 7], w = min(4, floor((n - 1) / 7)), k = (1 + N() / 25) * (1 + .5 * w); return { kind: 'day', n, tier: n % 7 ? q.gem > 2 || q.xp > 2 ? 1 : 0 : 2, gem: q.gem || 0, xp: q.xp || 0, dust: r10((q.dust || 0) * k), ore: round((q.ore || 0) * k), cores: q.cores ? q.cores + w : 0 }; }

  // ---- Treasure ----
  // Today's forecast for a hex: { kind, p, lv, word }. A beacon's first win is always a jackpot; a hex gives one treasure a day.
  function forecast(s, first = !won(s.key)) {
    const d = D(); if (s.beacon && first) return { kind: 'jackpot', p: 1, lv: 5, word: 'Certain' }; if (d.done.includes(s.key)) return { p: 0, lv: -1, word: 'Found today' }; if (d.n >= CAP) return { p: 0, lv: -1, word: 'All found today' };
    const rn = G.rng(G.hash(d.day, s.seed, d.salt)), W = {}, L = {}; for (const k in KINDS) W[k] = s.ring > 1 ? KINDS[k].w : /^(gem|xp|dust|ore)$/.test(k) ? KINDS[k].w : 0; const kind = rn.weighted(W); LEVELS.forEach((l, i) => L[i] = kind === 'jackpot' && i > 2 ? 0 : l[2]); const lv = +rn.weighted(L); return { kind, p: LEVELS[lv][1], lv, word: LEVELS[lv][0] };
  }
  // Outer hexes hide better treasure. tier: 0 common, 1 rare, 2 jackpot.
  function loot(s, what) {
    const u = rnd() * 100, hi = 3 + 2 * s.ring; let tier = u < hi ? 2 : u < hi + 18 + 4 * s.ring ? 1 : 0; if (what === 'any') what = rnd() < .14 ? 'jackpot' : G.pick(['gem', 'xp', 'dust', 'ore', 'core']); if (what === 'jackpot') tier = 2;
    const k = [1, 2, 4][tier], dust = (250 + 150 * s.ring + 15 * N()) * k, ore = (4 + 3 * s.ring) * k, q = { kind: 'win', what, tier, gem: 0, xp: 0, dust: r10(dust), ore: round(ore), cores: [0, 1, 3][tier], news: 1 };
    if (what === 'gem') q.gem = [2, rnd() < .5 ? 3 : 4, 5][tier]; else if (what === 'xp') q.xp = [2, 3, 4][tier]; else if (what === 'jackpot') Object.assign(q, { gem: 5, xp: 4 }); else if (what === 'dust') Object.assign(q, { dust: r10(dust * 4.5), ore: 0, gem: tier > 1 ? 2 : 0 }); else if (what === 'ore') Object.assign(q, { ore: round(ore * 5), xp: tier > 1 ? 2 : 0 }); else Object.assign(q, { cores: [2, 3, 6][tier], ore: 0 }); return q;
  }
  // Called when a hex is won. Returns the treasure now waiting in it, if any.
  function win(s, first) {
    tick(); const d = D(), k = s.key, f = forecast(G.SECT[k], !!first), had = d.hold[k], sure = f.p && (!d.wins || d.dry >= DRY); d.wins++; if (had) return { key: k, ...had };
    if (!sure && rnd() >= f.p) { if (f.p) d.dry++; return null; } d.dry = 0; d.n++; d.made++; d.done.push(k); d.hold[k] = loot(G.SECT[k], f.kind); return { key: k, ...d.hold[k] };
  }
  // What waits in hex k, or null.
  const at = k => { const d = D(); return d.hold[k] && won(k) ? { key: k, ...d.hold[k] } : d.key === k && !d.got ? { key: k, ...dayLoot(streak()) } : null; };
  const list = () => { const d = D(), L = Object.keys(d.hold).filter(won); if (d.key && !d.got && !L.includes(d.key)) L.push(d.key); return L; };
  const nearest = k => list().sort((a, b) => far(a, k) - far(b, k))[0] || '';
  // Found: paid and saved at once. The chart only plays the show.
  function claim(k) {
    const g = at(k), d = D(), S = G.save; if (!g) return null;
    if (g.kind === 'day') { d.streak = g.n; d.last = d.day; d.got = 1; d.key = ''; d.news = 0; } else { delete d.hold[k]; d.finds++; }
    S.dust += g.dust; S.ore += g.ore; S.cores += g.cores; for (const b of ['gem', 'xp']) if (g[b]) add(b, g[b], LAST); G.store(); return g;
  }
  const news = () => { const d = D(); if (!d.news || d.got || !clear(d.key)) return ''; d.news = 0; G.store(); return d.key; };
  const fresh = k => { const h = D().hold[k]; if (!h || !h.news) return null; h.news = 0; return { key: k, ...h }; }; // treasure not yet pointed out on the chart
  const hello = () => { tick(); return D().key && !D().got ? `Your day ${streak()} bonus is waiting on the Star Chart` : ''; };
  const col = g => g.kind === 'day' ? '#7dffcf' : ['#ffd166', '#b98bff', '#ff5db0'][g.tier];
  const name = g => g.kind === 'day' ? 'Daily bonus' : ['Treasure', 'Rare treasure', 'Jackpot'][g.tier];

  // ---- Boosts: [multiplier, flights left], strongest first. Only the first of each kind runs. ----
  const B = k => G.save.boost[k], mul = k => B(k)[0] ? B(k)[0][0] : 1, flights = k => B(k)[0] ? B(k)[0][1] : 0;
  function add(k, m, n) { const q = B(k).find(b => b[0] === m); if (q) q[1] += n; else B(k).push([m, n]); B(k).sort((a, b) => b[0] - a[0]); }
  function spend() { for (const k of ['gem', 'xp']) if (B(k)[0] && --B(k)[0][1] < 1) B(k).shift(); }

  // ---- Pilot XP and ranks ----
  const need = l => r10(300 + 100 * (l - 1) ** 1.2), title = l => RANKS[min(RANKS.length - 1, floor(l / 5))], prize = l => ({ lv: l, dust: r10(150 + 100 * l), ore: 4 + l, cores: l % 5 ? 0 : 1 + l / 5 });
  const xpFor = o => round(((o.time > 10 ? 20 : 0) + o.prog * G.SECT[o.sec.key].len * .06 + o.kills + o.haul.gems.reduce((a, b) => a + b, 0) * .4 + o.near * 3 + o.best * .5 + (o.win ? o.sec.ring * 60 + o.stars * 30 : 0) + (o.first ? o.sec.ring * 100 : 0) + (o.raid ? o.raid.down * 25 : 0)) / 5) * 5;
  function earn(n) {
    const S = G.save, p = S.pilot, o = { gain: n, lv: p.lv, xp: p.xp, ups: [] }; p.xp += n;
    while (p.lv < TOP && p.xp >= need(p.lv)) { p.xp -= need(p.lv); const q = prize(++p.lv); S.dust += q.dust; S.ore += q.ore; S.cores += q.cores; o.ups.push(q); } return o;
  }
  return { tick, today, left, forecast, win, at, list, nearest, claim, news, fresh, hello, col, name, dayLoot, streak, run, add, mul, flights, spend, need, title, prize, xpFor, earn, KINDS, ROAD, CAP, MIN, LAST };
})();
