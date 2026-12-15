'use strict';
// All sound is synthesised: effects here, tracks in music.js. Pickup pitch follows the region's scale.
G.audio = (() => {
  let ac, sfx, mus, verb, nbuf, timer = 0, off = new Set(), level = 0, biome = null, lastLaser = 0, lastTick = 0, lastBolt = 0;
  const now = () => ac.currentTime, hz = n => 440 * 2 ** ((n - 69) / 12);
  function init() {
    if (ac) { if (!off.size && ac.state !== 'running') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(comp); mus.connect(comp);
    const ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6; }
    verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .32; verb.connect(vg); vg.connect(sfx);
    nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    G.music.init(ac, mus); vol(); timer = setInterval(sched, 30); if (off.size) ac.suspend();
  }
  const vol = () => { if (!ac) return; sfx.gain.value = G.save.set.sfx * .8; mus.gain.value = G.save.set.music * .5; };
  function tone(f, d, { v = .2, type = 'sine', to = 0, at = 0, a = .004, bus = sfx, wet = 0, pan = 0, lp = 0, det = 0 } = {}) {
    if (!ac) return; const t = now() + at, o = ac.createOscillator(), g = ac.createGain(); let n = g;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + d);
    o.connect(g);
    if (lp) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; n.connect(l); n = l; }
    if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(bus); if (wet) { const w = ac.createGain(); w.gain.value = wet; n.connect(w); w.connect(verb); }
    o.start(t); o.stop(t + d + .02);
  }
  function noise(d, { v = .2, f = 1200, to = 0, q = .8, type = 'bandpass', at = 0, a = .003, bus = sfx, wet = 0 } = {}) {
    if (!ac) return; const t = now() + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nbuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + d);
    s.connect(b); b.connect(g); g.connect(bus); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(verb); } s.start(t, Math.random() * .5); s.stop(t + d + .02);
  }
  const root = () => 60 + (biome ? biome.root : 0), scale = () => level > 3 && biome && biome.scale[2] === 4 ? [0, 3, 5, 7, 10] : biome ? biome.scale : [0, 2, 4, 7, 9];
  const note = i => { const s = scale(); return root() + s[i % 5] + 12 * Math.floor(i / 5); };
  const buzz = p => { if (G.isTouch && navigator.vibrate) try { navigator.vibrate(p); } catch { /* unsupported */ } };

  const S = {
    gem(i, tier) { const n = note(i < 13 ? i : 9 + i % 4); tone(hz(n), .16, { v: .13, type: 'triangle', wet: .5 }); tone(hz(n + 12), .22, { v: .07, at: .03, wet: .6 }); if (tier > 1) { tone(hz(n + 19), .4, { v: .09, at: .06, wet: 1 }); tone(hz(n + 24), .5, { v: .07, at: .12, wet: 1 }); } },
    ore() { tone(220, .07, { v: .12, type: 'square', to: 150, lp: 1400 }); noise(.05, { v: .08, f: 3000 }); },
    laser(w) {
      if (!ac || now() - lastLaser < .07) return; lastLaser = now();
      if (w === 'pulse') tone(1250, .09, { v: .045, type: 'sawtooth', to: 320, lp: 3600 }); else if (w === 'scatter') { noise(.12, { v: .07, f: 1900, to: 500 }); tone(520, .1, { v: .04, type: 'square', to: 130, lp: 2000 }); }
      else if (w === 'lance') { tone(180, .3, { v: .1, type: 'sawtooth', to: 1400, lp: 2600 }); noise(.22, { v: .05, f: 4200, to: 900 }); } else if (w === 'seeker') noise(.28, { v: .07, f: 700, to: 2600, q: 2 }); else { noise(.07, { v: .06, f: 5200, q: 4 }); tone(90 + Math.random() * 60, .06, { v: .06, type: 'sawtooth' }); }
    },
    hit() { noise(.04, { v: .06, f: 2400 + Math.random() * 900 }); },
    boom(s) { noise(.25 + s * .3, { v: .16 + s * .12, f: 900, to: 70, q: .5, type: 'lowpass', wet: .35 }); tone(130 - s * 24, .3 + s * .25, { v: .2 + s * .1, to: 28 }); noise(.12, { v: .07, f: 3800, at: .01 }); if (s > .7) buzz(18); },
    crystal() { for (let i = 0; i < 6; i++) tone(hz(note(10 + Math.floor(Math.random() * 10))), .35, { v: .05, at: i * .022, wet: .9, type: 'triangle' }); noise(.2, { v: .07, f: 6500, type: 'highpass' }); },
    near() { noise(.22, { v: .13, f: 500, to: 3200, q: 1.5 }); tone(hz(note(12)), .12, { v: .06, type: 'square', lp: 2400, at: .04 }); },
    boost() { noise(.7, { v: .16, f: 300, to: 2400, q: .9, a: .05 }); tone(70, .6, { v: .14, type: 'sawtooth', to: 190, lp: 600, a: .04 }); },
    empty() { tone(180, .1, { v: .06, type: 'square', to: 120, lp: 900 }); },
    ring() { for (let i = 0; i < 4; i++) tone(hz(note(5 + i * 2)), .25, { v: .08, at: i * .045, type: 'triangle', wet: .7 }); noise(.45, { v: .12, f: 800, to: 4200 }); buzz(12); },
    power() { [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(root() + n), .3, { v: .1, at: i * .05, type: 'sawtooth', lp: 2600, wet: .6 })); buzz([15, 20, 25]); },
    nova() { noise(1.3, { v: .34, f: 2600, to: 50, q: .4, type: 'lowpass', wet: .9 }); tone(80, 1.2, { v: .36, to: 22 }); buzz(80); },
    shield() { tone(900, .4, { v: .14, to: 240, wet: .6 }); noise(.28, { v: .12, f: 3000, to: 700 }); buzz(40); },
    hurt() { noise(.9, { v: .34, f: 1600, to: 60, q: .4, type: 'lowpass', wet: .5 }); tone(160, .8, { v: .28, type: 'sawtooth', to: 30, lp: 900 }); buzz([60, 40, 90]); },
    warn() { tone(660, .12, { v: .07, type: 'square', lp: 1600 }); tone(660, .12, { v: .07, at: .18, type: 'square', lp: 1600 }); },
    spawn() { tone(160, .5, { v: .12, to: 900, type: 'triangle', wet: .7 }); },
    tier(i) { [0, 1, 2].forEach(k => tone(hz(note(6 + i * 2 + k * 2)), .3, { v: .1, at: k * .05, type: 'square', lp: 3000, wet: .6 })); },
    gate() { noise(1.8, { v: .34, f: 200, to: 5200, q: .6, a: .25, wet: .8 }); [0, 7, 12, 16, 19, 24].forEach((n, i) => tone(hz(root() + n), 1.3, { v: .08, at: i * .07, type: 'triangle', wet: 1 })); buzz([30, 30, 120]); },
    launch() { noise(1.1, { v: .24, f: 160, to: 3600, q: .7, a: .3, wet: .6 }); tone(55, 1.1, { v: .22, type: 'sawtooth', to: 260, lp: 700, a: .2 }); },
    fail() { [0, -3, -7, -12].forEach((n, i) => tone(hz(root() - 5 + n), .7, { v: .11, at: i * .2, type: 'sawtooth', lp: 1100, wet: .8 })); },
    star(i) { const b = root() + [0, 4, 7][i]; [0, 12, 19, 24].forEach((n, k) => tone(hz(b + n), .9 - k * .1, { v: .13, at: k * .02, type: k ? 'triangle' : 'sawtooth', lp: 4200, wet: 1 })); tone(90, .4, { v: .3, to: 34 }); noise(.5, { v: .1, f: 7000, type: 'highpass' }); buzz(30 + i * 20); },
    tick(p) { if (!ac || now() - lastTick < .03) return; lastTick = now(); tone(hz(72 + p * 14), .05, { v: .05, type: 'square', lp: 3800 }); },
    total() { [0, 4, 7, 12].forEach((n, i) => tone(hz(root() + 12 + n), .7, { v: .1, at: i * .03, type: 'triangle', wet: .9 })); tone(60, .35, { v: .28, to: 32 }); buzz(35); },
    unlock(i) { const b = root() + 12 + Math.min(i, 7) * 2; [0, 7, 12].forEach((n, k) => tone(hz(b + n), .55, { v: .09, at: k * .06, type: 'triangle', wet: 1 })); noise(.25, { v: .05, f: 5200, at: .03 }); buzz(20); },
    chart() { tone(70, .8, { v: .34, to: 26 }); noise(1, { v: .16, f: 400, to: 5200, wet: .8 }); [0, 7, 12, 19, 24, 28].forEach((n, i) => tone(hz(root() + n), 1.4, { v: .08, at: .08 + i * .07, type: 'triangle', wet: 1 })); },
    drop() { noise(.5, { v: .34, f: 900, to: 50, q: .4, type: 'lowpass', wet: .5 }); tone(96, .6, { v: .4, to: 24 }); tone(hz(root() - 12), .9, { v: .12, type: 'sawtooth', lp: 500, wet: .7 }); buzz(60); },
    crack(i) { noise(.22, { v: .26, f: 1400 + i * 700, to: 240, q: .6, wet: .4 }); tone(150 - i * 18, .3, { v: .3, to: 30 }); [0, 7, 12, 16].forEach((n, k) => tone(hz(root() + 7 + i * 4 + n), .5, { v: .06 + i * .015, at: .02 + k * .025, type: 'triangle', wet: 1 })); buzz([20 + i * 18, 20, 12]); },
    reel(p) { tone(hz(62 + p * 22), .05, { v: .085, type: 'square', lp: 4200 }); noise(.025, { v: .05, f: 5200 }); buzz(5); },
    jackpot(k) { const b = root() + 12, seq = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36].slice(0, 5 + k); seq.forEach((n, i) => { tone(hz(b + n), .6, { v: .1, at: i * .055, type: 'square', lp: 3800, wet: .8 }); tone(hz(b + n + 12), .5, { v: .05, at: i * .055 + .02, type: 'triangle', wet: 1 }); }); tone(70, .6, { v: .4, to: 26 }); noise(.5 + k * .2, { v: .12 + k * .03, f: 600, to: 7000, wet: .9 }); if (k > 2) for (let i = 0; i < 14; i++) tone(hz(b + 24 + [0, 4, 7, 12][i % 4] + (i > 7 ? 12 : 0)), .25, { v: .05, at: .6 + i * .07, type: 'triangle', wet: 1 }); buzz(k > 2 ? [40, 30, 40, 30, 160] : [30, 20, 60]); },
    alarm() { for (let i = 0; i < 4; i++) { tone(392, .34, { v: .11, type: 'sawtooth', to: 622, lp: 1900, at: i * .44, wet: .5 }); tone(196, .34, { v: .09, type: 'square', to: 311, lp: 800, at: i * .44 }); } tone(52, 1.9, { v: .26, type: 'sawtooth', to: 38, lp: 260 }); buzz([90, 60, 90, 60, 160]); },
    ebolt(k) { if (!ac || now() - lastBolt < .05) return; lastBolt = now(); tone(k ? 260 : 620, k ? .24 : .15, { v: .075, type: 'sawtooth', to: k ? 90 : 150, lp: k ? 1100 : 1900 }); noise(.07, { v: .035, f: 1100 }); },
    lock() { for (const a of [0, .13, .26]) tone(1480, .06, { v: .05, type: 'square', lp: 3200, at: a }); },
    beam() { tone(120, .4, { v: .24, type: 'sawtooth', to: 52, lp: 1500 }); noise(.36, { v: .2, f: 3600, to: 500, q: .5, wet: .4 }); buzz(18); },
    clank() { noise(.16, { v: .24, f: 2800, to: 300, q: .7 }); tone(190, .22, { v: .22, type: 'square', to: 56, lp: 900 }); buzz(35); },
    ping() { tone(hz(root() + 24), 1.2, { v: .13, wet: 1 }); tone(hz(root() + 31), 1, { v: .07, at: .1, wet: 1 }); buzz(15); },
    flee() { noise(1, { v: .16, f: 300, to: 5200, q: .8, a: .25, wet: .6 }); tone(70, .9, { v: .12, type: 'sawtooth', to: 420, lp: 900, a: .2 }); },
    boss() { [0, 1, 0].forEach((n, i) => { for (const d of [-12, 0, 6]) tone(hz(root() - 12 + n + d), .5, { v: .13, type: 'sawtooth', lp: 900, at: i * .24, wet: .8 }); tone(60, .4, { v: .3, to: 30, at: i * .24 }); }); buzz([60, 50, 60, 50, 140]); },
    swap() { noise(1, { v: .16, f: 240, to: 3000, q: 1.2, a: .25, wet: .5 }); tone(110, .9, { v: .12, type: 'sawtooth', to: 440, lp: 900, a: .2 }); [0, 7, 12].forEach((n, i) => tone(hz(root() + 12 + n), .5, { v: .07, at: .75 + i * .06, type: 'triangle', wet: 1 })); buzz([20, 40, 30]); },
    spray() { noise(.55, { v: .13, f: 5200, to: 2600, q: .5, a: .08, wet: .3 }); tone(hz(root() + 19), .4, { v: .07, at: .4, type: 'triangle', wet: 1 }); buzz(15); },
    weld() { noise(.09, { v: .06, f: 4200 + Math.random() * 2600, q: 3 }); tone(80 + Math.random() * 60, .07, { v: .04, type: 'sawtooth', lp: 1600 }); },
    click() { tone(720, .06, { v: .08, type: 'triangle', to: 980 }); }, move() { tone(520, .035, { v: .04, type: 'triangle' }); },
    buy() { [0, 5, 9, 12, 17].forEach((n, i) => tone(hz(67 + n), .2, { v: .09, at: i * .04, type: 'square', lp: 3200, wet: .4 })); noise(.16, { v: .07, f: 4200 }); buzz(25); }, deny() { tone(170, .14, { v: .1, type: 'square', to: 120, lp: 900 }); },
  };

  function sched() { if (ac && ac.state === 'running' && G.save.set.music > 0) G.music.tick(now(), .26); }
  // music level: 1 chart and menus, 2 flight, 3 flight at full tilt, 4 raid, 5 raid with a formidable ship
  return { init, vol, S, music(l, b) { level = l; if (b !== undefined) biome = b; G.music.want(l > 3 ? 'raid' : l > 1 ? 'flight' : 'chart', l === 3 || l === 5 ? 1 : 0, biome); }, hush(why, on) { off[on ? 'add' : 'delete'](why); if (ac) off.size ? ac.suspend() : ac.resume(); } }; // silent while any reason holds
})();
G.S = G.audio.S;
