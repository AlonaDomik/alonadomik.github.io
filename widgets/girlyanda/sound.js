/* Звуки гірлянди: усе синтезується в сторінці, файлів немає.
   bell — дзвіночок, rustle — струс гілок, fall — сніг летить і лягає, horn — гудок, engine — мотор і шкрябання відвала.
   engine(рівень, навантаження, збоку) треба кликати щокадру: якщо сцену сховали, мотор сам стихає. */
window.Sound = function (on, ctx) {
  let ac = ctx || null, out = null, white = null, eng = null; const rnd = (a, b) => a + Math.random() * (b - a);
  const api = { on: !!on, bell, rustle, fall, horn, beep, boom, wind, engine, stop }; let air = null;
  function ready() {
    if (!api.on) return false;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended' && ac.resume && !ctx) ac.resume();
      if (!out) { const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; out = ac.createGain(); out.gain.value = .9; out.connect(c); c.connect(ac.destination);
        white = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      return true;
    } catch (e) { api.on = false; return false; }
  }
  function env(at, up, peak, down) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + up); g.gain.exponentialRampToValueAtTime(.0001, at + up + down); g.connect(out); return g; }
  function hiss(at, len, type, f0, f1, q, up, peak) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = white; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len); s.connect(f); f.connect(env(at, up, peak, len - up)); s.start(at, rnd(0, 1.5)); s.stop(at + len + .05); }
  function bell(f, delay = 0, vol = .05, dur = .9) {
    if (!ready()) return; const t = ac.currentTime + delay;
    [[1, 1], [2.01, .4], [3.02, .16]].forEach(([k, v]) => { const o = ac.createOscillator(); o.frequency.value = f * k; o.connect(env(t, .004, vol * v, dur / k)); o.start(t); o.stop(t + dur / k + .05); });
  }
  // гілки шелестять кількома помахами, вогники тихенько дзенькають
  function rustle(k = 1) {
    if (!ready()) return; const t = ac.currentTime + .01;
    for (let i = 0; i < 7; i++) hiss(t + i * .12 + rnd(0, .05), rnd(.16, .26), 'bandpass', rnd(3200, 5200), rnd(2200, 3200), .7, .03, .2 * k * (1 - i * .11));
    for (let i = 0; i < 6; i++) bell([2093, 2349, 2637, 3136, 3520][i % 5], rnd(.05, .9), .011 * k, .4);
  }
  // м'який шурхіт, поки сніг летить, і кілька приглушених «пух», коли лягає
  function fall() {
    if (!ready()) return; const t = ac.currentTime + .25; hiss(t, 3.6, 'lowpass', 1500, 420, .4, 1.1, .14);
    [2.5, 2.85, 3.05, 3.5, 3.8, 4.3].forEach((d, i) => { const a = t + d + rnd(-.08, .08), v = [1, .7, .85, .6, .5, .35][i], o = ac.createOscillator(); o.frequency.setValueAtTime(135, a); o.frequency.exponentialRampToValueAtTime(58, a + .16); o.connect(env(a, .012, .15 * v, .2)); o.start(a); o.stop(a + .3); hiss(a, .17, 'lowpass', 900, 260, .5, .012, .13 * v); });
  }
  // маленький тракторець гуде «бі-біп», великий снігоочисник — довго й низько
  function horn(big) {
    if (!ready()) return; const len = big ? .75 : .17; (big ? [0] : [0, .24]).forEach(d => { const t = ac.currentTime + .02 + d, f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 1700; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + .015); g.gain.setValueAtTime(.05, t + len - .04); g.gain.linearRampToValueAtTime(.0001, t + len); f.connect(g); g.connect(out); (big ? [147, 185, 220] : [392, 494]).forEach(h => { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = h; o.connect(f); o.start(t); o.stop(t + len + .03); }); });
  }
  // задній хід
  function beep() { if (!ready()) return; const t = ac.currentTime + .01, o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 1150; o.connect(env(t, .01, .045, .22)); o.start(t); o.stop(t + .3); }
  // салют: глухий удар і тріск іскор
  function boom(side = 0, k = 1) {
    if (!ready()) return; const t = ac.currentTime + .01, p = ac.createStereoPanner(), o = ac.createOscillator(), g = env(t, .006, .3 * k, .55); p.pan.value = Math.max(-.7, Math.min(.7, side)); g.disconnect(); g.connect(p); p.connect(out);
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + .4); o.connect(g); o.start(t); o.stop(t + .65); hiss(t, .5, 'lowpass', 1400, 180, .4, .008, .16 * k);
    for (let i = 0; i < 9; i++) hiss(t + .45 + rnd(0, 1), .05, 'highpass', 4200, 3000, .5, .004, rnd(.02, .05) * k);
  }
  // виття вітру; кликати щокадру, без викликів стихає само
  function wind(level) {
    if (!ready()) return; const t = ac.currentTime;
    if (!air) { const mk = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = white; s.loop = true; s.playbackRate.value = rnd(.8, 1.1); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(0, rnd(0, 1.5)); return { s, b, g }; }; air = { a: mk('bandpass', 520, 5), b: mk('bandpass', 880, 7), c: mk('lowpass', 260, .6) }; }
    const set = (n, v, f) => { n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(v, t, .15); n.g.gain.setTargetAtTime(0, t + .5, .15); if (f) n.b.frequency.setTargetAtTime(f, t, .3); };
    set(air.a, .34 * level * (.7 + .3 * Math.sin(t * 1.9)), 470 + 190 * Math.sin(t * 1.1) + 70 * Math.sin(t * 2.9)); set(air.b, .2 * level * (.6 + .4 * Math.sin(t * 1.3 + 2)), 860 + 280 * Math.sin(t * .8 + 1)); set(air.c, .3 * level);
  }
  // «тух-тух-тух»: десять спалахів за секунду, кожен другий тихіший
  function putput() {
    const R = ac.sampleRate, b = ac.createBuffer(1, R, R), d = b.getChannelData(0); let lp = 0;
    for (let p = 0; p < 10; p++) { const at = Math.round((p / 10 + (p % 2 ? .006 : 0)) * R), v = p % 2 ? .72 : 1; for (let n = 0; n < R * .2; n++) { const q = n / R; lp += (Math.random() * 2 - 1 - lp) * .18; d[(at + n) % R] += v * (Math.exp(-q * 24) * Math.sin(TAU * (66 * q + 1.1 * (1 - Math.exp(-q * 30)))) + 1.3 * Math.exp(-q * 48) * lp); } }
    for (let i = 0; i < R; i++) d[i] = Math.tanh(d[i] * 2.1) * .8; return b;
  }
  const TAU = Math.PI * 2;
  function engine(level, load = 0, side = 0, big = false) {
    if (!ready()) return;
    if (!eng) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
      s.buffer = putput(); s.loop = true; f.type = 'lowpass'; f.frequency.value = 1100; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(p); n.buffer = white; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = .5; ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(p); p.connect(out); s.start(); n.start(); eng = { s, g, p, n, ng };
    }
    const t = ac.currentTime, hold = (q, v) => { q.cancelScheduledValues(t); q.setTargetAtTime(v, t, .1); q.setTargetAtTime(0, t + .5, .12); };
    hold(eng.g.gain, (big ? .2 : .13) * level); hold(eng.ng.gain, (big ? .1 : .045) * level * load); eng.p.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, side)), t, .1); eng.s.playbackRate.setTargetAtTime((big ? .62 : .86) + .2 * level + .06 * load, t, .25);
  }
  function stop() { if (air) { const w = air, t = ac.currentTime; air = null; [w.a, w.b, w.c].forEach(n => { n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, .15); n.s.stop(t + 1.2); }); } if (!eng) return; const e = eng, t = ac.currentTime; eng = null; [e.g.gain, e.ng.gain].forEach(q => { q.cancelScheduledValues(t); q.setTargetAtTime(0, t, .12); }); e.s.stop(t + 1); e.n.stop(t + 1); }
  return api;
};
