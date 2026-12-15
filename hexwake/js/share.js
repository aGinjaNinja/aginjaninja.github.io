'use strict';
// Sharing: invite links, friend crates, challenges to beat a score, and a picture card.
// Nothing is paid for pressing share. Where the game is served by server.js, a friend crate opens the moment a friend comes by the link, and extra lives arrive once that new pilot has claimed a hex.
// Anywhere else, a new pilot with a hex (and an account, where there are accounts) gets a thank-you to send back, and that brings both.
G.share = (() => {
  const APP = window.HEXWAKE_APP || {}; // the Android app is not played at a web address, so it is told both of these when it is built (android/build.js)
  const HOME = APP.home || ''; // the game's public address once it is hosted, e.g. 'https://example.com/hexwake/'. Empty: the address it is being played at
  const API = APP.api || ''; // the address of a server.js that is not where the game is played from. Empty: the same address
  const LIVES = 10, NEED = 1, PER_DAY = 5, LIMIT = 5, DUELS = 40, ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // extra lives for a friend's first hex; hexes a friend claims before they can thank you; paid friends and challenge crates per day; challenges kept
  // Friends joined -> prize on top of the crate. The camos are listed in data.js under 'Shared'.
  const ROAD = [{ n: 1, camo: 'herald' }, { n: 2, camo: 'confetti' }, { n: 3, cores: 4 }, { n: 4, camo: 'neon' }, { n: 5, cores: 6 }, { n: 6, camo: 'starmap' }, { n: 8, camo: 'spectrum' }, { n: 10, camo: 'envoy' }, { n: 15, cores: 15 }];
  const MULT = [[1, 40], [1.5, 27], [2, 18], [3, 10], [5, 5]]; // Stardust multiplier, chance in 100
  const N = () => G.nCharted(), perFriend = () => ({ dust: 2000 + 120 * N(), ore: 20 + N(), cores: 3 }), perRival = () => ({ dust: 800 + 60 * N(), ore: 6, cores: 1 }), GIFT = { dust: 1500, ore: 20, cores: 1 };
  const S = () => G.save.share, r10 = v => Math.round(v / 10) * 10; let inbox = null, fresh = '', live = false, visit = '', late = 0;

  // ---- Crates: paid and saved the moment they are won, then queued to be opened on screen ----
  const spin = low => { const L = MULT.filter(m => m[0] >= low); let t = Math.random() * L.reduce((a, m) => a + m[1], 0); for (const m of L) if ((t -= m[1]) <= 0) return m[0]; return L[0][0]; };
  function crate(kind, title, sub, base, low, also) {
    const had = Object.keys(G.CAMO).filter(G.camoHas), mult = spin(low), c = { kind, title, sub, base: base.dust, mult, dust: r10(base.dust * mult), ore: base.ore || 0, cores: base.cores || 0, lives: base.lives || 0 }; if (also) also(c);
    G.save.lives += c.lives; G.save.dust += c.dust; G.save.ore += c.ore; G.save.cores += c.cores; c.camos = Object.keys(G.CAMO).filter(k => G.camoHas(k) && !had.includes(k)); S().open = [...S().open, c].slice(-12); G.store(); return c;
  }
  const today = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
  // Supply drops: a crate for watching a rewarded ad on CrazyGames (cg.js), a few a day.
  const SUPPLY = 3, supplyLeft = () => { const a = G.save.adc; return a.day === today() ? Math.max(0, SUPPLY - a.n) : SUPPLY; };
  function supply() { const a = G.save.adc, d = today(); if (a.day !== d) { a.day = d; a.n = 0; } a.n++; return crate('supply', 'Supply drop', 'Thanks for watching.', { dust: 600 + 40 * N(), ore: 6 + Math.floor(N() / 4), cores: N() >= 20 ? 1 : 0 }, 1); }
  // The next prize on the road, for progress displays.
  function next() { const have = S().friends.length, q = ROAD.find(r => r.n > have); return q && { ...q, have, name: q.camo ? G.CAMO[q.camo].name + ' camo' : `+${q.cores} cores` }; }

  // ---- Pilot codes ----
  const make = n => Array.from({ length: n }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
  const tidy = (v, n) => { const c = String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return c.length === n && [...c].every(q => ABC.includes(q)) ? c : ''; };
  const num = c => [...c].reduce((a, q) => a * ABC.length + ABC.indexOf(q), 0);
  const seal = (to, by) => { let h = G.hash(num(to), num(by), 9241), s = ''; for (let i = 0; i < 4; i++) { s += ABC[h % ABC.length]; h = Math.floor(h / ABC.length); } return s; };
  const me = () => { if (!tidy(S().id, 6)) { S().id = make(6); G.store(); } return S().id; };
  // ---- The name on a challenge ----
  const ADJ = 'Amber Azure Cobalt Copper Coral Crimson Golden Indigo Ivory Jade Onyx Ruby Scarlet Silver Velvet Violet'.split(' '), NOUN = 'Badger Comet Condor Falcon Fox Gecko Hawk Heron Lynx Mantis Orca Otter Raven Stag Viper Wolf'.split(' ');
  const callSign = c => ADJ[num(c) % 16] + ' ' + NOUN[Math.floor(num(c) / 16) % 16]; // until a pilot types a name; the same on everyone's screen
  const clean = v => [...String(v || '').normalize('NFC').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim();
  const named = v => { const n = clean(v); return [...n].some(c => c.toLowerCase() !== c.toUpperCase() || (c >= '0' && c <= '9') || c > '~') ? n : ''; }, name = () => named(G.cg.user ? G.cg.user.username : S().nick) || callSign(me()), nick = v => { S().nick = clean(v); G.store(); };
  // ---- The ship a score was set in: hull, camo, weapon, upgrades and power-ups, as text short enough for a link ----
  const b36 = (v, n = 1) => v.toString(36).padStart(n, '0'), at = (o, k) => Math.max(0, Object.keys(o).indexOf(k)), kits = new Map();
  const kitNow = () => '1' + b36(at(G.SHIPS, G.shipId())) + b36(at(G.CAMO, G.save.livery), 2) + b36(at(G.WEAPONS, G.save.weapon)) + G.UPS.map(u => b36(G.lvl(u.id))).join('') + b36(Math.min(35, N()));
  function kitOf(t) { // null if it makes no sense
    if (kits.has(t)) return kits.get(t); let k = null; if (/^1[0-9a-z]{17}$/.test(t) && G.UPS.length === 12) {
      const v = [...t].map(c => parseInt(c, 36)), ship = Object.keys(G.SHIPS)[v[1]], camo = Object.keys(G.CAMO)[v[2] * 36 + v[3]], weapon = Object.keys(G.WEAPONS)[v[4]], up = {}; G.UPS.forEach((u, i) => { up[u.id] = v[5 + i]; });
      if (ship && camo && weapon && G.UPS.every(u => up[u.id] <= u.max)) k = { ship, camo, weapon, up, n: v[17] };
    } if (kits.size < 500) kits.set(t, k); return k;
  }
  // A score, how it built up over the course, and its ship, with a check so that a damaged or edited link is not believed.
  const sum3 = (...a) => b36([...a.join('|')].reduce((h, c) => G.hash(h, c.charCodeAt(0), 77), 9) % 46656, 3);
  const pack = (by, key, q) => { const b = `${b36(q.score)}.${q.sp}.${q.kit}`; return `${b}.${sum3(by, key, b)}`; };
  function unpack(by, key, raw) { const t = String(raw || ''), m = /^([0-9a-z]{1,5})\.((?:[0-9a-z]{14})?)\.(1[0-9a-z]{17})\.([0-9a-z]{3})$/.exec(t); if (!m || !Object.hasOwn(G.SECT, key) || G.SECT[key].home || sum3(by, key, t.slice(0, -4)) !== m[4] || !kitOf(m[3])) return null; const score = parseInt(m[1], 36); return score > 0 ? { score, sp: m[2], kit: m[3] } : null; }
  const spOf = o => o.legs.length === 7 ? o.legs.map(v => b36(G.clamp(Math.round(v / o.score * 640), 0, 1295), 2)).join('') : '';
  const legs = d => d.sp ? d.sp.match(/../g).map(c => parseInt(c, 36) / 640 * d.s) : null;
  const record = o => ({ sc: o.score, sp: spOf(o), kt: kitNow() }); // kept with the hex: the player's best score there
  const invited = () => !!S().from, ready = () => invited() && !S().told && N() >= NEED && (!G.cg.accounts || !!G.cg.user); // ready: may thank the friend who invited them
  const thanksCode = () => me() + seal(S().from, me());
  function redeem(raw) {
    const c = tidy(raw, 10), f = c.slice(0, 6), s = S(), d = today(); if (!c) return { msg: 'That is not a thank-you code.' };
    if (s.friends.includes(f)) return { msg: 'You already used this code.' };
    if (f === me() || seal(me(), f) !== c.slice(6)) return { msg: 'This code is for a different pilot.' };
    if (s.day >= d && s.n >= PER_DAY) return { msg: `You have had today's ${PER_DAY} friend crates. Use this code tomorrow.` };
    return { crate: crate('friend', 'A friend joined you', 'They claimed a hex and sent their thanks.', { ...perFriend(), lives: LIVES }, s.friends.length ? 1 : 2, q => { if (s.day < d) { s.day = d; s.n = 0; } s.n++; s.friends = [...s.friends, f].slice(-300); s.claimed = [...s.claimed, f].slice(-300); const m = ROAD.find(x => x.n === s.friends.length && x.cores); if (m) q.cores += m.cores; }) };
  }

  // ---- The server, when there is one: it knows who has come by whose link, and who has claimed a hex ----
  const api = () => API || (window.HEXWAKE_SERVER && !G.cg.on ? location.origin : ''); // server.js marks the page it serves
  const post = async (what, o) => { try { return (await (await fetch(api() + '/api/' + what, { method: 'POST', body: JSON.stringify({ ...o, id: me() }) })).json()).ok; } catch { return false; } }, tell = (what, to) => post(what, { from: to }); // not heard: tried again next time
  // A crate for each new friend, and lives for each of them with a hex. Anyone past today's limit waits for tomorrow.
  function joined(a) {
    const s = S(), d = today(), L = a && a.friends, C = a && a.claims, Q = a && a.duels; if (!Array.isArray(L)) return; let n = 0, k = 0, c = 0;
    for (const raw of L) {
      const f = tidy(raw, 6); if (!f || f === me() || s.friends.includes(f)) continue; if (s.day < d) { s.day = d; s.n = 0; } if (s.n >= PER_DAY) break; s.n++; n++;
      crate('friend', 'A friend joined you', 'Your invite reached another pilot.', perFriend(), s.friends.length ? 1 : 2, q => { s.friends = [...s.friends, f].slice(-300); const m = ROAD.find(x => x.n === s.friends.length && x.cores); if (m) q.cores += m.cores; });
    }
    if (Array.isArray(C)) for (const raw of C) { const f = tidy(raw, 6); if (f && s.friends.includes(f) && !s.claimed.includes(f)) { s.claimed = [...s.claimed, f].slice(-300); k++; } }
    if (Array.isArray(Q)) for (const e of Q) { const by = tidy(e.by, 6), q = by && by !== me() && unpack(by, String(e.c), e.d); if (q && meet(by, named(e.n) || callSign(by), e.c, q, +e.m || 0)) c++; }
    if (k) { G.save.lives += k * LIVES; late += k; G.store(); } if (s.open.length && (n || c)) G.main.crates(); if (k) G.main.lives(k * LIVES); if (c) G.main.dares();
  }
  // A hex has been claimed: whoever invited this pilot gets their lives.
  async function claim() { const s = S(); if (live && s.from && !s.hexed && N() && await tell('claim', s.from)) { s.hexed = 1; G.store(); } }
  // Keep a line open to the server; say whose link was followed to get here.
  async function listen() {
    const u = api(); if (!u || !window.fetch) return; const s = S(), ask = async () => { const q = await fetch(u + '/api/friends?me=' + me()); return q.ok ? q.json() : null; };
    try { const q = await ask(); if (!q || !Array.isArray(q.friends)) return; live = true; joined(q); report(); } catch { return; } // no server here: thank-you codes do the job
    const to = visit || (s.told ? '' : s.from); if (to && await tell('open', to) && to === s.from) { s.told = 1; G.store(); } claim();
    if (window.EventSource) new EventSource(u + '/api/live?me=' + me()).onmessage = m => { try { joined(JSON.parse(m.data)); report(); } catch { /* not for us */ } };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ask().then(joined, () => {}).then(report); });
  }

  // ---- Challenges: a hex, the ship it was flown in, and a friend's score to beat ----
  // by, nm: the friend. k, kit: the hex and the ship. s, sp: their best score and how it built up. my, msp: the player's. won: a crate has been paid for beating s. mine: the player set the challenge. paid: a crate for the friend having taken it up. owe: the friend has not heard of my yet. seen: the player has heard of s.
  const id = d => `${d.by}|${d.k}|${d.kit}`, duel = i => S().duels.find(d => id(d) === i) || null, behind = d => d.s > d.my, hex = d => G.SECT[d.k].name, shipOf = d => G.SHIPS[kitOf(d.kit).ship].name;
  const duels = () => [...S().duels].sort((a, b) => b.at - a.at), duelAt = k => duels().filter(d => d.k === k && behind(d)).sort((a, b) => b.s - a.s)[0] || null, hot = () => new Set(S().duels.filter(behind).map(d => d.k)), toBeat = () => S().duels.filter(behind).length, seen = d => { d.seen = 1; G.store(); };
  const spoils = (kind, title, sub, also) => { const s = S(), d = today(); if (s.bday < d) { s.bday = d; s.bn = 0; } if (s.bn >= LIMIT) return null; s.bn++; return crate(kind, title, sub, perRival(), 1, also); };
  // A friend's score has come in, by link or from the server. m: the player's score that they raced, or 0 for a new challenge. Null if it is old news.
  function meet(by, nm, k, q, m) {
    const s = S(), sv = G.save.sectors[k]; let d = duel(`${by}|${k}|${q.kit}`); if (d && q.score <= d.s) { d.nm = nm; return null; } const ours = d ? !!d.mine : m > 0 && !!sv && sv.sc >= m; // an answer to the player's own challenge
    if (!d) { d = { by, nm, k, kit: q.kit, s: 0, sp: '', my: 0, msp: '', won: 0, mine: 0, paid: 0, owe: 0, seen: 0, at: Date.now() }; s.duels = [...s.duels, d].sort((a, b) => b.at - a.at).slice(0, DUELS); }
    if (ours) { d.mine = 1; if (m > d.my) { d.my = m; d.msp = sv && sv.sc === m && sv.kt === q.kit ? sv.sp : ''; } } const again = d.s > 0 && q.score <= d.my; Object.assign(d, { nm, s: q.score, sp: q.sp, won: 0, seen: again ? d.seen : 0, at: Date.now() }); // again: another try that is still behind, not worth a word
    if (ours && !d.paid) { d.paid = 1; spoils('taken', `${nm} took your challenge`, `They flew ${hex(d)} in your ${shipOf(d)}.`); } G.store(); return d;
  }
  // The player has flown a challenge to its end.
  function raced(d, o) {
    const won = o.score > d.s, up = o.score > d.my; let c = null; if (up) Object.assign(d, { my: o.score, msp: spOf(o), owe: 1, at: Date.now() });
    if (won && !d.won) { d.won = 1; c = spoils('rival', 'Challenge won', `You beat ${d.nm} by ${G.pts(o.score - d.s)} in ${hex(d)}.`, q => { q.duel = id(d); }); } G.store(); report(); return { won, crate: c };
  }
  // Friends hear of scores the player has set against them.
  async function report() { if (!live) return; for (const d of S().duels.filter(x => x.owe)) { const my = d.my; if (await post('duel', { to: d.by, n: name(), c: d.k, d: pack(me(), d.k, { score: my, sp: d.msp, kit: d.kit }), m: d.s }) && d.my === my) { d.owe = 0; G.store(); } } }
  // What goes in a challenge: the player's best score in a hex, or their answer to a friend's.
  const best = k => { const v = G.save.sectors[k]; return v && v.sc ? { sec: G.SECT[k], key: k, score: v.sc, sp: v.sp, kit: v.kt, stars: v.stars } : null; };
  const top = () => { const k = Object.keys(G.save.sectors).filter(q => G.save.sectors[q].sc).sort((a, b) => G.save.sectors[b].sc - G.save.sectors[a].sc)[0]; return k || ''; };
  const reply = d => d && d.my ? { sec: G.SECT[d.k], key: d.k, score: d.my, sp: d.msp, kit: d.kit, ...(live ? {} : { to: d.by, nm: d.nm, m: d.s }) } : null;
  // Friends who can be challenged without a link, and doing so.
  function pals() { if (!live) return []; const s = S(), who = new Map(); for (const d of duels()) if (!who.has(d.by)) who.set(d.by, d.nm); for (const c of [s.from, ...[...s.friends].reverse()]) if (c && !who.has(c)) who.set(c, callSign(c)); return [...who].slice(0, 6); }
  const dare = (to, q) => post('duel', { to, n: name(), c: q.key, d: pack(me(), q.key, q), m: 0 });
  const first = () => (duels().find(d => G.SECT[d.k].ring === 1 && behind(d)) || { k: '1,0' }).k; // a newcomer learns to fly in their friend's hex when it can be reached

  // ---- Links and messages ----
  const base = () => HOME || (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : '');
  const can = () => G.cg.on || !!base();
  const homeOnly = () => !G.cg.on && /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(HOME ? new URL(HOME).hostname : location.hostname);
  const link = p => G.cg.on ? G.cg.invite(p) || '' : base() && base() + '?' + new URLSearchParams(p);
  function words(kind, o) {
    if (kind === 'run') return !o.to ? `I scored ${G.pts(o.score)} in ${o.sec.name}. Fly my ship in HEXWAKE and beat it!` : o.score > o.m ? `I beat your ${G.pts(o.m)} in ${o.sec.name} with ${G.pts(o.score)}. Win it back in HEXWAKE!` : `I scored ${G.pts(o.score)} in ${o.sec.name}. Your ${G.pts(o.m)} still holds in HEXWAKE.`;
    if (kind === 'thanks') return `Thanks for the HEXWAKE invite! Open this in the browser you play in and your crate opens. Thank-you code: ${thanksCode()}`;
    if (kind === 'ship') return `Flying the ${G.SHIPS[G.shipId()].name} in ${G.camo().name}. Fly with me in HEXWAKE!`;
    return 'I saved you a starter crate in HEXWAKE. Come fly with me!';
  }
  const payload = (kind, o) => ({ title: 'HEXWAKE', text: words(kind, o), url: link(kind === 'thanks' ? { thanks: thanksCode() } : kind === 'run' ? { from: me(), c: o.key, d: pack(me(), o.key, o), n: name(), ...(o.to ? { to: o.to, m: b36(o.m) } : {}) } : { from: me() }) });

  // ---- Sending ----
  // Private messages only. Public networks are left to the player's own share sheet: several forbid rewarding posts.
  const APPS = { whatsapp: ['WhatsApp', t => 'https://wa.me/?text=' + t], sms: ['Messages', t => 'sms:?&body=' + t], telegram: ['Telegram', (t, u, w) => `https://t.me/share/url?url=${u}&text=${w}`], mail: ['Email', t => 'mailto:?subject=HEXWAKE&body=' + t] };
  const apps = () => native() || G.cg.on || !can() ? [] : Object.keys(APPS).filter(k => k !== 'sms' || G.isTouch).map(k => [k, APPS[k][0]]);
  function native() { if (!navigator.share || !can()) return false; try { const p = document.permissionsPolicy || document.featurePolicy; return !p || !p.features().includes('web-share') || p.allowsFeature('web-share'); } catch { return true; } }
  const pics = f => { try { return !!f && native() && !!navigator.canShare && navigator.canShare({ files: [f] }); } catch { return false; } };
  async function copy(t) {
    try { if (navigator.clipboard && isSecureContext) { await navigator.clipboard.writeText(t); return true; } } catch { /* blocked: try the older way */ }
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; document.body.append(a); a.focus(); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed */ } a.remove(); return ok;
  }
  // Resolves to sent | cancel | copied | opened | blocked | nocopy.
  async function send(how, kind, o, file) {
    const p = payload(kind, o), full = p.text + ' ' + p.url, done = r => { if (kind === 'thanks') { S().thanked = 1; G.store(); } return r; }; if (!p.url) return 'blocked';
    if (how === 'native' || how === 'pic') { try { await navigator.share(how === 'pic' ? { files: [file], title: p.title, text: full } : p); return done('sent'); } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; how = 'copy'; } }
    if (how === 'copy') return await copy(full) ? done('copied') : 'nocopy';
    const e = encodeURIComponent, u = APPS[how][1](e(full), e(p.url), e(p.text));
    if (/^https/.test(u)) { const w = window.open(u, '_blank'); if (!w) return 'blocked'; try { w.opener = null; } catch { /* already separate */ } } else location.href = u;
    return done('opened');
  }

  // ---- Arriving by link ----
  function boot() {
    const u = new URLSearchParams(location.search), raw = k => G.cg.param(k) || u.get(k) || '', s = S(); inbox = tidy(raw('thanks'), 10);
    delete s.rivals; s.duels = s.duels.filter(d => d && kitOf(d.kit) && G.SECT[d.k]); const f = tidy(raw('from'), 6), k = raw('c'); if (f && f !== s.id) {
      visit = f; if (!s.from && !G.save.stats.runs && !N()) { s.from = f; s.gift = 0; }
      const q = unpack(f, k, raw('d')); if (q) { meet(f, named(raw('n')) || callSign(f), k, q, raw('to') === s.id && parseInt(raw('m'), 36) || 0); fresh = `${f}|${k}|${q.kit}`; }
      G.store();
    }
    if (!s.claimed) { late = Math.max(0, s.friends.length - (s.lived || 0)); s.claimed = [...s.friends]; delete s.lived; G.save.lives += late * LIVES; G.store(); } // friends from before lives depended on a hex
    const P = ['from', 'thanks', 'c', 't', 'd', 'n', 'to', 'm']; if (!G.cg.on && P.some(q => u.has(q))) try { for (const q of P) u.delete(q); const q = u.toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '')); } catch { /* opened from disk */ }
  }
  // What to say on the title screen to someone who followed a link.
  const dared = () => { const d = fresh && duel(fresh); return d && behind(d) ? d : null; }; // the challenge in the link just followed
  const hello = () => { const d = dared(); return d ? d.my ? `${d.nm} beat your score: ${G.pts(d.s)} in ${hex(d)}` : `${d.nm} challenges you: beat ${G.pts(d.s)} in ${hex(d)}` : gifted() ? 'A friend sent you a starter crate' : ''; };
  const gifted = () => invited() && !S().gift; // a starter crate is waiting, and can be opened at once
  const openGift = () => { if (gifted()) crate('gift', 'Supplies from a friend', `${G.cg.accounts && !G.cg.user ? 'Create an account and claim' : 'Claim'} a hex and your friend gets ${LIVES} extra lives.`, GIFT, 1.5, () => { S().gift = 1; }); };
  // Extra lives that came in while the player was elsewhere.
  function announce() { const n = late; late = 0; if (n > 0) G.ui.note(`${n * LIVES} extra lives`, `From ${n === 1 ? 'a friend' : n + ' friends'} you invited.`, null, 'life'); return n > 0; }
  // Called whenever the star chart settles: opens crates, then passes on challenges and reminders.
  function deliver() {
    const s0 = S(), t = inbox; inbox = ''; if (t) { const r = redeem(t); if (r.msg) return G.ui.note('Thank-you code', r.msg); }
    openGift();
    if (S().open.length) return G.main.vault('map');
    if (announce()) return;
    const q = duels().find(d => !d.seen); if (q) { seen(q); const up = behind(q), b = up ? ['Race now', 'race', id(q)] : null, F = G.pts; return q.my ? up ? G.ui.note(`${q.nm} beat your score`, `${F(q.s)} to your ${F(q.my)} in ${hex(q)}. Win it back for a challenge crate.`, b, 'trophy') : G.ui.note('Your score holds', `${q.nm} scored ${F(q.s)} in ${hex(q)}. You have ${F(q.my)}.`, null, 'trophy') : G.ui.note(`${q.nm} challenges you`, `Beat ${F(q.s)} in ${hex(q)}. You fly their ${shipOf(q)}, and a challenge crate is yours if you win.`, b, 'trophy'); }
    if (ready() && !S().thanked && !S().asked) { S().asked = 1; G.store(); G.ui.note('Thank your friend', `Send them your thanks and they get a crate and ${LIVES} extra lives.`, ['Send thanks', 'thank']); } else if (invited() && !s0.told && !s0.begged && N() >= NEED && G.cg.accounts && !G.cg.user) { s0.begged = 1; G.store(); G.ui.note('Create an account', `You have claimed a hex. Create an account too, and you can send your friend ${LIVES} extra lives.`, ['Create account', 'login']); }
  }

  // ---- Picture card, 1200 x 630 ----
  function card(cv, kind, o) {
    const W = cv.width = 1200, H = cv.height = 630, x = cv.getContext('2d'), rn = G.rng(G.hash(N(), kind.length, 5)), kit = kind === 'run' ? kitOf(o.kit) : null, camo = kit ? G.CAMO[kit.camo] : G.camo(), sid = kit ? kit.ship : G.shipId(), ship = G.SHIPS[sid], acc = kind === 'run' ? o.sec.biome.acc : camo.glow.css;
    const font = (px, w = 700, it = '') => x.font = `${it} ${w} ${px}px "Chakra Petch",sans-serif`, fit = (t, px, max, it) => { do font(px, 700, it); while (x.measureText(t).width > max && (px -= 2) > 20); };
    const blob = (cx, cy, r, c, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1; };
    const hex = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); };
    x.fillStyle = '#0b0717'; x.fillRect(0, 0, W, H); blob(850, 300, 620, acc, .55); blob(180, 640, 520, '#5a2a9c', .6); blob(1150, 40, 380, '#1d6f9f', .5);
    for (let i = 0; i < 190; i++) { x.globalAlpha = .25 + rn() * .75; x.fillStyle = '#fff'; const r = .6 + rn() * rn() * 2.4; x.fillRect(rn() * W, rn() * H, r, r); }
    x.globalAlpha = .13; x.strokeStyle = acc; x.lineWidth = 2; for (let q = -1; q < 12; q++) for (let r = -1; r < 9; r++) { hex((q + (r & 1) / 2) * 108, r * 93.5, 61); x.stroke(); } x.globalAlpha = 1;
    x.save(); x.shadowColor = acc; x.shadowBlur = 46; hex(850, 312, 262); x.fillStyle = 'rgba(11,7,23,.55)'; x.fill(); x.strokeStyle = acc; x.lineWidth = 7; x.stroke(); x.restore();
    x.drawImage(G.hull.photo(sid, camo, 832, 520), 434, 52);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(6,3,14,.9)'; x.shadowBlur = 18; font(60, 700, 'italic'); x.fillStyle = '#f6f1ff'; x.fillText('HEX', 64, 112); const w0 = x.measureText('HEX').width; x.fillStyle = '#ffd166'; x.fillText('WAKE', 64 + w0, 112);
    const big = kind === 'run' ? G.pts(o.score) : kind === 'ship' ? ship.name : `${N()} / ${G.TOTAL}`, small = kind === 'run' ? `points in ${o.sec.name}` : kind === 'ship' ? `${ship.cls} in ${camo.name}` : 'sectors charted';
    if (kind === 'run' && o.stars) for (let i = 0; i < 3; i++) { x.save(); x.translate(60 + i * 96, 208); x.scale(3.5, 3.5); const p = new Path2D(G.ICON.star); x.fillStyle = i < o.stars ? '#ffd166' : 'rgba(255,255,255,.12)'; x.fill(p); x.lineWidth = 1; x.strokeStyle = i < o.stars ? '#fff0c0' : 'rgba(255,255,255,.35)'; x.stroke(p); x.restore(); }
    x.fillStyle = '#fff'; fit(big, 104, 500, 'italic'); x.fillText(big, 60, 396); fit(small, 38, 470); x.fillStyle = acc; x.fillText(small, 64, 456); font(34, 500); x.fillStyle = '#d8cff0'; x.fillText(kind === 'run' ? `Flown in the ${ship.name}` : `${G.nStars()} of ${G.TOTAL * 3} stars`, 64, 508);
    x.shadowBlur = 0; font(30, 700); const t = kind === 'run' ? 'Can you beat it?' : 'Play free in your browser', tw = x.measureText(t).width; x.fillStyle = '#ffd166'; x.beginPath(); x.moveTo(60, 572); x.lineTo(82, 544); x.lineTo(82 + tw + 8, 544); x.lineTo(104 + tw + 8, 572); x.lineTo(82 + tw + 8, 600); x.lineTo(82, 600); x.closePath(); x.fill(); x.fillStyle = '#1a0d05'; x.fillText(t, 86, 582);
    return new Promise(done => { try { cv.toBlob(b => done(b && new File([b], 'hexwake.jpg', { type: 'image/jpeg' })), 'image/jpeg', .9); } catch { done(null); } });
  }
  return { supply, supplyLeft, SUPPLY, boot, listen, claim, announce, heard() { late = 0; }, get news() { return late > 0 || S().open.length > 0 || S().duels.some(d => !d.seen); }, gifted, openGift, get live() { return live; }, deliver, hello, send, redeem, card, native, pics, apps, can, homeOnly, perFriend, thanksCode, ready, invited, next, first, id, duel, duels, duelAt, hot, toBeat, behind, seen, raced, record, best, top, reply, pals, dare, kitOf, legs, shipOf, nick, get name() { return name(); }, get fresh() { return dared(); }, ROAD, NEED, LIVES, PER_DAY, LIMIT, get me() { return me(); } };
})();
