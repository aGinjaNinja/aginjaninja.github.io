'use strict';
// CrazyGames SDK v3: player accounts, cloud saves, gameplay events, platform mute and midgame ads.
// Anywhere else (opened from disk, or hosted on another site) nothing is loaded and every call is a no-op.
G.cg = (() => {
  const SRC = 'https://sdk.crazygames.com/crazygames-sdk-v3.js', KEY = 'save', SITE = /(^|\.)crazygames\.com$/;
  const host = u => { try { return new URL(u).hostname; } catch { return ''; } };
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]useLocalSdk=true/.test(location.search);
  const framed = self !== top ? [document.referrer, ...(location.ancestorOrigins || [])].map(host) : [];
  const wanted = local || [location.hostname, ...framed].some(h => SITE.test(h));
  let sdk = null, user = null, accounts = false, cloud = false, playing = false, busy = false, adOn = false, asking = false, rewards = true; // rewards: false once an ad has been refused (ads are off during Basic Launch) or is blocked

  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timed out')), ms))]);
  const call = fn => { if (sdk) try { const r = fn(sdk); if (r && r.catch) r.catch(() => {}); } catch (e) { console.debug('CrazyGames:', e); } };

  // Loads the SDK, then the player's save and account. Never rejects: on any failure the game runs on its browser save.
  async function boot() {
    if (!wanted) return;
    try {
      await within(new Promise((ok, no) => { const s = document.createElement('script'); s.src = SRC; s.onload = ok; s.onerror = () => no(new Error('script blocked')); document.head.append(s); }), 8000);
      const S = window.CrazyGames.SDK; await within(S.init(), 12000);
      if (S.environment === 'disabled') return;
      sdk = S;
    } catch (e) { console.warn('CrazyGames SDK unavailable:', e.message); return; }
    call(s => s.game.loadingStart());
    linkSave();
    call(s => { const d = s.user.systemInfo.device.type; if (d) G.isTouch = d !== 'desktop'; });
    const mute = v => G.audio.hush('platform', !!(v && v.muteAudio));
    call(s => { mute(s.game.settings); s.game.addSettingsChangeListener(mute); });
    try { if (await within(Promise.resolve(sdk.ad.hasAdblock()), 3000)) rewards = false; } catch { /* unknown: offer them, and stop at the first refusal */ }
    try {
      accounts = !!sdk.user.isUserAccountAvailable && !sdk.game.isOfflineMode;
      if (accounts) { sdk.user.addAuthListener(signedIn); user = await within(sdk.user.getUser(), 5000) || user; }
    } catch (e) { console.debug('CrazyGames account:', e); }
  }

  // Guests: kept by the SDK on this device. Signed in: synced to their account. Needs "Progress Save: Data Module" ticked on submission.
  function linkSave() {
    const D = sdk.data;
    try { D.getItem(KEY); } catch { return; } // switched off for this game: stay on the browser save
    cloud = true;
    try { const K = 'hexwake.save', old = localStorage.getItem(K); if (old && !D.getItem(KEY)) { D.setItem(KEY, old); localStorage.setItem(K + '.old', old); localStorage.removeItem(K); } } catch { /* storage blocked or full */ }
    G.disk = { get: () => D.getItem(KEY), set: v => D.setItem(KEY, v) };
    G.load();
  }

  // A sign-in swaps the save underneath us. CrazyGames reloads the game for that; cover the gap, and reload ourselves if it does not.
  function signedIn(u) {
    if (!u || user) return;
    user = u; G.ui.account();
    if (sdk.environment === 'local') return;
    busy = true; G.ui.wait(`Welcome, ${u.username}. Loading your progress`); setTimeout(() => location.reload(), 4000);
  }
  async function login() { // CrazyGames' own window: log in, or create an account
    if (!accounts || user || asking) return; asking = true;
    try { signedIn(await sdk.user.showAuthPrompt()); } catch (e) {
      const c = e && e.code;
      if (c === 'userAlreadySignedIn') try { signedIn(await sdk.user.getUser()); } catch { /* listener will report it */ }
      else if (c !== 'userCancelled' && c !== 'showAuthPromptInProgress') G.ui.account('Log in failed. Try again');
    }
    asking = false; window.focus();
  }

  // Ad break between expeditions. CrazyGames decides whether one is due; `next` always runs exactly once.
  function adBreak(next) {
    if (busy) return; if (!sdk) return next();
    let done = false; busy = true; G.ui.wait('');
    const go = () => { if (done) return; done = true; clearTimeout(t); busy = false; G.ui.wait(null); window.focus(); next(); };
    const over = () => { adOn = false; G.audio.hush('ad', false); go(); };
    let t = setTimeout(go, 12000);
    const cb = { adStarted() { clearTimeout(t); adOn = true; G.audio.hush('ad', true); t = setTimeout(over, 150000); }, adFinished: over, adError: over };
    try { Promise.resolve(sdk.ad.requestAd('midgame', cb)).catch(over); } catch { over(); }
  }

  // A rewarded ad the player asked for. `paid` runs only when it was watched to the end; otherwise `none`, and no more are offered this visit.
  function reward(paid, none) {
    if (busy) return; if (!sdk || !rewards) return none && none();
    let done = false; busy = true; G.ui.wait('');
    const end = ok => { if (done) return; done = true; clearTimeout(t); adOn = false; G.audio.hush('ad', false); busy = false; G.ui.wait(null); window.focus(); if (!ok) rewards = false; (ok ? paid : none || (() => {}))(); };
    let t = setTimeout(() => end(false), 12000);
    const cb = { adStarted() { clearTimeout(t); adOn = true; G.audio.hush('ad', true); t = setTimeout(() => end(false), 150000); }, adFinished: () => end(true), adError: () => end(false) };
    try { Promise.resolve(sdk.ad.requestAd('rewarded', cb)).catch(() => end(false)); } catch { end(false); }
  }

  function play(on, sec) {
    if (on !== playing) { playing = on; call(s => on ? s.game.gameplayStart() : s.game.gameplayStop()); }
    if (sec) call(s => s.game.setGameContext({ sector: sec.name, key: sec.key, region: sec.biome.name, weapon: G.save.weapon, charted: G.nCharted() }));
  }
  // Invite links lead to the game's CrazyGames page and carry our parameters to whoever opens them.
  const invite = p => { try { const l = sdk.game.inviteLink(p); return typeof l === 'string' ? l : ''; } catch { return ''; } };
  const param = k => { try { const g = sdk.game; return (g.inviteParams && g.inviteParams[k]) || g.getInviteParam(k) || ''; } catch { return ''; } };
  const progress = () => call(s => s.game.reportGameCompletedPercentage(Math.floor(100 * G.nCharted() / G.TOTAL)));
  return {
    boot, login, adBreak, reward, play, progress, invite, param,
    ready() { call(s => s.game.loadingStop()); progress(); },
    leave: () => call(s => s.game.clearGameContext()),
    celebrate: () => call(s => s.game.happytime()),
    get on() { return !!sdk; }, get user() { return user; }, get accounts() { return accounts; }, get cloud() { return cloud; }, get busy() { return busy; }, get adOn() { return adOn; }, get canReward() { return !!sdk && rewards; },
  };
})();
