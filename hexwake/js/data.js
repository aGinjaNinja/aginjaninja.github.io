'use strict';
// Static game data: regions, galaxy layout, upgrades, ships, weapons, power-ups, camos, unlock milestones.
(() => {
  const c = G.col, cs = (...a) => a.map(c);

  // 24x24 stroke icons, shared by the DOM UI and in-flight overlay.
  G.ICON = {
    life: 'M12 20.5C5.5 15.8 3 12.6 3 9.1A4.7 4.7 0 0112 7a4.7 4.7 0 019 2.1c0 3.5-2.5 6.7-9 11.4z', back: 'M20 12H5M11 5.5L4.5 12l6.5 6.5', ship: 'M12 2.5l3.2 8.5 6.3 5.5-6.5-.8-3 5.8-3-5.8-6.5.8 6.3-5.5z', again: 'M19.5 12a7.5 7.5 0 11-2.4-5.5M19.5 3.5v4h-4', trophy: 'M7 4h10v5a5 5 0 01-10 0zM7 6H3.5c0 3 1.5 4.5 3.8 4.7M17 6h3.5c0 3-1.5 4.5-3.8 4.7M12 14v4M8.5 21h7M9.5 18h5',
    share: 'M12 3v12M7.5 7.5L12 3l4.5 4.5M5 12v8h14v-8', gift: 'M4 8h16v4H4zM6 12v9h12v-9M12 8v13M12 8C6 8 6.5 2.5 9 2.5S12 8 12 8s.5-5.5 3-5.5S18 8 12 8',
    user: 'M12 3a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM3.5 21c1-5 4.5-6.5 8.5-6.5s7.5 1.5 8.5 6.5',
    dust: 'M12 2l7 7-7 13L5 9zM5 9h14M12 2L9 9l3 13 3-13z', ore: 'M6 4l9-1 6 7-3 9-10 2-5-8zM6 4l5 8 10-2M11 12l-3 9', core: 'M12 2l8.7 5v10L12 22l-8.7-5V7zM12 8a4 4 0 100 8 4 4 0 000-8z',
    thrust: 'M12 2c4 4 5 8 4 13H8C7 10 8 6 12 2zM9 15l-3 5M15 15l3 5M12 15v7', bolt: 'M13 2L5 13h6l-1 9 9-13h-7z', handling: 'M3 12h18M3 12l4-4M3 12l4 4M21 12l-4-4M21 12l-4 4',
    hull: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM12 8v8M8 12h8', shield: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z', damage: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 6a6 6 0 100 12 6 6 0 000-12z',
    rate: 'M4 6l6 6-6 6M12 6l6 6-6 6M21 6v12', barrels: 'M5 21V8l2-4 2 4v13M15 21V8l2-4 2 4v13M5 13h4M15 13h4', pick: 'M3 10c6-6 12-6 18 0-6-2-12-2-18 0zM12 7v15', magnet: 'M5 3v9a7 7 0 0014 0V3h-4v9a3 3 0 01-6 0V3zM5 7h4M15 7h4',
    scan: 'M12 12l7-7M12 4a8 8 0 108 8M12 8a4 4 0 104 4', cap: 'M10 4v16M14 4v16M3 12h7M14 12h7', nova: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4', prism: 'M12 3l9 17H3zM12 3v17M12 13l6 7',
    comet: 'M15 4a5 5 0 100 10 5 5 0 000-10zM3 21l7-7M3 13l4-2M11 21l3-4', chrono: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2', pulse: 'M12 2v7M12 12v4M12 19v3M8 9l4-4 4 4', scatter: 'M12 21L4 4M12 21V3M12 21l8-17', lance: 'M12 2v20M8 7l4-5 4 5M9 13h6', seeker: 'M12 22c-7-5 7-9 0-14M12 8L9 12M12 8l3 4M12 2v2', arc: 'M14 2L8 10h5l-5 6h5l-4 6',
    star: 'M12 2.5l2.9 6.2 6.8.8-5 4.6 1.4 6.7-6.1-3.4-6.1 3.4 1.4-6.7-5-4.6 6.8-.8z', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', hexo: 'M12 2l8.7 5v10L12 22l-8.7-5V7z', paint: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3', cog: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', beacon: 'M12 9v13M8 22h8M12 9a2 2 0 100-4 2 2 0 000 4M6 3a6 6 0 000 8M18 3a6 6 0 010 8', map: 'M8 3l5 3v6l-5 3-5-3V6zM16 12l5 3v4l-5 3-5-3v-4z', time: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2', skull: 'M12 3l9 17H3zM12 10v5M12 17v1', check: 'M4 12l5 5L20 6', xp: 'M5 12l7-6.5 7 6.5M5 19l7-6.5 7 6.5', chest: 'M3.5 11h17v9h-17zM3.5 11V9.5A5.5 5.5 0 019 4h6a5.5 5.5 0 015.5 5.5V11M10 11v4h4v-4', cal: 'M4 5.5h16V20H4zM4 10h16M8.5 3v4.5M15.5 3v4.5M8.5 15l2.4 2.4 4.6-4.6',
  };

  G.BIOMES = [
    { id: 'belt', name: 'Cinder Belt', hint: 'Thick rubble and titan asteroids.', acc: '#ffb054', rock: '#8a6350', neb: cs('#150b10', '#8a3a1e', '#1f6470', '#ffb070'), fog: '#1a0d12', floor: '#ff9438', sun: '#ffdcb0', amb: '#4a3848', rim: '#ff9a5a', pl: ['#c9713f', '#ffd9a0'], root: 0, scale: [0, 3, 5, 7, 10] },
    { id: 'reef', name: 'Prism Reef', hint: 'Crystal spires that shatter into gems.', acc: '#b07bff', rock: '#6b5a8f', neb: cs('#0d0820', '#5a2a9c', '#1d7f8f', '#ff9be8'), fog: '#140a26', floor: '#a06bff', sun: '#ffe0f6', amb: '#43386a', rim: '#8ff0ff', pl: ['#5b4bd6', '#ff9be8'], root: 3, scale: [0, 2, 4, 7, 9] },
    { id: 'storm', name: 'Ion Tempest', hint: 'Pylons strung with live arcs. Shoot a pylon to cut its arc.', acc: '#46cfff', rock: '#4f6684', neb: cs('#050c1c', '#12508c', '#2a7fd0', '#bff4ff'), fog: '#07142a', floor: '#2fb4ff', sun: '#dff4ff', amb: '#2c4566', rim: '#6fe0ff', pl: ['#2c69b8', '#bff4ff'], root: -2, scale: [0, 3, 5, 7, 10] },
    { id: 'grave', name: 'Derelict Veil', hint: 'Dead hulks and drifting mines. Mines chain-detonate.', acc: '#a9e34b', rock: '#6f7560', neb: cs('#0a0f0c', '#2f4a30', '#6b5a1e', '#d8ff9a'), fog: '#0b120d', floor: '#8fd038', sun: '#f3ffd0', amb: '#3b4638', rim: '#c8ff7a', pl: ['#5f7a4a', '#e8d890'], root: -4, scale: [0, 2, 3, 7, 8] },
    { id: 'forge', name: 'Solar Forge', hint: 'Plasma orbs sweeping across your lane.', acc: '#ff5a3c', rock: '#704040', neb: cs('#1a0606', '#a32410', '#d0731a', '#ffe08a'), fog: '#240806', floor: '#ff4a22', sun: '#ffd28a', amb: '#553026', rim: '#ff7a3c', pl: ['#d8421c', '#ffd070'], root: 5, scale: [0, 2, 4, 7, 9] },
    { id: 'rift', name: 'Hollow Rift', hint: 'Gravity wells bend your course.', acc: '#ff4fc3', rock: '#5c4668', neb: cs('#08040f', '#4a1060', '#24306e', '#ff7ae0'), fog: '#0c0516', floor: '#ff3fb4', sun: '#f0d0ff', amb: '#3a2850', rim: '#ff8af0', pl: ['#3a1d5c', '#ff7ae0'], root: -5, scale: [0, 1, 5, 7, 8] },
  ];
  G.BIOMES.forEach(b => Object.assign(b, { cAcc: c(b.acc), cRock: c(b.rock), cFog: c(b.fog), cFloor: c(b.floor), cSun: c(b.sun), cAmb: c(b.amb), cRim: c(b.rim), cPl: cs(...b.pl) }));
  G.HOME = { id: 'home', name: 'Home', acc: '#fff0c8', cAcc: c('#fff0c8') };

  G.MODS = {
    rush: { name: 'Gem Rush', desc: 'Double gems', bounty: 1 }, hyper: { name: 'Hyperlane', desc: '+22% speed', bounty: 1.3 }, dense: { name: 'Dense Drift', desc: 'Heavier rubble', bounty: 1.4 },
    dark: { name: 'Blackout', desc: 'Sensors dimmed', bounty: 1.5 }, rich: { name: 'Rich Veins', desc: 'Loaded rocks', bounty: 1.1 }, vol: { name: 'Volatile', desc: 'Mines everywhere', bounty: 1.3 },
  };

  // ---- Galaxy: hexagon of radius 4 (61 sectors). Axial coordinates. ----
  G.DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const A = 'Va Or Kel Thu Sae Mir Dra Ny Ael Bor Cyr Eos Fen Ghal Ish Jor Lun Nex Oph Pyr Qua Rho Syl Tau Ul Vex Wyn Xan Yr Zeph'.split(' ');
  const B = 'ra lis don thos vane mar rix len dara nis tor ya quor sel phon gan vi bras ka mund'.split(' ');
  const C = { belt: ['Scree', 'Belt', 'Rubble', 'Shoal'], reef: ['Reef', 'Facets', 'Lattice', 'Prism'], storm: ['Tempest', 'Squall', 'Array', 'Surge'], grave: ['Wrecks', 'Veil', 'Rest', 'Hulks'], forge: ['Forge', 'Crucible', 'Corona', 'Furnace'], rift: ['Rift', 'Hollow', 'Maw', 'Abyss'] };
  const PACE = [[0, 1.02, 1.14, 1.2, 1.26], [0, 1.22, 1.48, 1.56, 1.66], [0, 1.4, 1.74, 1.82, 1.9]]; // speeds for 1, 2 and 3 stars in each ring, as multiples of a stock ship's cruise
  G.SECT = {}; const used = {};
  G.RADIUS = 4;
  for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); if (ring > 4) continue;
    const key = q + ',' + r, x = Math.sqrt(3) * (q + r / 2), y = 1.5 * r, rn = G.rng(G.hash(q + 50, r + 50, 7));
    const s = { key, q, r, ring, x, y, seed: G.hash(q + 9, r + 9, 77), nb: G.DIRS.map(d => (q + d[0]) + ',' + (r + d[1])), mods: [] };
    if (!ring) Object.assign(s, { home: true, biome: G.HOME, name: 'Haven Station' });
    else {
      s.biome = G.BIOMES[((Math.round((Math.atan2(y, x) + .02) / (G.TAU / 6)) % 6) + 6) % 6];
      do s.name = rn.pick(A) + rn.pick(B) + ' ' + rn.pick(C[s.biome.id]); while (used[s.name]); used[s.name] = 1;
      s.beacon = ring === 4 && (!q || !r || !(q + r));
      if (ring > 1 && (s.beacon || rn.chance(.38))) s.mods.push(rn.weighted({ rush: 3, hyper: 2, dense: 2, dark: ring > 2 ? 2 : 0, rich: 3, vol: s.biome.id === 'grave' ? 3 : 1 }));
      const has = m => s.mods.includes(m);
      s.len = [0, 1450, 1800, 2200, 2700][ring] + (s.beacon ? 300 : 0);
      s.speedK = (1 + .06 * (ring - 1)) * (has('hyper') ? 1.22 : 1);
      s.threat = Math.min(5, ring + (has('dense') || has('dark') || has('vol') || has('hyper') ? 1 : 0));
      s.bounty = Math.round([0, 1200, 2500, 4500, 8000][ring] * s.mods.reduce((a, m) => a * G.MODS[m].bounty, s.beacon ? 1.6 : 1) / 10) * 10;
      s.par = [0, ...PACE.map(p => s.len / (36 * s.speedK * p[ring]))];
    }
    G.SECT[key] = s;
  }
  G.SECTORS = Object.values(G.SECT);
  for (const s of G.SECTORS) s.nb = s.nb.filter(k => G.SECT[k]);
  G.TOTAL = G.SECTORS.length - 1;
  G.charted = k => k === '0,0' || !!G.save.sectors[k];
  G.reachable = k => !G.charted(k) && G.SECT[k].nb.some(G.charted);
  G.nCharted = () => Object.keys(G.save.sectors).length;
  G.nStars = () => Object.values(G.save.sectors).reduce((a, s) => a + s.stars, 0);
  // What has ever been reached, for unlocks: an Ascension (ascend.js) restarts the chart but takes nothing away.
  G.nEver = () => G.save.asc.n ? G.TOTAL : G.nCharted();
  G.nStarsEver = () => Math.max(G.nStars(), G.save.asc.stars);
  // Star rating -> bounty multiplier (0 stars pays haul only).
  G.MULT = [0, 1.25, 1.5, 2];

  // ---- Upgrades ----
  const pct = n => l => '+' + l * n + '%';
  G.UPS = [
    { id: 'thrust', name: 'Thrusters', ico: 'thrust', desc: 'Cruise speed', max: 8, base: 70, ore: 0, val: pct(4) },
    { id: 'boost', name: 'Boost Cells', ico: 'bolt', desc: 'Boost reserve', max: 8, base: 60, ore: 0, val: pct(14) },
    { id: 'handling', name: 'Gyros', ico: 'handling', desc: 'Steering response', max: 5, base: 55, ore: 8, val: pct(10) },
    { id: 'hull', name: 'Reserve Hulls', ico: 'hull', desc: 'Shield charges per extra life', max: 4, base: 160, g: 2, ore: 30, val: l => l },
    { id: 'shield', name: 'Aegis Shield', ico: 'shield', desc: 'Charges / recharge', max: 5, base: 130, g: 1.8, ore: 20, val: l => l ? [0, 1, 1, 2, 2, 3][l] + ' / ' + [0, 26, 19, 19, 15, 12][l] + 's' : 'none' },
    { id: 'damage', name: 'Ordnance', ico: 'damage', desc: 'Weapon damage', max: 10, base: 60, g: 1.58, ore: 10, val: pct(22) },
    { id: 'rate', name: 'Cyclers', ico: 'rate', desc: 'Rate of fire', max: 8, base: 65, ore: 10, val: pct(9) },
    { id: 'barrels', name: 'Hardpoints', ico: 'barrels', desc: 'Extra projectiles', max: 4, base: 180, g: 2.1, ore: 25, val: l => '+' + l },
    { id: 'mining', name: 'Mining Rig', ico: 'pick', desc: 'Ore and gems per rock', max: 8, base: 60, ore: 12, val: pct(12) },
    { id: 'magnet', name: 'Tractor Beam', ico: 'magnet', desc: 'Pickup radius', max: 6, base: 50, ore: 6, val: pct(30) },
    { id: 'scan', name: 'Prospector', ico: 'scan', desc: 'Rare gems and power-ups', max: 6, base: 80, ore: 12, val: pct(16) },
    { id: 'cap', name: 'Capacitors', ico: 'cap', desc: 'Power-up duration', max: 5, base: 75, ore: 10, val: pct(16) },
  ];
  G.upCost = (u, l) => { const at = Math.ceil(u.max / 2), n5 = v => Math.round(v / 5) * 5; return { dust: n5(u.base * 10 * (u.g || 1.68) ** l), ore: u.ore ? n5(u.ore * 1.42 ** l + 2) : 0, cores: l >= at ? l - at + 1 : 0 }; };
  // A challenge is flown in the ship its score was set in (share.js). While one is on, that ship answers for the player's own.
  G.kit = () => (G.run && G.run.kit) || null;
  G.lvl = id => { const k = G.kit(); return (k ? k.up[id] : G.save.up[id]) || 0; };
  G.canBuy = u => { const l = G.lvl(u.id); if (l >= u.max) return false; return G.canPay(G.upCost(u, l)); };
  // ---- Ships ----
  // x: flight-stat multipliers, p: additions, t: trait values. eng: engine x, y, z, radius (both sides unless x is 0). hp: weapon mount x, y, z, scale. tip: wingtip.
  G.SHIPS = {
    wayfarer: { name: 'Wayfarer', cls: 'Explorer', trait: 'A steady all-rounder with no weak points.', need: 0, cost: {}, eng: [[.6, .07, 1.62, .25]], hp: [1.12, -.14, .1, .95], tip: [2.15, .2, 1.4] },
    starling: { name: 'Starling', cls: 'Racer', trait: 'Close calls refill twice the boost. Slim hull, harder to hit.', need: 3, cost: { dust: 4000, ore: 25 }, x: { speed: 1.12, lat: 1.15, resp: 1.2, boostRegen: 1.2, mining: .85 }, p: { guard: -1 }, t: { nearK: 2, rad: .5 }, eng: [[0, .08, 1.8, .37]], hp: [.72, -.12, .25, .85], tip: [1.62, 0, .3] },
    drillhorn: { name: 'Drillhorn', cls: 'Miner', trait: 'The drill smashes small rocks on contact, unharmed.', need: 7, cost: { dust: 9000, ore: 120 }, x: { mining: 1.45, magnet: 1.4, speed: .95, lat: .92 }, t: { drill: 1, rad: .66 }, eng: [[.36, .04, 1.5, .24], [1.02, -.06, 1.38, .2]], hp: [.72, -.3, -.2, .95], tip: [1.36, 0, 1] },
    stinger: { name: 'Stinger', cls: 'Gunship', trait: 'Carries one extra barrel and cycles faster.', need: 12, cost: { dust: 18000, ore: 220, cores: 2 }, x: { rate: 1.18, dmg: 1.12, boostMax: .85 }, p: { barrels: 1 }, eng: [[.4, .3, 1.28, .19]], hp: [.56, 0, -.35, .95], tip: [1.86, -.1, .5] },
    manta: { name: 'Manta', cls: 'Glider', trait: 'Glides on boost, burning a third less.', need: 18, cost: { dust: 32000, ore: 320, cores: 4 }, x: { boostMax: 1.35, lat: 1.14, magnet: 1.3, speed: 1.04, dmg: .92 }, t: { drain: .67, rad: .6 }, eng: [[.3, .02, 1.32, .2]], hp: [.86, -.16, -.2, .9], tip: [2.25, .45, 1.4] },
    bulwark: { name: 'Bulwark', cls: 'Heavy', trait: 'Each extra life brings two shield charges. One more is built in.', need: 25, cost: { dust: 50000, ore: 500, cores: 6 }, x: { speed: .96, lat: .88, resp: .9, dmg: 1.1 }, p: { guard: 2, shield: 1 }, t: { rad: .72 }, eng: [[.36, .1, 1.68, .27], [1.14, -.02, 1.52, .23]], hp: [.7, -.34, -.5, 1.1], tip: [1.6, .1, 1.1] },
    aureole: { name: 'Aureole', cls: 'Warden', trait: 'Two shield charges. A broken charge blasts everything close.', need: 35, cost: { dust: 80000, ore: 700, cores: 9 }, x: { shieldT: .8, magnet: 1.2 }, p: { shield: 2 }, t: { burst: 24 }, eng: [[0, .02, 1.72, .25]], hp: [.36, -.16, -.6, .85], tip: [1.5, 0, .5] },
    zenith: { name: 'Zenith', cls: 'Flagship', trait: 'Starts every expedition with a power-up running.', need: 48, cost: { dust: 140000, ore: 1000, cores: 15 }, x: { speed: 1.1, lat: 1.1, dmg: 1.2, mining: 1.25, boostMax: 1.2, magnet: 1.2, dur: 1.25 }, p: { guard: 1, shield: 1 }, t: { head: 1 }, eng: [[.5, .08, 1.74, .25], [.95, .05, 1.42, .16]], hp: [.98, -.1, .2, .95], tip: [2.1, -.1, -1.4] },
  };
  G.owns = id => id === 'wayfarer' || !!G.save.own[id];
  G.shipId = () => { const k = G.kit(); return k ? k.ship : G.SHIPS[G.save.ship] && G.owns(G.save.ship) ? G.save.ship : 'wayfarer'; };
  G.canPay = k => G.save.dust >= (k.dust || 0) && G.save.ore >= (k.ore || 0) && G.save.cores >= (k.cores || 0);
  G.canBuyShip = id => !G.owns(id) && G.nEver() >= G.SHIPS[id].need && G.canPay(G.SHIPS[id].cost);
  G.calcStats = (id = G.shipId()) => {
    const L = G.lvl, s = L('shield'), S = G.SHIPS[id];
    const o = {
      speed: 36 * (1 + .04 * L('thrust')), boostMax: 100 * (1 + .14 * L('boost')), boostRegen: 9.5 * (1 + .09 * L('boost')), lat: 25 * (1 + .1 * L('handling')), resp: 11 * (1 + .12 * L('handling')),
      guard: L('hull'), /* shield charges an extra life arrives with */ shield: [0, 1, 1, 2, 2, 3][s], shieldT: [26, 26, 19, 19, 15, 12][s], dmg: 1 + .22 * L('damage'), rate: 1 + .09 * L('rate'), barrels: L('barrels'), mining: 1 + .12 * L('mining'), magnet: 3.3 * (1 + .3 * L('magnet')), luck: .16 * L('scan'), dur: 1 + .16 * L('cap'),
      rad: .62, nearK: 1, drain: 1, drill: 0, burst: 0, head: 0, prog: Math.min(1, (G.kit() || { n: G.nEver() }).n / 35), fit: G.UPS.reduce((a, u) => a + L(u.id) / u.max, 0) / G.UPS.length, /* how full the chart and the ship are */
    };
    for (const k in S.x) o[k] *= S.x[k]; for (const k in S.p) o[k] += S.p[k]; o.guard = Math.max(0, o.guard); return Object.assign(o, S.t);
  };

  // How dangerous space is, 0 to 1: more the further out, everywhere as the chart fills, and for a ship with nothing left to fit. Denser and faster, with rocks that cannot be shot and rocks that sweep across.
  G.HARD = 1; // 1 is standard, 0 takes the edge off everything
  G.danger = (ring, st) => Math.min(1, .1 + (ring - 1) * .11 + st.prog * .4 + st.fit ** 3 * .16 + .05 * Math.min(3, G.save.asc.n)) * G.HARD; // each Ascension makes the galaxy a little tougher, up to three

  // Times for 1, 2 and 3 stars. Of what a faster ship gains, half is asked of its pilot.
  G.pace = (s, st = G.calcStats()) => s.par.map(t => t * Math.sqrt(36 / st.speed));

  // ---- Extra lives ----
  // A flight has one life: crash without another and the level starts again. An extra life takes over by itself, and the flight goes on from there. Bought with Stardust, or earned by sharing (share.js).
  G.lifeCost = () => 10000;
  G.canLife = () => G.save.dust >= G.lifeCost();

  // ---- Weapons and power-ups: unlocked by milestones ----
  G.WEAPONS = {
    pulse: { name: 'Pulse Cannon', ico: 'pulse', desc: 'Reliable rapid bolts.', col: c('#7df9ff'), need: 0, every: .16, dmg: 1 },
    scatter: { name: 'Scatter Array', ico: 'scatter', desc: 'Wide close-range burst.', col: c('#ffb13d'), need: 5, every: .32, dmg: .8 },
    lance: { name: 'Rail Lance', ico: 'lance', desc: 'Piercing heavy slug.', col: c('#ff5d8f'), need: 13, every: .5, dmg: 4 },
    seeker: { name: 'Seeker Swarm', ico: 'seeker', desc: 'Homing missiles with blast.', col: c('#b6ff5c'), need: 24, every: .42, dmg: 2.4 },
    arc: { name: 'Arc Coil', ico: 'arc', desc: 'Chain lightning. Never misses.', col: c('#c58bff'), need: 38, every: .2, dmg: 1.15 },
  };
  G.POWER = {
    magnet: { name: 'Tractor Surge', ico: 'magnet', col: c('#ffd166'), dur: 9, need: 0, w: 3, desc: 'Pulls in gems from far around.' },
    over: { name: 'Overdrive', ico: 'rate', col: c('#7df9ff'), dur: 8, need: 0, w: 3, desc: 'Fires twice as fast, with one more barrel.' },
    shield: { name: 'Shield Cell', ico: 'shield', col: c('#5cc8ff'), dur: 0, need: 0, w: 2, desc: 'Adds a shield charge, up to five.' },
    nova: { name: 'Nova Burst', ico: 'nova', col: c('#ff5d73'), dur: 0, need: 3, w: 2, desc: 'Destroys everything in sight.' },
    prism: { name: 'Prism Lens', ico: 'prism', col: c('#e58bff'), dur: 10, need: 7, w: 2, desc: 'Doubles what gems are worth.' },
    comet: { name: 'Comet Form', ico: 'comet', col: c('#ff9138'), dur: 5, need: 11, w: 1.5, desc: 'Nothing can hurt you. Ram everything.' },
    chrono: { name: 'Chrono Field', ico: 'chrono', col: c('#9dffce'), dur: 5, need: 17, w: 1.5, desc: 'Slows the flight and the clock, not your steering.' },
    hull: { name: 'Hull Patch', ico: 'hull', col: c('#ff6bb3'), dur: 0, need: 21, w: .6, desc: 'Adds two shield charges, up to five.' },
  };
  const region = id => () => G.SECTORS.every(s => s.biome.id !== id || G.charted(s.key));

  // ---- Camos: pattern + colours (base, trim, two more) + engine glow, each earned by a feat ----
  const stat = k => () => Math.floor(G.save.stats[k] || 0), ups = () => Object.values(G.save.up).reduce((a, b) => a + b, 0), pals = () => G.save.share.friends.length, threes = () => Object.values(G.save.sectors).filter(s => s.stars === 3).length;
  const own = id => G.SECTORS.filter(s => s.biome.id === id), reg = id => ['Chart all of ' + G.BIOMES.find(b => b.id === id).name, () => own(id).filter(s => G.charted(s.key)).length, own(id).length];
  const cam = (set, name, pat, cols, glow, need, o = {}) => ({ set, name, pat, c: cs(...cols), hull: c(cols[0]), glow: c(glow), how: need ? need[0] : 'Standard issue', prog: () => need ? [Math.min(need[1](), need[2]), need[2]] : [1, 1], k: 1, metal: .08, rough: .46, panel: 1, coat: .55, ...o });
  G.CAMO = {
    ember: cam('Paint', 'Ember', 'solid', ['#c3bdd2', '#ff7a3c', '#8a84a0', '#ffffff'], '#ff7a3c'),
    slate: cam('Paint', 'Slate', 'solid', ['#39404f', '#46cfff', '#222833', '#ffffff'], '#46cfff', ['Chart 2 sectors', () => G.nEver(), 2]),
    crimson: cam('Paint', 'Crimson', 'solid', ['#9c1526', '#eadfce', '#5a0c16', '#ffffff'], '#ff5d73', ['Fly 4 expeditions', stat('runs'), 4]),
    cobalt: cam('Paint', 'Cobalt', 'solid', ['#1c4ab0', '#ffd166', '#0e2a6c', '#ffffff'], '#ffd166', ['Chart 5 sectors', () => G.nEver(), 5]),
    rose: cam('Paint', 'Rosewing', 'solid', ['#d98aae', '#4c235e', '#a85f86', '#ffffff'], '#ff8ad0', ['Earn 10 stars', () => G.nStarsEver(), 10]),
    mint: cam('Paint', 'Aurora', 'solid', ['#a8e6d2', '#1fae86', '#6fc0aa', '#ffffff'], '#3cffb0', ['Earn 15 stars', () => G.nStarsEver(), 15]),
    thicket: cam('Camo', 'Thicket', 'blobs', ['#4c5a34', '#26301d', '#7d6c45', '#12160c'], '#b6ff5c', ['Break 100 rocks', stat('rocks'), 100], { coat: .12, rough: .7 }),
    dune: cam('Camo', 'Dune', 'blobs', ['#c0a070', '#8a6a44', '#e0cda0', '#5c4632'], '#ffb054', ['Fly 10 expeditions', stat('runs'), 10], { coat: .12, rough: .7, k: .85 }),
    whiteout: cam('Camo', 'Whiteout', 'blobs', ['#d9e0ea', '#97a6b8', '#f4f7fb', '#5f7086'], '#7df9ff', ['Chart 8 sectors', () => G.nEver(), 8], { coat: .25, rough: .6 }),
    pixel: cam('Camo', 'Pixel Drift', 'digital', ['#566880', '#29323f', '#8ea3ba', '#12171f'], '#46cfff', ['Break 400 rocks', stat('rocks'), 400], { coat: .2, rough: .6 }),
    splinter: cam('Camo', 'Splinter', 'splinter', ['#6d747d', '#2a2e35', '#bcc2ca', '#454f5c'], '#ff5d73', ['Finish 4 runs without dying', stat('clean'), 4], { coat: .25, rough: .55 }),
    tiger: cam('Camo', 'Tigerline', 'tiger', ['#f0821c', '#15100d', '#ffe2b4', '#15100d'], '#ffb13d', ['Reach a 75 chain', stat('chain'), 75]),
    dazzle: cam('Camo', 'Dazzle', 'dazzle', ['#f2f2f4', '#0e0f14', '#ffffff', '#0e0f14'], '#ffffff', ['Make 50 close calls', stat('near'), 50]),
    speed: cam('Camo', 'Speedline', 'speed', ['#e6e7ee', '#d01f2c', '#1d2129', '#9aa2b0'], '#ff3b52', ['Earn 3 stars in 6 sectors', threes, 6], { coat: .9, rough: .3, panel: .6 }),
    hazard: cam('Camo', 'Hazard', 'hazard', ['#f2b414', '#15130f', '#83858a', '#15130f'], '#ffd166', ['Die 10 times', stat('lost'), 10], { coat: .1, rough: .65 }),
    rosette: cam('Camo', 'Rosette', 'rosette', ['#d8a055', '#94601f', '#1c110a', '#f0dcae'], '#ffd166', ['Collect 1,500 gems', stat('gems'), 1500], { coat: .3 }),
    hotrod: cam('Camo', 'Hotrod', 'flames', ['#121014', '#b3161a', '#ff7a14', '#ffdf5c'], '#ff7a1f', ['Boost for 300 seconds', stat('boost'), 300], { coat: 1, rough: .28, panel: .5 }),
    honey: cam('Camo', 'Honeycomb', 'honey', ['#e09a18', '#6c400a', '#b87410', '#ffe9a0'], '#ffd166', ['Chart 16 sectors', () => G.nEver(), 16], { coat: .7, rough: .35, panel: .4 }),
    carbon: cam('Camo', 'Carbon', 'carbon', ['#2c3138', '#9db4c8', '#14171c', '#ffffff'], '#9db4c8', ['Install 15 upgrades', ups, 15], { coat: 1, panel: .5 }),
    contour: cam('Camo', 'Contour', 'contour', ['#0b2627', '#3cffb0', '#123a3a', '#ffffff'], '#3cffb0', ['Fly 60,000 m', stat('dist'), 60000], { panel: .6 }),
    drake: cam('Camo', 'Drake', 'scales', ['#2a8a58', '#08201a', '#9dffce', '#ffffff'], '#5cff8a', ['Break 1,500 rocks', stat('rocks'), 1500], { coat: .7, panel: .25 }),
    circuit: cam('Cosmic', 'Circuit', 'circuit', ['#06140f', '#c98a3a', '#7dffcf', '#ffffff'], '#7dffcf', ['Install 40 upgrades', ups, 40], { panel: .5 }),
    glitch: cam('Cosmic', 'Glitch', 'glitch', ['#0a0a12', '#ff2a6d', '#05d9e8', '#f9f871'], '#05d9e8', ['Reach a 230 chain', stat('chain'), 230], { panel: .5 }),
    oil: cam('Cosmic', 'Oilslick', 'irid', ['#1a1428', '#3a2a5c', '#ffffff', '#ffffff'], '#c58bff', ['Collect 30 Sunstones', stat('suns'), 30], { coat: 1, panel: .5 }),
    deep: cam('Cosmic', 'Deep Field', 'galaxy', ['#04050d', '#3626a0', '#c04fd0', '#7fb8ff'], '#b07bff', ['Chart 30 sectors', () => G.nEver(), 30], { coat: .8, panel: .35 }),
    cinder: cam('Region', 'Cinder', 'magma', ['#2a1a14', '#ff5a14', '#ffd070', '#ffb054'], '#ffb054', reg('belt'), { coat: 0, panel: .6 }),
    prism: cam('Region', 'Prismatic', 'facet', ['#7a4ae0', '#ff8af0', '#ffffff', '#8ff0ff'], '#ff8af0', reg('reef'), { coat: 1, panel: 0 }),
    ion: cam('Region', 'Ionised', 'storm', ['#0a1e40', '#6fd8ff', '#1c5cae', '#dff4ff'], '#46cfff', reg('storm'), { coat: .8, panel: .5 }),
    wreck: cam('Region', 'Salvage', 'patch', ['#6f7a52', '#a9802c', '#4a5440', '#8a8f86'], '#a9e34b', reg('grave'), { coat: 0, panel: .3 }),
    solar: cam('Region', 'Solaris', 'plasma', ['#2c0604', '#d8200a', '#ff8a1a', '#fff0a0'], '#ff5a3c', reg('forge'), { coat: .6, panel: .4 }),
    hollow: cam('Region', 'Hollow', 'galaxy', ['#06020c', '#7a1070', '#ff4fc3', '#b06cff'], '#ff4fc3', reg('rift'), { coat: .8, panel: .35 }),
    gold: cam('Mastery', 'Gilded', 'solid', ['#ffb52c', '#fff0c0', '#b87a14', '#ffffff'], '#ffe9a8', ['Earn 60 stars', () => G.nStarsEver(), 60], { metal: 1, rough: .2, coat: .6 }),
    mirror: cam('Mastery', 'Mirror', 'solid', ['#e9eef6', '#9fb4cc', '#ffffff', '#ffffff'], '#dff4ff', ['Earn 100 stars', () => G.nStarsEver(), 100], { metal: 1, rough: .05, coat: .2 }),
    brilliant: cam('Mastery', 'Brilliant', 'facet', ['#bfe6ff', '#86a8ff', '#ffffff', '#ffffff'], '#cfeaff', ['Earn 140 stars', () => G.nStarsEver(), 140], { coat: 1, panel: 0 }),
    nova: cam('Mastery', 'Supernova', 'nova', ['#4a2408', '#c8741c', '#ffc45c', '#fff2d8'], '#fff6c8', ['Chart the whole galaxy', () => G.nEver(), G.TOTAL], { coat: 1, panel: .3 }),
  };
  Object.assign(G.CAMO, {
    herald: cam('Shared', 'Herald', 'signal', ['#1a1442', '#7df9ff', '#0c0a22', '#ffffff'], '#7df9ff', ['Have a friend join you', pals, 1], { panel: .5 }),
    confetti: cam('Shared', 'Confetti', 'confetti', ['#f1eef8', '#8a5cff', '#ffffff', '#ffffff'], '#ff8ad0', ['Have 2 friends join you', pals, 2], { coat: .8, rough: .35, panel: .4 }),
    neon: cam('Shared', 'Neon Grid', 'grid', ['#0a0618', '#ff3fb4', '#46cfff', '#ffffff'], '#ff5dd0', ['Have 4 friends join you', pals, 4], { coat: .8, panel: 0 }),
    starmap: cam('Shared', 'Starmap', 'starmap', ['#060a1e', '#8fb8ff', '#ffffff', '#2a1c6c'], '#bcd4ff', ['Have 6 friends join you', pals, 6], { coat: .8, panel: .3 }),
    spectrum: cam('Shared', 'Spectrum', 'spectrum', ['#14101e', '#ffffff', '#ffffff', '#ffffff'], '#e6d8ff', ['Have 8 friends join you', pals, 8], { coat: 1, panel: .25 }),
    wingmate: cam('Shared', 'Wingmate', 'chevron', ['#12344a', '#ffd166', '#fff0c0', '#0a2030'], '#ffd166', ['Join by a friend\'s link, or have one join by yours', () => pals() + (G.save.share.from && G.save.share.gift ? 1 : 0), 1]),
    envoy: cam('Shared', 'Envoy', 'marble', ['#eceae4', '#ffbe3c', '#ffffff', '#ffffff'], '#ffe08a', ['Have 10 friends join you', pals, 10], { rough: .25, coat: 1, panel: .35 }),
  });
  // Prizes of the weekly event (event.js), one a week in turn, and of Ascension (ascend.js). Kept last: a challenge link names a camo by its place in this list.
  const evc = id => ['Weekly event prize. Win the event in a week it is offered', () => G.save.evt.got[id] ? 1 : 0, 1];
  Object.assign(G.CAMO, {
    vortex: cam('Event', 'Vortex', 'storm', ['#140a2e', '#ff7a3c', '#3a1c6c', '#ffd166'], '#ff9a3c', evc('vortex'), { coat: .8, panel: .5 }),
    solstice: cam('Event', 'Solstice', 'nova', ['#3a1a04', '#ffd166', '#fff0c0', '#ff7a3c'], '#ffe08a', evc('solstice'), { coat: 1, panel: .3 }),
    riptide: cam('Event', 'Riptide', 'contour', ['#041c2c', '#46cfff', '#0a3a56', '#dff4ff'], '#46cfff', evc('riptide'), { panel: .6 }),
    polaris: cam('Event', 'Polaris', 'facet', ['#dfe8ff', '#7d8cff', '#ffffff', '#b0c4ff'], '#cfd8ff', evc('polaris'), { coat: 1, panel: 0 }),
    bloom: cam('Event', 'Nebula Bloom', 'galaxy', ['#10061a', '#ff5db0', '#7a2cff', '#ffd1f0'], '#ff8ad0', evc('bloom'), { coat: .8, panel: .35 }),
    static: cam('Event', 'Static', 'glitch', ['#101014', '#7dffcf', '#ff3fb4', '#ffffff'], '#7dffcf', evc('static'), { panel: .5 }),
    ascendant: cam('Prestige', 'Ascendant', 'irid', ['#1a1206', '#ffd166', '#fff6d8', '#ffb52c'], '#fff0b0', ['Ascend once', () => G.save.asc.n, 1], { metal: 1, rough: .2, coat: 1, panel: .5 }),
    paragon: cam('Prestige', 'Paragon', 'starmap', ['#05040e', '#ffd166', '#ffffff', '#7a5cff'], '#ffe9a8', ['Ascend three times', () => G.save.asc.n, 3], { coat: 1, panel: .3 }),
  });
  // ---- Raiders. d: how far ahead they hold, lat: sideways speed, amp/sp: weave, cool: seconds between attacks, siege: hex shield drained per second, gems: [count, tier] ----
  const foe = (name, pat, cols, glow, o) => cam('Raider', name, pat, cols, glow, null, { coat: .5, rough: .42, ...o });
  G.FOES = {
    dart: { name: 'Dart', mesh: 'e_dart', camo: foe('Dart', 'splinter', ['#4a2a30', '#b3182c', '#1c1418', '#74303a'], '#ff4a3a'), hp: 14, r: 2.3, s: 2, d: [21, 26], lat: 16, amp: 5.5, sp: 1.35, cool: [1.05, 1.6], atk: ['bolt', 'trip', 'twin'], siege: .0037, gems: [2, 1], ore: 2 },
    fang: { name: 'Fang', mesh: 'e_fang', camo: foe('Fang', 'tiger', ['#7a1c22', '#170c0e', '#b8404a', '#170c0e'], '#ff8a2e'), hp: 27, r: 2.8, s: 2.15, d: [24, 29], lat: 10, amp: 4, sp: .85, cool: [1.6, 2.2], atk: ['fan', 'twin', 'fan'], siege: .0048, gems: [3, 1], ore: 3 },
    lance: { name: 'Lance', mesh: 'e_lance', camo: foe('Lance', 'speed', ['#2a2f3a', '#ff3b52', '#14171d', '#59606e'], '#ff5dd0'), hp: 21, r: 2.3, s: 2.1, d: [31, 35], lat: 8, amp: 7, sp: .55, cool: [2, 2.7], atk: ['beam', 'beam', 'twin'], siege: .0048, gems: [2, 2], ore: 3 },
    maul: { name: 'Maul', mesh: 'e_maul', camo: foe('Maul', 'hazard', ['#8f3416', '#15100f', '#4a3a38', '#15100f'], '#ffb13d'), hp: 66, r: 4, s: 2.6, d: [28, 32], lat: 6, amp: 3, sp: .5, cool: [1.7, 2.3], atk: ['wide', 'mine', 'orbs'], siege: .0078, gems: [6, 2], ore: 8 },
  };
  // Formidable ships: beaten, they leave and attack again later, tougher each time.
  G.ACES = {
    wasp: { name: 'Ash Wasp', mesh: 'e_ace', camo: foe('Ash Wasp', 'tiger', ['#e8b21a', '#14100c', '#fff0a8', '#14100c'], '#ffd12e'), hp: 118, r: 3.6, s: 2.7, d: [23, 27], lat: 19, amp: 8, sp: 1.4, cool: [1.1, 1.6], atk: ['burst', 'twin', 'seek', 'burst'], siege: .0078, gems: [8, 2], ore: 12 },
    grinder: { name: 'Old Grinder', mesh: 'e_maul', camo: foe('Old Grinder', 'magma', ['#2a1a14', '#ff5a14', '#ffd070', '#ffb054'], '#ff7a1f', { coat: 0, panel: .6 }), hp: 170, r: 4.6, s: 3.2, d: [27, 31], lat: 7, amp: 4, sp: .55, cool: [1.4, 1.9], atk: ['wide', 'mine', 'orbs', 'wide'], siege: .0096, gems: [8, 2], ore: 16 },
    eclipse: { name: 'Madam Eclipse', mesh: 'e_ace', camo: foe('Madam Eclipse', 'galaxy', ['#07040f', '#4a1c9c', '#b06cff', '#ff8af0'], '#b06cff', { coat: .8, panel: .35 }), hp: 140, r: 3.7, s: 2.75, d: [25, 29], lat: 14, amp: 7, sp: 1, cool: [1.3, 1.8], atk: ['spiral', 'beam', 'orbs', 'rake'], siege: .0087, gems: [8, 2], ore: 12 },
    comet: { name: 'Pale Comet', mesh: 'e_lance', camo: foe('Pale Comet', 'facet', ['#cfe8ff', '#6fa8ff', '#ffffff', '#ffffff'], '#8fe6ff', { coat: 1, panel: 0 }), hp: 130, r: 3.4, s: 3, d: [30, 34], lat: 13, amp: 8, sp: .9, cool: [1.3, 1.8], atk: ['rake', 'burst', 'beam', 'beam'], siege: .0087, gems: [8, 2], ore: 12 },
    undertow: { name: 'The Undertow', mesh: 'e_fang', camo: foe('The Undertow', 'scales', ['#0f3a38', '#041412', '#3cffb0', '#9dffce'], '#3cffb0', { coat: .7, panel: .25 }), hp: 152, r: 4, s: 3.1, d: [25, 29], lat: 11, amp: 6, sp: .8, cool: [1.3, 1.8], atk: ['seek', 'spiral', 'wide', 'seek'], siege: .0096, gems: [8, 2], ore: 14 },
  };
  G.camoHas = id => { if (G.save.asc.camos.includes(id)) return true; const [a, b] = G.CAMO[id].prog(); return a >= b; }; // kept through an Ascension
  G.camo = () => { const k = G.kit(); return G.CAMO[k ? k.camo : G.save.livery] || G.CAMO.ember; };
  G.weapon = () => { const k = G.kit(); return k ? k.weapon : G.save.weapon; };
  G.has = (tbl, id) => { const k = G.kit(); return (k ? k.n : G.nEver()) >= tbl[id].need; };

  // Snapshot of everything unlockable; diffing two snapshots drives the results "unlocked" reveal.
  G.snapshot = () => {
    const o = {};
    for (const [k, w] of Object.entries(G.WEAPONS)) if (G.has(G.WEAPONS, k)) o['w:' + k] = { kind: 'New weapon', title: w.name, sub: w.desc + ' Fit it in the Garage.', ico: w.ico, col: w.col.css };
    for (const [k, p] of Object.entries(G.POWER)) if (G.has(G.POWER, k)) o['p:' + k] = { kind: 'New power-up', title: p.name, sub: p.desc, ico: p.ico, col: p.col.css };
    for (const [k, h] of Object.entries(G.SHIPS)) if (h.need && G.nEver() >= h.need) o['h:' + k] = { kind: 'New ship', title: h.name, sub: h.cls + '. Now for sale in the Garage.', ico: 'thrust', col: '#7df9ff', ship: k, camo: 'ember' };
    for (const [k, l] of Object.entries(G.CAMO)) if (G.camoHas(k)) o['l:' + k] = { kind: 'New camo', title: l.name, sub: l.how, ico: 'paint', col: l.glow.css, ship: G.shipId(), camo: k };
    for (const b of G.BIOMES) if (region(b.id)()) o['r:' + b.id] = { kind: 'Region complete', title: b.name, sub: 'Every sector charted.', ico: 'map', col: b.acc };
    for (const s of G.SECTORS) if (G.reachable(s.key)) o['s:' + s.key] = { kind: 'Sector in range', title: s.name, sub: s.biome.name + (s.mods.length ? ' · ' + G.MODS[s.mods[0]].name : ''), ico: s.beacon ? 'beacon' : 'hexo', col: s.biome.acc, sector: true };
    return o;
  };
  G.GEMS = [{ name: 'Shard', v: 4, col: c('#4fe3ff') }, { name: 'Verdite', v: 12, col: c('#5cff8a') }, { name: 'Amaranth', v: 32, col: c('#ff4fb0') }, { name: 'Sunstone', v: 100, col: c('#ffc93d') }];
})();
