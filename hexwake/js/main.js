'use strict';
// State machine, input, main loop.
G.input = { axis: 0, boost: false, mode: 'key', px: 0, dx: 0 };
G.main = (() => {
  const ui = G.ui, fx = G.fx, inp = G.input, $ = G.$, post = G.gl.post;
  let state = 'title', paused = false, res = null, last = 0, fadeT = 0, fadeFn = null, fadeD = 0, demoI = 0, setFrom = null, bayFrom = 'map', vBack = 'map', fell = 0, owed = null;

  function fade(fn) { if (fadeD) return; fadeFn = fn; fadeD = 1; }
  function demoNext() { const b = G.SECTORS.filter(s => !s.home && s.ring === 3 && !s.mods.length); G.run.start(b[(demoI = demoI + 7) % b.length], { demo: true }); }
  const green = () => !G.nCharted() && !G.save.tut, dared = () => green() ? null : G.share.fresh; // a pilot who has not flown yet | a challenge that came with the link, to be flown at once
  function title() { state = 'title'; const q = G.share.hello(), h = q || G.daily.hello(); $('t-ch').textContent = h; $('t-ch').hidden = !h; $('t-ch').classList.toggle('day', !q); demoI = Math.floor(Math.random() * 20); demoNext(); ui.show('title'); const gift = G.share.gifted(); $('t-go').textContent = G.isTouch && gift ? 'Open your crate' : (G.isTouch ? 'Tap to ' : 'Press Space to ') + (gift ? 'open your crate' : dared() ? 'race' : 'fly'); }
  function toMap(key, rev) { state = 'map'; G.run.stop(); ui.launching(false); ui.show('map'); ui.mapBar(); G.map.enter(key); if (rev) G.map.reveal(key, rev, () => { if (!res.find) G.map.select(rev.find(G.map.open) || G.map.next()); if (G.nCharted() === G.TOTAL) galaxyDone(); else arrive(); }, res.from, res.find && G.save.at !== key ? G.save.at : ''); else setTimeout(arrive, 700); document.body.classList.remove('run'); if (document.activeElement) document.activeElement.blur(); }
  // The chart has settled: crates first, then new treasure, a raid alarm, today's signal, and anything else waiting to be said.
  function arrive() {
    if (state !== 'map' || !ui.is('map') || G.map.busy) return; if (fadeD) return void setTimeout(arrive, 250); if (G.save.share.open.length) return G.share.deliver(); G.daily.tick(); G.map.glints(); const m = G.raid.news(), d = G.save.daily; if (!m) {
      if (G.daily.at(G.map.at) && G.map.find()) return; const k = G.daily.news(); if (!k) return G.share.deliver(); return G.map.ping(k, () => { ui.mapBar(); ui.sector(G.SECT[G.map.sel]); if (d.met) return setTimeout(arrive, 400); d.met = 1; G.store(); ui.note('Daily bonus', `${G.SECT[k].name} is sending a signal. Move your ship in to find today's bonus.`, ['Go there', 'fetch', k], 'cal'); });
    } m.news = 0; G.store(); ui.mapBar(); G.map.alarm(m.key, () => { const a = G.raid.aceOf(m), n = G.SECT[m.key].name; if (m.held) ui.note(`${n} has fallen`, 'Raiders hold the hex. You cannot fly through it until you take it back.', ['Retake it', 'defend'], 'skull'); else ui.note(`${n} is under attack`, a ? a.fled ? `${G.raid.aceName(a)} is back, and it brought friends. Shoot them down before the hex falls.` : `Raiders led by ${a.name}, a formidable ship. Shoot them down before the hex falls.` : 'Raiders are shelling one of your hexes. Shoot them down before it falls.', ['Defend it', 'defend'], 'skull'); });
  }
  function fly(sec, duel, tutor) { state = 'run'; paused = false; inp.boost = false; inp.axis = 0; G.run.start(sec, { duel, tutor }); ui.show('hud'); ui.hudStart(sec); document.body.classList.add('run'); G.cg.play(true, sec); }
  function launch(sec, duel, tutor) { fade(() => { G.map.leave(); fly(sec, duel, tutor); }); }
  // Take up a challenge, from wherever the player is.
  function race(d) { if (!d || fadeD || !/^(map|garage)$/.test(state) || (state === 'map' && G.map.busy)) return; G.S.launch(); G.share.seen(d); fade(() => { if (state === 'map') G.map.leave(); else { ui.closeBay(); G.garage.leave(); } fly(G.SECT[d.k], d); }); }
  // Out of a challenge before its end: nothing gained, nothing lost.
  function quit() { fell = Infinity; G.run.leave(); G.cg.play(false); G.cg.leave(); fade(() => toMap()); }
  function ascended() { const n = G.ascend.n(); G.cg.celebrate(); G.S.jackpot(3); for (let i = 0; i < 5; i++) setTimeout(() => fx.ui(Math.random() * innerWidth, innerHeight * .4 * Math.random() + 80, 120, ['#ffd166', '#fff0b0', '#ffffff', '#ffb52c'], 800, { conf: 1, size: 5 }), i * 380); ui.note(`Ascension ${G.ascend.emblem(n)}`, `The galaxy is new again, and a little tougher. Everything you own is still yours, and every flight now pays ${Math.round((G.ascend.k() - 1) * 100)}% more Stardust.${n === 1 ? ' The Ascendant camo is yours.' : n === 3 ? ' The Paragon camo is yours.' : ''}`, null, 'star'); }
  function galaxyDone() { G.cg.celebrate(); G.map.overview(); ui.kick($('m-panel'), 'in'); $('m-body').innerHTML = `<div class="pb"><small>Galaxy charted</small><h2>All ${G.TOTAL} sectors are yours</h2><p>${G.nStars()} of ${G.TOTAL * 3} stars earned. Fly any sector again to chase the rest.</p><p class="fine">For the bold: you may now Ascend. The chart starts again, tougher, and you keep everything you own. Only if you want to.</p></div><button class="btn nav ghost" data-act="ascend">${ui.ic('star')}About Ascension</button>`; for (let i = 0; i < 6; i++) setTimeout(() => { fx.ui(Math.random() * innerWidth, innerHeight * .4 * Math.random() + 80, 120, ['#ffd166', '#ff5d73', '#7dffcf', '#7df9ff', '#e58bff'], 800, { conf: 1, size: 5 }); G.S.chart(); }, i * 420); }

  // A won hex with treasure in it is left for the player to move into: the ship waits next door.
  const outside = (s, from) => { const L = s.nb.filter(k => G.charted(k) && !G.held(k)); return L.includes(from) ? from : L[0] || s.key; };

  // What is open and affordable now, to tell later what is new. Restarted flights add to one list (owed), shown when the level is over.
  const seen = () => ({ snap: G.snapshot(), up: new Set(G.UPS.filter(G.canBuy).map(u => u.id)), ship: new Set(Object.keys(G.SHIPS).filter(G.canBuyShip)), ups: [] });
  const feats = o => { const st = G.save.stats; st.gems += o.haul.gems.reduce((a, b) => a + b, 0); st.rocks += o.kills; st.near += o.near; st.chain = Math.max(st.chain, o.best); st.dist += o.prog * o.sec.len; st.time += o.time; st.lost += o.lost; st.suns += o.haul.gems[3]; st.boost += o.burn; };
  const ranks = ups => ups.map(u => ({ kind: u.lv % 5 ? 'Rank up' : 'Promoted', title: `Rank ${u.lv} ${G.daily.title(u.lv)}`, sub: `+${G.fmt(u.dust)} Stardust, +${u.ore} Ore${u.cores ? `, +${u.cores} Core${u.cores > 1 ? 's' : ''}` : ''}`, ico: 'xp', col: '#ffd166' }));
  // What a flight collected, its stats and XP. Boosts neither count for a flight that ended in a crash nor are used up by it.
  function pay(o) {
    const S = G.save; S.limbo = null; if (o.fell) { o.haul.dust /= o.gm; o.gm = o.xm = 1; } o.haul.dust = Math.round(o.haul.dust); S.dust += o.haul.dust; S.ore += o.haul.ore; S.cores += o.haul.cores;
    feats(o);
    o.xpBase = G.daily.xpFor(o); o.xp = G.daily.earn(o.xpBase * o.xm); if (o.time > 8 && !o.fell) G.daily.spend();
  }
  // Expedition over: pay out, diff unlocks, hand to the results screen.
  function finish(o) {
    if (o.duel) return raced(o);
    const s = o.sec, S = G.save, was = owed || seen(), before = was.snap, buyBefore = was.up, shipBefore = was.ship, prev = S.sectors[s.key], lent = o.gm > 1 || o.xm > 1; owed = null;
    const war = o.raid, ev = !!s.event; o.first = !war && o.win && !prev; o.bounty = !o.win ? 0 : war ? G.raid.bounty(war.m) : Math.round(s.bounty * (prev && !ev ? .4 : 1)); o.mult = G.MULT[o.stars]; o.paid = Math.round(o.bounty * o.mult); o.unlocks = []; // the weekly event pays its full bounty every time
    let bonus = 0, note = []; if (war) bonus = G.raid.settle(o, note); else if (ev) G.event.done(o); else if (o.win) { if (o.stars === 3 && !(prev && prev.stars === 3)) bonus++; if (o.first && s.beacon) bonus += 3; o.record = prev && o.time < prev.time; const hi = prev && prev.sc || 0; o.top = o.score > hi; o.hi = o.top && hi > 0; S.sectors[s.key] = { ...prev, stars: Math.max(o.stars, prev ? prev.stars : 0), time: Math.min(o.time, prev ? prev.time : 1e9), ...(o.top ? G.share.record(o) : null) }; o.ghost = G.ghost.keep(s.key, o.time); }
    S.dust += o.paid; S.cores += bonus; S.tut = 1; S.stats.runs++; if (o.win && !o.lost) S.stats.clean++;
    o.find = o.win ? G.daily.win(s, o.first) : null; pay(o); o.total = o.paid + o.haul.dust; o.pk = G.ascend.bonus(o.total); S.dust += o.pk; o.total += o.pk; // Ascension pays a share on top
    const after = G.snapshot(), U = o.unlocks;
    U.push(...note); if (o.first) U.push({ kind: s.beacon ? 'Beacon lit' : 'Sector charted', title: s.name, sub: `${G.nCharted()} of ${G.TOTAL} sectors`, ico: s.beacon ? 'beacon' : 'map', col: s.biome.acc });
    U.push(...ranks([...was.ups, ...o.xp.ups]));
    if (bonus && !war) U.push({ kind: s.beacon && o.first ? 'Beacon prize' : 'Three-star prize', title: `+${bonus} Core${bonus > 1 ? 's' : ''}`, sub: 'Powers late-tier upgrades.', ico: 'core', col: '#9dffce' });
    o.fresh = []; for (const k in after) if (!before[k]) { U.push(after[k]); if (after[k].sector) o.fresh.push(k.slice(2)); }
    if (o.ghost) U.push({ kind: 'Ghost saved', title: 'Your fastest run', sub: `Next time it flies ${s.name} with you.`, ico: 'ship', col: '#8fe6ff' });
    U.push(...G.badges.check(o));
    const aff = G.UPS.filter(u => G.canBuy(u) && !buyBefore.has(u.id)); if (aff.length) U.push({ kind: 'Upgrade affordable', title: aff.slice(0, 3).map(u => u.name).join(', ') + (aff.length > 3 ? ` +${aff.length - 3}` : ''), sub: 'Visit the Garage.', ico: 'bolt', col: '#ffd166' });
    for (const k of Object.keys(G.SHIPS)) if (G.canBuyShip(k) && !shipBefore.has(k) && before['h:' + k]) U.push({ kind: 'Ship affordable', title: G.SHIPS[k].name, sub: 'Buy it in the Garage.', ico: 'thrust', col: '#7df9ff', ship: k, camo: 'ember' });
    if (!war && prev && o.win && o.stars > prev.stars) U.push({ kind: 'Rating improved', title: `${prev.stars} → ${o.stars} stars`, sub: s.name, ico: 'star', col: '#ffd166' });
    if (o.find) U.push({ kind: G.daily.name(o.find), title: s.name, sub: 'Move into this hex on the Star Chart to find it.', ico: 'chest', col: G.daily.col(o.find) });
    o.why = war ? o.win ? o.stars === 3 ? '' : o.lost ? `${o.lost} extra ${o.lost > 1 ? 'lives' : 'life'} used. Three stars needs none, and the hex shield above 60%.` : 'Keep the hex shield above 60% for three stars. Every raider drains it.' : war.over ? 'The hex shield failed. Shoot raiders down faster: each one drains it.' : 'You keep everything collected. The raiders now hold the hex.' : !o.win ? 'You keep everything collected. The bounty needs a finished run.' + (o.fell && lent ? ' Your boost is not used up.' : '') : o.stars === 3 ? '' : o.lost ? `${o.lost} extra ${o.lost > 1 ? 'lives' : 'life'} used. 2 or 3 stars, and a score, need a run without.` : o.stars === 2 ? `${(o.time - o.star[3]).toFixed(1)}s off 3 stars. Boost more, chase slipstreams.` : `${(o.time - o.star[2]).toFixed(1)}s off 2 stars. Boost more, chase slipstreams.`;
    o.from = G.charted(S.at) ? S.at : '0,0'; if (o.win) S.at = o.find ? outside(s, o.from) : s.key; S.cursor = s.key; if (!war) G.raid.roll(); G.store(); if (o.first) G.share.claim(); G.cg.play(false); G.cg.leave(); G.cg.progress(); if (o.first && s.beacon) G.cg.celebrate(); res = o; state = 'results'; document.body.classList.remove('run'); G.audio.music(1); ui.results(o);
  }
  // A challenge flown to its end. It pays XP, and a crate if the friend's score is beaten. Nothing else changes hands: the ship is somebody else's.
  function raced(o) {
    const S = G.save; o.unlocks = []; o.xm = 1; o.goal = o.duel.s; Object.assign(o, G.share.raced(o.duel, o)); feats(o); o.xpBase = G.daily.xpFor(o); o.xp = G.daily.earn(o.xpBase);
    if (o.won) o.unlocks.push({ kind: 'Challenge won', title: o.crate ? 'Challenge crate' : 'Bragging rights', sub: o.crate ? 'It opens on the Star Chart.' : `${G.share.LIMIT} challenge crates a day, and you have had them.`, ico: o.crate ? 'gift' : 'trophy', col: '#ff6fd8' }); o.unlocks.push(...G.badges.check(o), ...ranks(o.xp.ups));
    G.store(); G.cg.play(false); G.cg.leave(); if (o.won) G.cg.celebrate(); res = o; state = 'results'; document.body.classList.remove('run'); G.audio.music(1); ui.versus(o);
  }
  // The ship is gone and there is no extra life: start the level again, buy a life here and fly on, or leave.
  const keep = r => Math.round(r.haul.dust / r.gm);
  const dead = () => state === 'run' && !!G.run.s && G.run.s.phase === 'down'; // the panel is up, or the share sheet over it
  function redown(n) { if (!dead() || fadeD || fell === Infinity) return; fell = performance.now(); ui.down(G.run.s, keep(G.run.s), n); }
  function down() { fell = performance.now(); inp.boost = false; inp.axis = 0; keys.clear(); document.body.classList.remove('run'); G.cg.play(false); const r = G.run.s, h = r.haul; if (!r.duel) { G.save.limbo = { dust: keep(r), ore: h.ore, cores: h.cores }; G.store(); } ui.down(r, keep(r)); } // limbo: paid by the next visit if the browser drops the page while the player is away sharing
  function redo() { const r = G.run.s; if (r.duel) { fell = Infinity; G.S.launch(); return G.cg.adBreak(() => launch(r.sec, r.duel)); } const k = r.sec.key, o = G.run.fallen(); fell = Infinity; owed = owed || seen(); pay(o); owed.ups.push(...o.xp.ups); if (r.raid) { r.raid.m.tries++; G.save.war.downs += r.raid.down; } G.store(); G.S.launch(); G.cg.adBreak(() => launch(r.raid ? G.raid.mission(k) : r.sec)); }
  function revive(el, free) { // free: paid for by watching an ad, once a flight
    const r = G.run.s, S = G.save, c = free || S.lives ? 0 : G.lifeCost(); if (S.dust + keep(r) < c) { G.S.deny(); return ui.kick(el, 'no'); }
    fell = Infinity; const b = Math.min(c, S.dust); if (free) r.adLife = 1; else if (S.lives) S.lives--; S.limbo = null; S.dust -= b; r.haul.dust = Math.max(0, r.haul.dust - (c - b) * r.gm); G.store(); G.S.buy(); still(); ui.show('hud'); document.body.classList.add('run'); document.activeElement.blur(); G.cg.play(true); G.run.revive();
  }
  const still = () => { for (const k of ['h-banner', 'h-hint', 'h-boss']) $(k).classList.remove('go', 'in'); }; // a HUD shown again does not replay its entrances
  function cont() { const o = res; fade(() => toMap(o.duel ? '' : o.sec.key, o.first ? o.fresh : null)); }

  // Invite bay: the garage pad with a prize camo on your ship.
  function toBay(from) { if (state === 'map') G.map.leave(); if (state === 'garage') G.garage.view('sh-view'); else { state = 'garage'; G.garage.enter('sh-view'); } bayFrom = from; ui.openBay(from); if (document.activeElement) document.activeElement.blur(); }
  // Crates waiting to be opened play one after another.
  function vault(back) { const q = G.save.share.open; if (!q.length) return; if (fadeD) return setTimeout(() => state !== 'vault' && vault(back), 80); fade(() => { if (state === 'map') G.map.leave(); else if (state === 'garage') G.garage.leave(); else if (state === 'title') G.run.stop(); vBack = back; state = 'vault'; ui.show('vault'); q[0].back = backWord(); G.vault.enter(q[0]); }); }
  const rookie = () => vBack === 'fly' && !G.nCharted() && !G.save.tut, backWord = () => vBack === 'bay' ? 'Back to friends' : rookie() ? 'Start flying' : 'Back to Star Chart';
  // Crates have just come in: open them now if the player is somewhere that can be interrupted.
  function crates() { if (!G.save.share.open.length) return; if (!dead()) ui.sent(); if (state === 'garage' && ui.is('share') && !fadeD) vault('bay'); else if (state === 'map') setTimeout(arrive, 60); }
  // A friend's score has just come in.
  function dares() { if (state === 'map') setTimeout(arrive, 60); else if (state === 'garage' && ui.is('share') && !fadeD) ui.bay(); }
  // n extra lives have just come in.
  function lives(n) { ui.sent(); if (dead() && !G.run.s.duel) { if (fell !== Infinity && !fadeD) { G.share.heard(); redown(n); } } else if (state === 'run') G.run.gift(n); else if (state === 'map') setTimeout(arrive, 60); else if (state === 'garage' && ui.is('share') && !fadeD && !G.save.share.open.length) G.share.announce(); else ui.gained(); }
  function vaultDone(then) { const q = G.save.share.open; if (state !== 'vault') return; if (fadeD) { const c = G.vault.rec; return setTimeout(() => G.vault.rec === c && vaultDone(then), 80); } q.shift(); G.store(); fade(() => { if (q.length && !then) { q[0].back = backWord(); return G.vault.enter(q[0]); } G.vault.leave(); if (vBack === 'bay' || then === 'bay') toBay('map'); else if (rookie() && !then) launchNow(G.SECT[G.share.first()]); else toMap(); if (then && then !== 'bay') then(); }); }
  function toGarage() { G.map.leave(); state = 'garage'; G.garage.enter(); ui.show('dock'); ui.openDock(); const b = document.querySelector('#d-body .card.ok') || document.querySelector('#d-body .card'); if (b && !G.isTouch) b.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); }
  function pause(v, quiet) { if (state !== 'run' || paused === v || dead()) return; paused = v; if (v) ui.pauseInfo(G.run.s); if (!quiet) G.cg.play(!v); inp.boost = false; inp.axis = 0; keys.clear(); if (!v) still(); ui.show(v ? 'pause' : 'hud'); document.body.classList.toggle('run', !v); if (v) $('pause').querySelector('.btn').focus(); G.audio.hush('pause', v); }
  function act(a, el) {
    if (G.cg.busy) return; G.audio.init();
    if (a === 'login') { G.S.click(); G.cg.login(); } else if (a === 'goev') { if (state !== 'map' || fadeD || G.map.busy) return; G.map.go(true); } else if (a === 'event') { const k = G.event.key(); if (state !== 'map' || fadeD || G.map.busy || !k) return; G.S.click(); ui.show('map'); G.map.tap(k); }
    else if (a === 'adlife') { if (!dead() || fadeD || performance.now() - fell < 600 || G.run.s.adLife || G.run.s.duel) return; G.S.click(); G.cg.reward(() => { if (dead()) revive(el, true); }, () => ui.noAd(el)); }
    else if (a === 'adx') { if (state !== 'results' || !res || res.adx || res.duel || ui.running) return; G.S.click(); G.cg.reward(() => { G.save.dust += res.haul.dust; res.adx = 1; G.store(); ui.doubled(res); }, () => ui.noAd(el)); }
    else if (a === 'adcrate') { if (state !== 'map' || fadeD || G.map.busy || !G.share.supplyLeft()) return; G.S.click(); G.cg.reward(() => { G.share.supply(); vault('map'); }, () => ui.noAd(el)); }
    else if (a === 'ascendgo') { if (state !== 'map' || fadeD || G.map.busy || !G.ascend.can()) return; G.S.chart(); fade(() => { G.ascend.go(); G.map.leave(); G.map.shipAt('0,0'); toMap('0,0'); G.cg.progress(); setTimeout(ascended, 900); }); } else if (a === 'begin') { if (state !== 'title') return; G.S.launch(); if (G.isTouch && !G.cg.on && !document.fullscreenElement && !navigator.standalone && !matchMedia('(display-mode: fullscreen), (display-mode: standalone), (display-mode: minimal-ui)').matches) try { const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); p && p.catch(() => {}); } catch { /* not supported (iPhone) */ } if (G.share.gifted()) { G.share.openGift(); return vault('fly'); } const d = dared(); if (d) G.share.seen(d); fade(() => { if (green()) launchNow(G.SECT[G.share.first()]); else if (d) launchNow(G.SECT[d.k], d); else toMap(); }); } else if (a === 'go') G.map.go(); else if (a === 'fetch') { if (state !== 'map' || fadeD || G.map.busy) return; G.S.click(); ui.show('map'); ui.mapBar(); G.map.seek(el.dataset.k); } else if (a === 'defend' || a === 'toraid') { if (state !== 'map' || fadeD || G.map.busy) return; G.S.click(); ui.show('map'); ui.mapBar(); G.map.defend(a === 'defend'); } else if (a === 'dock') { if (state !== 'map' || G.map.busy) return; G.S.click(); fade(toGarage); } else if (a === 'back') { if (state !== 'garage' || fadeD) return; G.S.click(); if (ui.is('share') && bayFrom === 'dock') { ui.closeBay(); G.garage.view('d-view'); ui.show('dock'); ui.dock(); } else fade(() => { G.garage.leave(); toMap(); }); } else if (a === 'invite') { if (fadeD || (state === 'map' && G.map.busy)) return; G.S.click(); if (state === 'garage') toBay('dock'); else if (state === 'map') fade(() => toBay('map')); } else if (a === 'share') { G.S.click(); ui.openSheet('ship', null, 'dock'); } else if (a === 'sharerun') { if (!ui.resultsKey() || fadeD) return; const q = res.duel ? G.share.reply(res.duel) : G.share.best(res.sec.key); if (q) { G.S.click(); ui.openSheet('run', q, 'results'); } } else if (a === 'dare') { const q = G.share.best(el.dataset.k), at = state === 'map' ? 'map' : ui.is('share') ? 'share' : ''; if (!q || !at || fadeD || (state === 'map' && G.map.busy)) return; G.S.click(); ui.openSheet('run', q, at); } else if (a === 'vtap') G.vault.tap(); else if (a === 'vwear') G.vault.wear(); else if (a === 'vdone') { G.S.click(); vaultDone(); } else if (a === 'vinvite') { G.S.click(); if (G.share.native()) G.share.send('native', 'pilot'); else vaultDone('bay'); } else if (a === 'vchallenge') { const q = G.share.reply(G.share.duel(G.vault.rec.duel)); G.S.click(); vaultDone(q ? () => ui.openSheet('run', q, 'map') : undefined); } else if (a === 'race') race(G.share.duel(el.dataset.k)); else if (a === 'settings') { G.S.click(); G.audio.hush('pause', false); setFrom = paused ? 'pause' : 'map'; ui.settings(paused); ui.show('settings'); $('s-body').querySelector('.nav').focus(); } else if (a === 'tutor') { if (state !== 'map' || fadeD) return; G.S.click(); G.store(); G.music.try(''); launch(G.SECT['1,0'], null, true); } else if (a === 'closeset') { G.store(); G.music.try(''); G.S.click(); ui.show(setFrom); if (paused) G.audio.hush('pause', true); document.activeElement.blur(); } else if (a === 'wipe') { if (el.dataset.sure) { G.music.try(''); fade(() => { G.wipe(); owed = null; paused = false; G.audio.hush('pause', false); G.audio.vol(); G.cg.play(false); G.cg.leave(); G.map.leave(); G.map.shipAt('0,0'); document.activeElement.blur(); title(); }); } else { el.dataset.sure = 1; el.textContent = 'Tap again to erase all'; } } else if (a === 'pause') pause(true); else if (a === 'resume') pause(false); else if (a === 'abort') { pause(false, true); if (G.run.s.duel) quit(); else G.run.abort(); } else if (a === 'sendinvite') { if (fadeD || (state === 'map' && G.map.busy) || (ui.is('down') && performance.now() - fell < 600)) return; ui.invite(); } else if (a === 'redo' || a === 'revive' || a === 'giveup') { if (!ui.is('down') || fadeD || performance.now() - fell < 600) return; if (a === 'redo') redo(); else if (a === 'revive') revive(el); else { G.S.click(); if (G.run.s.duel) quit(); else G.run.abort(); } } else if (a === 'cont') { if (ui.resultsKey() && !fadeD) { G.S.click(); G.cg.adBreak(cont); } } else if (a === 'retry') { if (ui.resultsKey() && !fadeD) { G.S.click(); G.cg.adBreak(() => launch(res.raid ? G.raid.mission(res.sec.key) || G.SECT[res.sec.key] : res.sec, res.duel)); } } else ui.act(a, el);
  }
  function launchNow(sec, duel) { G.map.leave(); fly(sec, duel); }

  // ---- input ----
  const keys = new Set(), dirs = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const readKeys = () => { const l = keys.has('ArrowLeft') || keys.has('KeyA'), r = keys.has('ArrowRight') || keys.has('KeyD'); inp.axis = (r ? 1 : 0) - (l ? 1 : 0); inp.boost = keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('mouse'); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (G.cg.busy) return e.preventDefault(); const k = e.code, d = dirs[k], ok = k === 'Space' || k === 'Enter', form = /INPUT|SELECT/.test(document.activeElement.tagName), typing = document.activeElement.type === 'text'; if (typing && !/^(Escape|Enter|ArrowUp|ArrowDown)$/.test(k)) return; if (typing && k === 'Enter') { e.preventDefault(); return document.activeElement.id === 'sh-in' ? act('redeem') : document.activeElement.blur(); } if ((d || k === 'Space') && !form) e.preventDefault(); if (form && k !== 'Escape' && !(d && d[1])) return; if (form && d) e.preventDefault(); G.audio.init();
    if (state === 'run' && !paused && !dead()) { if (k === 'Escape' || k === 'KeyP') return pause(true); if (d && d[0]) inp.mode = 'key'; keys.add(k); return readKeys(); }
    if (e.repeat && ok) return;
    const top = ['note', 'sheet', 'settings', 'pause', 'down', 'share', 'dock'].find(ui.is); if (fadeD) return;
    if (k === 'Escape') { if (state !== 'results' || top) goBack(); return; }
    if (state === 'vault') { const b = document.activeElement; if (G.vault.stage !== 'end') { if (ok) { e.preventDefault(); G.vault.tap(); } } else if (d) ui.nav(...d); else if (ok) { e.preventDefault(); act(b && b.dataset.act && b.dataset.act !== 'vtap' ? b.dataset.act : 'vdone', b); } return; }
    if (top) { if (top === 'down' && e.repeat) return; if (top === 'down' && k === 'KeyR') return act('redo'); if (d) ui.nav(...d); else if (ok) { e.preventDefault(); const b = document.activeElement; if (b && b.dataset.act) act(b.dataset.act, b); } return; }
    if (state === 'title') { if (ok) { e.preventDefault(); const b = document.activeElement; act(b && b.dataset.act || 'begin', b); } } else if (state === 'map') { if (d) G.map.move(...d, e.repeat); else if (ok) { e.preventDefault(); if (G.map.revealing) G.map.skip(); else act('go'); } else if (k === 'KeyU' || k === 'Tab') { e.preventDefault(); act('dock'); } } else if (state === 'results') { if (ui.running) { if (ok) { e.preventDefault(); ui.resultsKey(); } } else if (ok) { e.preventDefault(); const b = document.activeElement; act(b && b.dataset.act || 'cont', b); } else if (k === 'KeyR') act('retry'); else if (d) ui.nav(...d); }
  });
  // One step back: Escape, and the Back button of a phone.
  function goBack() { if (G.cg.busy || fadeD) return; if (ui.is('note')) act('noteok'); else if (ui.is('sheet')) act('sheetclose'); else if (ui.is('settings')) act('closeset'); else if (ui.is('pause')) act('resume'); else if (ui.is('down')) act('giveup'); else if (state === 'run') pause(true); else if (state === 'vault') { if (G.vault.stage === 'end') act('vdone'); else G.vault.skip(); } else if (state === 'garage') act('back'); else if (state === 'results') act('cont'); else if (state === 'map' && G.map.finding) G.map.skip(); }
  // A phone's Back button steps back inside the game instead of leaving it. Not inside a frame, where the history is shared with the host page.
  let guard = false, eat = false; const deep = () => state === 'garage' || state === 'run' || state === 'vault' || state === 'results' || ui.is('settings') || ui.is('sheet') || ui.is('note') || (state === 'map' && G.map.finding);
  function guardBack() { if (self !== top || fadeD) return; try { if (deep() && !guard) { history.pushState({ hexwake: 1 }, ''); guard = true; } else if (!deep() && guard) { guard = false; eat = true; history.back(); } } catch { /* not allowed here */ } }
  addEventListener('popstate', () => { if (eat) { eat = false; return; } if (guard) { guard = false; goBack(); } });
  let downIn = ''; document.addEventListener('pointerdown', () => downIn = state, true); // ignore clicks that began in flight
  addEventListener('keyup', e => { if (e.code === 'Space' && e.target.tagName === 'BUTTON') e.preventDefault(); keys.delete(e.code); readKeys(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act, b); else if (state === 'results') { if (downIn === 'results') ui.resultsKey(); } else if (state === 'title') act('begin'); });
  for (const id of ['title', 'results', 'vault']) $(id).addEventListener('click', () => {}); // Safari only sends taps to things that listen for them
  document.addEventListener('input', e => { const q = e.target.dataset.trk; if (q) { const L = G.music.of(q); G.save.set.trk[q] = e.target.value; G.music.try(e.target.value || G.pick(L).id); return; } const k = e.target.dataset.set; if (!k) return; G.save.set[k] = k === 'quality' ? e.target.value : +e.target.value; G.audio.vol(); if (k === 'sfx') G.S.gem(4, 0); if (k === 'shake') fx.shake(.5); if (k === 'flash') fx.flash([1, 1, 1], .5); });
  document.addEventListener('touchend', () => G.audio.init()); // iOS only restores interrupted audio from a finished touch
  const cv = $('gl'); let steer = null, drag = null; const pts = new Map();
  // The fingers on the star chart: the point between them, and how far apart the first two are.
  const mid = () => { const L = [...pts.values()].slice(0, 2); return [L.reduce((a, p) => a + p.clientX, 0) / L.length, L.reduce((a, p) => a + p.clientY, 0) / L.length]; };
  const spread = () => { const [a, b] = [...pts.values()]; return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0; };
  const grip = () => { [drag.x, drag.y] = mid(); drag.pd = spread(); };
  cv.addEventListener('pointerdown', e => {
    G.audio.init(); pts.set(e.pointerId, e); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (state === 'run') { if (e.pointerType === 'mouse') { inp.mode = 'mouse'; inp.px = e.clientX; keys.add('mouse'); readKeys(); } else if (steer === null) { steer = e.pointerId; inp.mode = 'touch'; inp.lx = e.clientX; } else { keys.add('mouse'); readKeys(); } } else if (state === 'map') { if (drag) drag.m = 99; else drag = { m: 0 }; grip(); } // a second finger makes it a pinch, never a tap
  });
  cv.addEventListener('pointermove', e => {
    if (state === 'run') { if (e.pointerType === 'mouse') { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1 || inp.mode === 'mouse') { inp.mode = 'mouse'; inp.px = e.clientX; } } else if (e.pointerId === steer) { const a = G.cam.project(0, 0, 0), b = G.cam.project(1, 0, 0); inp.dx += (e.clientX - inp.lx) / (b.x - a.x) * G.run.grip * G.save.set.steer; inp.lx = e.clientX; } } else if (state === 'map' && drag) {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); const [x, y] = mid(), dx = x - drag.x, dy = y - drag.y;
      if (pts.size > 1) { const s = spread(); G.map.pinch(x, y, dx, dy, drag.pd > 0 && s > 0 ? s / drag.pd : 1); drag.pd = s; } else { drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m > 7) G.map.pan(dx, dy, x, y); }
      drag.x = x; drag.y = y;
    }
  });
  const up = e => {
    pts.delete(e.pointerId); if (state === 'run') { if (e.pointerId === steer) { steer = null; G.run.s && (G.run.s.tx = G.run.s.x); } else { keys.delete('mouse'); readKeys(); } } else { steer = null; keys.delete('mouse'); }
    if (state === 'map' && drag) { if (e.type === 'pointerup' && !pts.size && drag.m <= 7) { if (G.map.revealing) G.map.skip(1); else { const k = G.map.pick(e.clientX, e.clientY); if (k) { if (k === G.map.sel && !G.map.busy && performance.now() - drag0 < 350) act('go'); else G.map.tap(k); drag0 = performance.now(); } } } if (!pts.size) drag = null; else grip(); } // a finger lifted mid-pinch: the other carries on from where it is
  };
  let drag0 = 0; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { if (state === 'map') G.map.zoom(Math.sign(e.deltaY) * .1); }, { passive: true });
  const tb = $('h-tb'); tb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); keys.add('tb'); inp.tb = true; keys.add('mouse'); readKeys(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) tb.addEventListener(n, () => { keys.delete('mouse'); readKeys(); });
  addEventListener('contextmenu', e => e.preventDefault());
  const away = () => { keys.clear(); readKeys(); if (state === 'run' && !paused) pause(true, true); }; addEventListener('blur', away); document.addEventListener('visibilitychange', () => { G.audio.hush('hidden', document.hidden); if (document.hidden) away(); });

  // ---- loop ----
  function frame(ts) {
    requestAnimationFrame(frame); if (G.cg.adOn) { last = ts; return; } const rdt = Math.min(.1, (ts - last) / 1000 || 0); last = ts; const t = ts / 1000, r = G.run.s;
    let dt = rdt * fx.timeScale(rdt); if (r && (r.phase === 'dead' || r.phase === 'fail') && r.pt < .4) dt *= .35; dt = Math.min(dt, .05);
    guardBack(); if (fadeD) { fadeT += rdt * 4.2 * fadeD; if (fadeT >= 1 && fadeD > 0) { const fn = fadeFn; fadeT = 1; fadeD = -1; fadeFn = null; fn(); } if (fadeT <= 0) { fadeT = 0; fadeD = 0; } } post.fade = fadeT;
    if (!paused) { fx.update(dt, rdt); if (state === 'map') { G.map.update(rdt); G.cam.update(); } else if (state === 'garage') { G.garage.update(rdt); G.cam.update(); } else if (state === 'vault') { G.vault.update(rdt); G.cam.update(); } else if (G.run.s) G.run.update(dt, inp); }
    if (state === 'map') G.map.draw(t); else if (state === 'garage') G.garage.draw(t); else if (state === 'vault') G.vault.draw(t); else if (G.run.s) G.run.draw(t);
    G.gl.frame(t, document.hidden ? 0 : rdt); { const mp = state === 'map' && ui.is('map'); fx.overlay(mp || (state === 'run' && !paused && !dead()), mp && G.map.tags()); }
    if (state === 'run') { if (!paused && !dead()) G.run.overlay(); if (G.run.s && !paused) ui.hud(G.run.s); const q = G.run.s; if (q && q.phase === 'fly') G.audio.music(q.raid ? q.raid.boss ? 5 : 4 : q.boosting || q.tier > 1 ? 3 : 2); }
  }
  setInterval(() => { if (state === 'map' && ui.is('map') && !G.map.busy && !fadeD) { G.daily.tick(); ui.dayBar(); if (G.save.daily.news || G.share.news) arrive(); } }, 15000); // the clock on the chart, and midnight
  return { finish, down, redown, launch, demoNext, vault, arrive, crates, lives, dares, async start() { await G.cg.boot(); document.body.classList.toggle('touch', G.isTouch); ui.account(); { const S = G.save, L = S.limbo; if (L) { for (const k in L) S[k] += L[k]; S.limbo = null; G.store(); } } G.share.boot(); title(); G.share.listen(); $('boot').remove(); requestAnimationFrame(ts => { frame(ts); G.cg.ready(); setTimeout(G.chart.warm, 1200); }); }, get state() { return state; }, toMap };
})();
G.main.start();
