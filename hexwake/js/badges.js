'use strict';
// Badges: one-off feats, each paid once (Stardust, Ore, Cores) and kept on a wall in the Garage.
// Checked when a flight ends and when the wall is opened. A feat inside one flight is kept as that flight's best in save.best.
G.badges = (() => {
  const S = () => G.save, st = k => S().stats[k] || 0, bst = k => S().best[k] || 0, yes = v => [v ? 1 : 0, 1];
  const threes = () => Object.values(S().sectors).some(s => s.stars === 3), region = () => G.BIOMES.some(b => G.SECTORS.every(s => s.biome !== b || G.charted(s.key)));
  const b = (id, group, name, how, ico, prog, pay) => ({ id, group, name, how, ico, prog, pay });
  const LIST = [
    b('liftoff', 'Flying', 'Liftoff', 'Chart your first sector', 'thrust', () => [G.nEver(), 1], { dust: 500 }),
    b('gold', 'Flying', 'Gold Standard', 'Earn 3 stars in a sector', 'star', () => yes(threes() || bst('three')), { dust: 1500, ore: 10 }),
    b('untouched', 'Flying', 'Untouched', 'Finish a run without a single hit', 'shield', () => yes(bst('flaw')), { dust: 2500, ore: 20 }),
    b('afterburner', 'Flying', 'Afterburner', 'Beat a 3-star time by 5 seconds', 'bolt', () => yes(bst('fast')), { dust: 5000, cores: 1 }),
    b('chain', 'Flying', 'Chain Reaction', 'Reach a 50 chain', 'nova', () => [st('chain'), 50], { dust: 1500 }),
    b('unbroken', 'Flying', 'Unbroken', 'Reach a 150 chain', 'nova', () => [st('chain'), 150], { dust: 6000, cores: 2 }),
    b('daredevil', 'Flying', 'Daredevil', 'Make 25 close calls in one run', 'comet', () => [bst('near'), 25], { dust: 3000, ore: 20 }),
    b('rockbreaker', 'Flying', 'Rockbreaker', 'Break 120 rocks in one run', 'damage', () => [bst('kills'), 120], { dust: 3000, ore: 30 }),
    b('sunseeker', 'Flying', 'Sunseeker', 'Collect 3 Sunstones in one run', 'dust', () => [bst('suns'), 3], { dust: 4000, cores: 1 }),
    b('pathfinder', 'Exploring', 'Pathfinder', 'Chart 10 sectors', 'map', () => [G.nEver(), 10], { dust: 3000, ore: 30 }),
    b('cartographer', 'Exploring', 'Cartographer', 'Chart 30 sectors', 'map', () => [G.nEver(), 30], { dust: 10000, cores: 3 }),
    b('charted', 'Exploring', 'Galaxy Charted', 'Chart every sector', 'hexo', () => [G.nEver(), G.TOTAL], { dust: 30000, cores: 10 }),
    b('lighthouse', 'Exploring', 'Lighthouse', 'Light a beacon at the galaxy\'s edge', 'beacon', () => yes(G.save.asc.n || G.SECTORS.some(s => s.beacon && G.charted(s.key))), { dust: 5000, cores: 2 }),
    b('homeland', 'Exploring', 'Homeland', 'Chart a whole region', 'map', () => yes(G.save.asc.n || region()), { dust: 6000, cores: 2 }),
    b('stars', 'Exploring', 'Star Collector', 'Earn 100 stars', 'star', () => [G.nStarsEver(), 100], { dust: 15000, cores: 4 }),
    b('defense', 'Defending', 'First Defense', 'Win a hex defense', 'shield', () => [S().war.won, 1], { dust: 2000, ore: 20 }),
    b('warden', 'Defending', 'Hex Warden', 'Win 10 hex defenses', 'shield', () => [S().war.won, 10], { dust: 8000, cores: 3 }),
    b('acehunter', 'Defending', 'Ace Hunter', 'Destroy a formidable raider', 'damage', () => yes(Object.values(S().war.aces || {}).some(a => a && a.dead)), { dust: 8000, cores: 3 }),
    b('seven', 'Pilot', 'Seven Days', 'Collect daily bonuses 7 days in a row', 'cal', () => [Math.max(G.daily.run(), bst('streak')), 7], { dust: 5000, cores: 2 }),
    b('treasure', 'Pilot', 'Treasure Hunter', 'Find 10 treasures', 'chest', () => [S().daily.finds, 10], { dust: 4000, ore: 40 }),
    b('captain', 'Pilot', 'Captain', 'Reach pilot rank 25', 'xp', () => [S().pilot.lv, 25], { dust: 10000, cores: 3 }),
    b('fleet', 'Pilot', 'Fleet', 'Own 4 ships', 'ship', () => [Object.keys(G.SHIPS).filter(G.owns).length, 4], { dust: 8000, cores: 2 }),
    b('fitted', 'Pilot', 'Fully Fitted', 'Max out a ship system', 'cog', () => yes(G.UPS.some(u => (S().up[u.id] || 0) >= u.max)), { dust: 4000, ore: 40 }),
    b('paint', 'Pilot', 'Paint Shop', 'Unlock 15 camos', 'paint', () => [Object.keys(G.CAMO).filter(G.camoHas).length, 15], { dust: 6000, cores: 2 }),
    b('wingmates', 'Together', 'Wingmates', 'Have a friend join you', 'user', () => [S().share.friends.length, 1], { dust: 3000, cores: 1 }),
    b('rival', 'Together', 'Rival', 'Win a challenge from a friend', 'trophy', () => yes(S().share.duels.some(d => d.won)), { dust: 3000, ore: 20 }),
    b('event', 'Events', 'Event Pilot', 'Win a weekly event', 'cal', () => [S().evt.wins, 1], { dust: 5000, cores: 2 }),
    b('event5', 'Events', 'Event Veteran', 'Win 5 weekly events', 'cal', () => [S().evt.wins, 5], { dust: 15000, cores: 5 }),
    b('ascendant', 'Prestige', 'Ascendant', 'Ascend once. Optional, for the bold', 'star', () => [G.save.asc.n, 1], { cores: 10 }),
  ];
  const got = id => !!S().badges[id], count = () => LIST.filter(q => got(q.id)).length;
  const payText = p => [p.dust && `+${G.fmt(p.dust)} Stardust`, p.ore && `+${p.ore} Ore`, p.cores && `+${p.cores} Core${p.cores > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  // o: a flight that has just ended, or nothing. Pays every newly earned badge and returns results cards for them.
  function check(o) {
    const B = S().best, up = (k, v) => { if (v > (B[k] || 0)) B[k] = v; };
    if (o) {
      up('near', o.near); up('kills', o.kills); up('suns', o.haul.gems[3]);
      if (o.win && !o.raid) { if (!o.hits) B.flaw = 1; if (o.stars === 3) { B.three = 1; if (o.time <= o.star[3] - 5) B.fast = 1; } }
    }
    up('streak', G.daily.run());
    const out = []; for (const q of LIST) {
      if (got(q.id)) continue; const [a, n] = q.prog(); if (a < n) continue;
      S().badges[q.id] = Date.now(); const p = q.pay; G.save.dust += p.dust || 0; G.save.ore += p.ore || 0; G.save.cores += p.cores || 0;
      out.push({ kind: 'Badge earned', title: q.name, sub: payText(p), ico: q.ico, col: '#ffd166', badge: q.id });
    }
    G.store(); return out;
  }
  return { LIST, check, got, count, payText };
})();
