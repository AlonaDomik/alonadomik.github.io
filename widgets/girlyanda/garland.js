/* Гірлянда зграї: малювання й анімація. Смуга 1920 x 300 угорі прозорого кадру 1920 x 1080.
   Події й збереження стану — в app.js. Тут: Garland(canvas, {snd, crowd, roll, onChange, onFrame, extraSnow, onBig, busy, ny}) */
window.Garland = function (cv, opt = {}) {
  const W = 1920, H = 300, ctx = cv.getContext('2d'), FONT = 'Montserrat, "Segoe UI", system-ui, sans-serif';
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const T = window.Toys(FONT), ORN = .54, BULBS = 57, CROWD = opt.crowd || 10, changed = () => opt.onChange && opt.onChange();
  const COLS = ['#ff5a36', '#ffb21f', '#ff4fc3', '#4fdcff', '#a56bff', '#6dff8a', '#fff0b0', '#ff7ba8'];
  let S = 1, now = 0, last = 0, gale = 0;
  const asleep = () => performance.now() / 1000 - now > 1.5;      // джерело зараз не малюється (сховане в OBS)

  // ---------- геометрія ----------
  // Середина кадру (компас, таймер рейду, вкладки меню) лишається майже порожньою: провис лише 5 px.
  const MID = [736, 1188];
  const sw = [[-24, 150, 8, 12, 34], [150, 338, 12, 10, 27], [338, 548, 10, 12, 38], [548, 736, 12, 4, 62], [736, 886, 4, 0, 5], [886, 1038, 0, 0, 5], [1038, 1188, 0, 4, 5], [1188, 1350, 4, 13, 60], [1350, 1516, 13, 10, 54], [1516, 1706, 10, 10, 30], [1706, 1944, 10, 8, 24]]
    .map(([x0, x1, y0, y1, d]) => ({ x0, x1, y0, y1, d, mid: d < 12, o: 0, v: 0, q: 0, u: 0, len: (x1 - x0) * (1 + 2.6 * (d / (x1 - x0)) ** 2), n: 0 }));
  { const L = sw.reduce((s, a) => s + a.len, 0); let acc = 0, put = 0; sw.forEach(s => { acc += s.len; s.n = Math.round(acc / L * BULBS) - put; put += s.n; }); }
  const at = (s, t) => [mix(s.x0, s.x1, t) + s.o * Math.sin(Math.PI * t), mix(s.y0, s.y1, t) + 4 * (s.d + s.q) * t * (1 - t)];
  const bulbs = [];
  sw.forEach(s => { for (let i = 0; i < s.n; i++) { const t = (i + .5) / s.n, x = mix(s.x0, s.x1, t); bulbs.push({ s, t, x0: x, mid: s.mid, x, y: 0, r: 0, on: 0, col: '#fff', nick: '', id: '', seen: 0, ph: rnd(0, TAU), pulse: 0, gold: 0 }); } });
  // спершу запалюються бічні вогники, середина — останньою
  // вогники за головою шпіца на донат-цілі глядачам не видно, тому вони останні
  const HID = opt.hid || [1700, 1866]; bulbs.forEach(b => b.low = b.x0 > HID[0] && b.x0 < HID[1] ? 2 : b.mid ? 1 : 0);
  const fade = bulbs.slice().sort((a, b) => Math.abs(a.x0 - 962) - Math.abs(b.x0 - 962)); fade.forEach((b, i) => b.last = i);      // новорічний відлік: гаснуть від країв до середини
  const fill = bulbs.slice().sort((a, b) => a.low - b.low || (a.x0 * 7919) % 101 - (b.x0 * 7919) % 101);
  // місця для іграшок: big — обидва вільні проміжки обабіч середини, туди йдуть донати й бітси
  const slots = [[52, 34, 0], [114, 40, 0], [176, 32, 0], [400, 44, 0], [468, 47, 0], [524, 34, 0], [588, 52, 1], [648, 64, 1], [702, 42, 1], [1226, 46, 1], [1284, 62, 1], [1404, 58, 1], [1462, 56, 1], [1550, 34, 0], [1616, 38, 0]]
    .map(([x, y, big]) => ({ x, y, big, item: null })), STAR = [1346, 42];

  // ---------- статичні шари ----------
  const layer = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.scale(S, S); g.lineCap = 'round'; g.lineJoin = 'round'; return [c, g]; };
  let fir = null, front = null, snow = null;
  function twig(g, R, x, y, a, len, bend, nl, tone, white) {
    const N = Math.max(6, Math.round(len / 1.9)), P = []; let px = x, py = y, q = a;
    for (let i = 0; i <= N; i++) { P.push([px, py, q]); px += Math.cos(q) * len / N; py += Math.sin(q) * len / N; q += bend / N; }
    g.strokeStyle = '#3b2a1c'; g.lineWidth = 2; g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.stroke();
    const needles = (col, w, test, k) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); P.forEach(([a, b, q], i) => { const f = i / N, l = nl * (1 - f * .5) * k; [-1, 1].forEach(s => { const an = q + s * (.95 - f * .45) + (R() - .5) * .3; if (!test(an, f)) return; g.moveTo(a, b); g.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); }); }); g.stroke(); };
    const c = [['#0a2b2b', '#10403a', '#1b5b4d'], ['#0e3835', '#1a5a4c', '#2f8068']][tone];
    needles(c[0], 2.5, () => 1, 1.06); needles(c[1], 1.8, () => 1, 1); needles(c[2], 1.3, () => R() < .7, .92);
    if (white) { needles('rgba(196,226,234,.9)', 1.9, an => Math.sin(an) < .55 && R() < white, .98); needles('rgba(244,252,255,.95)', 1.3, an => Math.sin(an) < .25 && R() < white, .9); }
  }
  function spray(g, R, x, y, a, len, tone, white) {
    const bend = (Math.PI / 2 - a) * .16, k = len / 70;
    for (let i = 4; i > 0; i--) { const f = .14 + i * .17, s = i % 2 ? 1 : -1, q = a + bend * f; [s, -s].forEach(z => twig(g, R, x + Math.cos(q) * len * f, y + Math.sin(q) * len * f, q + z * (.62 - f * .2), len * (.52 - f * .34), bend * .4, 8.5 * k + 2.5, tone, white)); }
    twig(g, R, x, y, a, len, bend, 9 * k + 3, tone, white);
  }
  function rebuild() {
    const R = seeded(20261227); let f, m, s; [fir, f] = layer(); [front, m] = layer(); [snow, s] = layer();
    const inMid = x => x > MID[0] - 10 && x < MID[1] + 10;
    {
      // тонка хвойна бахрома вздовж усього краю
      for (let x = -30; x < W + 30; x += 19) { const mid = inMid(x), dir = R() < .5 ? 0 : Math.PI, q = dir + (dir ? -1 : 1) * (.1 + R() * .16); twig(f, R, x, mid ? -13 : -5 + R() * 3, mid ? q * .5 + (dir ? Math.PI * .5 : 0) : q, 46 + R() * 22, dir ? -.12 : .12, mid ? 8 : 12, 0, mid ? .5 : .6); }
      // пучки гілок там, де гірлянда «прив'язана»
      [[-8, 56], [72, 40], [150, 50], [246, 36], [338, 46], [446, 46], [548, 66], [640, 56], [696, 32], [1228, 32], [1284, 56], [1350, 72], [1434, 60], [1516, 58], [1612, 46], [1706, 48], [1810, 36], [1926, 60]].forEach(([x, L], i) => {
        const A = [[.2, 1.12], [2.94, 1.12], [.62, 1.02], [2.52, 1.02], [1.06, .86], [2.08, .86], [1.57, .8]];
        A.forEach(([a, k], j) => spray(f, R, x + (R() - .5) * 12, -13, a + (R() - .5) * .2, L * k * (1.06 + R() * .2), j < 4 ? 0 : 1, .62));
        if (i % 2 === 0) [.44, 2.72].forEach(a => spray(m, R, x + (R() - .5) * 20, -12, a + (R() - .5) * .3, L * (.92 + R() * .2), 1, .7));
      });
    }
    // сніг: м'яка шапка вздовж краю, товща над гілками
    const thick = x => { const w = 3.2 + 2 * Math.sin(x * .021) + 1.6 * Math.sin(x * .057 + 1) + 1.1 * Math.sin(x * .13 + 2); let k = inMid(x) ? .45 : 1; const d = Math.min(Math.abs(x - MID[0]), Math.abs(x - MID[1])); if (d < 50) k = mix(.7, k, d / 50); return Math.max(1.6, (w + 5.5) * k); };
    const cap = (g, k, col, dy) => { g.fillStyle = col; g.beginPath(); g.moveTo(-5, -5); for (let x = -5; x <= W + 5; x += 3) g.lineTo(x, thick(x) * k + dy); g.lineTo(W + 5, -5); g.closePath(); g.fill(); };
    cap(s, 1.5, 'rgba(110,150,190,.55)', 1.4); cap(s, 1.45, '#cfe4f2', 0); cap(s, 1.18, '#eaf5fb', 0); cap(s, .8, '#ffffff', 0);
    // бурульки (в середині їх немає)
    for (let x = 14; x < W; x += 24 + R() * 56) { if (inMid(x + 12) || inMid(x - 12)) continue; const l = 9 + R() * 17, w = 2.2 + R() * 1.6, y = thick(x) * 1.4 - 2; const q = s.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(232,247,255,.95)'); q.addColorStop(1, 'rgba(150,215,255,.4)'); s.fillStyle = q; s.beginPath(); s.moveTo(x - w, y); s.quadraticCurveTo(x - w * .3, y + l * .6, x, y + l); s.quadraticCurveTo(x + w * .5, y + l * .5, x + w, y); s.closePath(); s.fill(); }
  }
  function fit() {
    const r = cv.getBoundingClientRect(); if (!r.width) return false; const w = Math.round(clamp(r.width * Math.min(devicePixelRatio || 1, 2), 640, 3840));
    if (Math.abs(w - cv.width) > 1) { cv.width = w; cv.height = Math.round(w * H / W); S = w / W; rebuild(); } return !!fir;
  }

  // ---------- звук (sound.js) ----------
  const snd = opt.snd, bell = (...a) => snd && snd.bell(...a), chime = a => a.forEach((f, i) => bell(f, i * .09));

  // ---------- стан ----------
  const arm = new Image(); arm.src = 'arm.webp';
  const glows = {}; function glow(col) { if (glows[col]) return glows[col]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, col); q.addColorStop(.16, col + 'cc'); q.addColorStop(.45, col + '3a'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return glows[col] = c; }
  let parts = [], tags = [], queue = [], job = null, star = null, falls = [], ord = 1, energy = 0, blaze = 0, deadAt = -99, wave = null, level = .3, roll = null, nextRoll = 20, wasFull = false, partyAt = -999;
  const shouts = new Map();
  const flakes = Array.from({ length: 16 }, (_, i) => ({ x: i % 2 ? rnd(0, 720) : rnd(1200, W), y: rnd(0, 280), v: rnd(16, 34), r: rnd(1.1, 2.4), p: rnd(0, TAU) }));
  const push = (x, k) => sw.forEach(s => { const c = (s.x0 + s.x1) / 2, d = Math.abs(c - x); if (d < 260) { const f = (1 - d / 260) * k * (s.mid ? .25 : 1); s.v += f * (c < x ? -1 : 1) * 40 + rnd(-1, 1) * f * 14; s.u += f * 46; } });
  function burst(x, y, n, cols, sp = 150) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(.25, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 170, life: 1, d: rnd(.9, 1.8), s: rnd(1.6, 4), c: pick(cols), k: 0 }); } }
  // підписи ніколи не стають у середину кадру й не закривають обличчя у вебці
  function tag(a, b, x, y, col, dur = 4.2, size = 21) {
    const side = x > 1516; if (side) { x -= 30; y = b ? 36 : 54; } tags = tags.filter(t => Math.abs(t.x - x) > 150 || Math.abs(t.y - y) > 30); tags.push({ a, b, x, y, col, t: now, dur, size, side }); }
  function snowfall(k = 1) { if (level < .12) return; if (snd) snd.rustle(Math.min(1, k)); const n = Math.round(150 * k * level); for (let i = 0; i < n; i++) { let x = rnd(0, W); if (x > MID[0] - 10 && x < MID[1] + 10 && Math.random() < .85) x = x < 962 ? rnd(560, 730) : rnd(1195, 1500); parts.push({ x, y: rnd(2, 14), vx: rnd(-14, 14), vy: rnd(0, 40), g: rnd(150, 300), life: 1, d: rnd(.55, 1.05), s: rnd(2, 6.5), c: pick(['#fff', '#eaf5fb', '#d5e8f4']), k: 1 }); } level = Math.max(.1, level * .3); }

  // ---------- малювання ----------
  function orn(it, x, y, rot, k = 1) {
    const s = T.make[it.type](it), z = T.SIZE[it.type] * k * (it.k || 1) * ORN, q = T.GLOW[it.type], gc = typeof q === 'function' ? q(it) : q;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); if (gc) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .42 + .1 * Math.sin(now * 2 + x); const r = s.h * z * .8; ctx.drawImage(glow(gc), -r, s.h * z * .52 - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.scale(z, z); ctx.shadowColor = 'rgba(0,8,16,.55)'; ctx.shadowBlur = 5 * S; ctx.shadowOffsetY = 2 * S; ctx.drawImage(s.c, -s.w / 2, -4, s.w, s.h); ctx.restore(); return s.h * z;
  }
  const RIGHT = 1500, FACE = [165, 365];   // правіше — донат-ціль; між 165 і 365 — обличчя у вебці
  function drawTag(t) {
    const e = now - t.t, a = clamp(e * 5, 0, 1) * clamp((t.dur - e) * 2.4, 0, 1); if (a <= 0) return; ctx.save(); ctx.globalAlpha = a;
    let z = t.size; const f1 = () => `800 ${z}px ${FONT}`, f2 = () => `700 ${z * .84}px ${FONT}`, wide = () => { ctx.font = f1(); const p = ctx.measureText(t.a).width; ctx.font = f2(); return Math.max(p, t.b ? ctx.measureText(t.b).width : 0) + 28; };
    let w = wide(); while (w > 300 && z > 13) { z--; w = wide(); }
    const h = t.b ? z * 2.1 + 14 : z + 15; let x = t.x; if (x > FACE[0] && x < FACE[1]) x = x < 265 ? 96 : 464;
    x = t.side ? Math.min(x - w / 2, 1600 - w / 2) : clamp(x, w / 2 + 8, RIGHT - w / 2); if (x < 962) x = Math.min(x, MID[0] - 6 - w / 2); else x = Math.max(x, MID[1] + 6 + w / 2);
    const y = t.y + h / 2 - 16 + (1 - ease(clamp(e * 4, 0, 1))) * -8; ctx.fillStyle = 'rgba(24,10,44,.9)'; ctx.strokeStyle = t.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, t.b ? 16 : h / 2); ctx.fill(); ctx.stroke();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = f1(); ctx.fillText(t.a, x, t.b ? y - z * .48 : y + 1); if (t.b) { ctx.fillStyle = '#ffc79a'; ctx.font = f2(); ctx.fillText(t.b, x, y + z * .62); } ctx.restore();
  }
  function bulb(b, lit, k) {
    const z = b.mid ? .5 : 1; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.scale(z, z);
    ctx.fillStyle = '#1b2a26'; ctx.fillRect(-3.2, -1, 6.4, 7); ctx.beginPath(); ctx.moveTo(-4.8, 6); ctx.bezierCurveTo(-7.4, 13, -4, 19, 0, 23); ctx.bezierCurveTo(4, 19, 7.4, 13, 4.8, 6); ctx.closePath();
    ctx.fillStyle = lit ? b.on ? b.col : COLS[bulbs.indexOf(b) % 8] : 'rgba(206,222,240,.5)'; ctx.globalAlpha = lit ? .35 + .65 * clamp(k, 0, 1) : 1; ctx.fill(); ctx.globalAlpha = 1;
    if (!lit) { ctx.strokeStyle = 'rgba(240,248,255,.45)'; ctx.lineWidth = 1; ctx.stroke(); } if (b.gold && lit) { ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2.2; ctx.stroke(); }
    ctx.fillStyle = `rgba(255,255,255,${lit ? .85 * clamp(k, .2, 1) : .5})`; ctx.beginPath(); ctx.ellipse(-1.6, 10.5, 1.5, 3.4, .2, 0, TAU); ctx.fill(); ctx.restore();
  }
  const NEED = { face: 1, ball: 1, glass: 1, crystal: 1, gift: 1, star: 1 };         // ці іграшки вішає лапка Апероль
  function step(t, dt) {
    energy *= Math.exp(-dt / 9); blaze = Math.max(0, blaze - dt); level = Math.min(1, level + dt / 330);   // за 5 хвилин гілки знову засніжені
    sw.forEach((s, i) => { const m0 = s.mid ? 3 : 17, amp = (s.mid ? .5 : 1) * (2 + Math.min(energy, 1) * 6), to = Math.sin(t * .8 + i * .9) * amp; s.v += (-(s.o - to - gale * m0 * (.8 + .5 * Math.sin(t * 2.1 + i) + .35 * Math.sin(t * 6.7 + i * 2))) * 26 - s.v * 2.3) * dt; if (gale > .05) s.u += Math.sin(t * 8.3 + i * 1.7) * gale * (s.mid ? 60 : 420) * dt; s.o += s.v * dt; s.u += (-s.q * 34 - s.u * 2.6) * dt; s.q += s.u * dt; const m = s.mid ? 3 : 18; s.o = clamp(s.o, -m * 1.4, m * 1.4); s.q = clamp(s.q, -m, m * .8); });
    if (!job && queue.length) { job = queue.shift(); job.t = t; if (opt.busy && opt.busy()) job.paw = false; }   // Апероль за кермом: іграшка з'їжджає на нитці
    if (job) {
      const e = t - job.t, j = job; if (!j.done && e > (j.paw ? 1.05 : .5)) { j.done = true; j.it.t = t; changed(); if (j.it.type === 'star') star = j.it; else j.to.item = j.it; const x = j.x, y = j.y; burst(x, y + 26, j.paw ? 24 : 12, ['#fff', '#ffe9a0', '#ff9f6b', '#ff8ae0', '#8fe9ff']); push(x, j.paw ? .9 : .4); j.it.type === 'star' ? (blaze = Math.max(blaze, 2.2), chime([523, 659, 784, 1047, 1319])) : chime(j.paw ? [659, 784, 1047] : [784, 988]); if (j.it.type === 'glass') { snowfall(.5); if (opt.onBig) opt.onBig(j.it); blaze = Math.max(blaze, 1.6); } tag(j.say[0], j.say[1], x, y + j.h + 14, j.col, 4.6); }
      if (e > (j.paw ? (queue.length > 3 ? 1.9 : 3) : 1.4)) job = null;
    }
    if (wave) { wave.x += dt * 1500;  sw.forEach(s => { const c = (s.x0 + s.x1) / 2; if (wave.x > c && wave.p <= c) { s.u += s.mid ? 14 : 80; s.v += s.mid ? 10 : 60; } }); wave.p = wave.x; if (wave.x > W + 300) { wave = --wave.n > 0 ? { ...wave, x: -200, p: -200 } : null; } }
    shouts.forEach((at, id) => { if (t - at > 120) shouts.delete(id); });
    if (blaze > 0 && Math.random() < dt * 14) { const b = pick(bulbs); if (!b.mid) burst(b.x, b.y + 12, 5, COLS, 90); }
    if (t > nextRoll) { nextRoll = t + (opt.roll || 45); const f = slots.filter(s => s.item && t - s.item.t > 8); if (f.length && !job && t - deadAt > 6) { const s = pick(f), it = s.item; it.t = t - .4; tag(it.nick, '', s.x, s.y + hOf(it) + 13, '#ff8a4a', 3, 18); } }
  }
  const hOf = it => T.make[it.type](it).h * T.SIZE[it.type] * (it.k || 1) * ORN;
  function frame(ts) {
    requestAnimationFrame(frame); if (!fit()) return; const t = ts / 1000, dt = Math.min(.05, Math.max(0, t - last)); last = now = t; step(t, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(fir, 0, 0); ctx.setTransform(S, 0, 0, S, 0, 0); ctx.lineCap = ctx.lineJoin = 'round';
    // дріт: два перекручені кольори
    [[4.2, 'rgba(3,12,12,.75)', 0], [2.6, '#1d5a48', 0], [1.1, '#4e9a7c', -.8]].forEach(([w, c, dy]) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); sw.forEach(s => { for (let i = 0; i <= 18; i++) { const [x, y] = at(s, i / 18); ctx[i || s !== sw[0] ? 'lineTo' : 'moveTo'](x, y + dy); } }); ctx.stroke(); });
    const dead = t - deadAt, ny = opt.ny ? opt.ny.lights(BULBS) : null;
    bulbs.forEach((b, i) => {
      const [x, y] = at(b.s, b.t); b.x = x; b.y = y; b.r = clamp(-b.s.v * .004 - b.s.o * .012, -.5, .5) + Math.sin(t * 1.4 + b.ph) * .06 - gale * (b.mid ? .5 : .85) * (.72 + .28 * Math.sin(t * 7.3 + b.ph));
      let lit = b.on || blaze > 0 || wave, k = .74 + .2 * Math.sin(t * 1.9 + b.ph);
      if (blaze > 0) k = .7 + .6 * Math.max(0, Math.sin(t * 7 - i * .55)); if (wave) { const d = Math.abs(b.x - wave.x); k = (blaze > 0 ? k : b.on ? .55 : 0) + 1.5 * Math.exp(-((d / 190) ** 2)); if (!b.on && k < .08 && blaze <= 0) lit = false; }
      const age = t - b.on; if (b.on && age < 1.2) k += (1.2 - age) * 1.3; if (b.pulse > t) k += (b.pulse - t) * 1.2;
      if (gale > .05) k *= 1 - gale * .55 * (Math.sin(t * 23 + b.ph * 3) > .2 ? 1 : .15); if (dead < 6) { const on = 2 + b.x0 / W * 2.2; k *= dead < .45 ? (Math.sin(dead * 70 + i) > 0 ? 1 : .15) : dead < on ? 0 : dead < on + .25 ? 1.7 : 1; } if (ny !== null) { const was = b.ny !== 0; lit = b.last < ny; k = lit ? .8 + .25 * Math.sin(t * 2.4 + b.ph) + (b.last === ny - 1 ? .5 * Math.abs(Math.sin(t * 9)) : 0) : 0; if (was && !lit) burst(x, y + 12, b.mid ? 5 : 9, [b.on ? b.col : COLS[i % 8], '#fff'], 70); b.ny = lit ? 1 : 0; } else b.ny = 1;
      b.lit = lit && k > .02; b.k = k;
    });
    ctx.globalCompositeOperation = 'lighter';
    bulbs.forEach((b, i) => { if (!b.lit) return; const z = b.mid ? .5 : 1, R = (24 + 15 * Math.min(1.7, b.k)) * z, c = glow(b.on ? b.col : COLS[i % 8]); ctx.globalAlpha = clamp(b.k * .8, 0, 1) * (b.mid ? .7 : 1); ctx.drawImage(c, b.x - R, b.y + 12 * z - R, R * 2, R * 2); if (b.k > 1) { ctx.globalAlpha = clamp((b.k - 1) * .6, 0, .5); ctx.drawImage(c, b.x - R * 1.3, b.y + 12 * z - R * 1.3, R * 2.6, R * 2.6); } });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; bulbs.forEach(b => bulb(b, b.lit, b.k));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(front, 0, 0); ctx.drawImage(snow, 0, 0, cv.width, cv.height * (.35 + .65 * level)); ctx.setTransform(S, 0, 0, S, 0, 0);
    // іграшки
    const near = x => { const s = sw.find(s => x >= s.x0 && x < s.x1) || sw[0]; return s; };
    slots.forEach(s => { const it = s.item; if (!it) return; const a = t - it.t, w = near(s.x), r = clamp(-w.v * .0035 - w.o * .01, -.4, .4) + (a < 4 && a > 0 ? Math.sin(a * 6.5) * .3 * Math.exp(-a * 1.1) : 0) + Math.sin(t * 1.2 + s.x) * .02 - gale * .55 * (.7 + .3 * Math.sin(t * 5.1 + s.x)); ctx.strokeStyle = 'rgba(235,240,245,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(s.x, 6); ctx.lineTo(s.x, s.y); ctx.stroke(); orn(it, s.x + w.o * .5, s.y + w.q * .4, r); });
    if (star) { const z = .56 + .02 * Math.sin(t * 3), q = T.make.star(star); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .8; ctx.drawImage(glow('#ffc04a'), STAR[0] - 62, STAR[1] - 62, 124, 124); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.save(); ctx.translate(...STAR); ctx.rotate(Math.sin(t * 1.1) * .05); ctx.scale(z, z); ctx.shadowColor = 'rgba(0,8,16,.5)'; ctx.shadowBlur = 6 * S; ctx.drawImage(q.c, -75, -79, 150, 150); ctx.restore(); }
    // лапка або нитка
    if (job) { const j = job, e = t - j.t; if (j.paw) { const p = e < .85 ? back(clamp(e / .85, 0, 1)) : e < 1.3 ? 1 : 1 - ease(clamp((e - 1.3) / .6, 0, 1)), py = mix(-130, j.y, p); if (!j.done) orn(j.it, j.x, py, Math.sin(e * 8) * .12, j.it.type === 'star' ? .9 : 1); if (p > .01 && arm.width) { ctx.save(); ctx.translate(j.x + 4, py + 4); ctx.rotate(Math.PI / 2 + Math.sin(e * 5) * .04); ctx.scale(.4, .4); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8 * S; ctx.drawImage(arm, -276, -92); ctx.restore(); } } else if (!j.done) { const y = mix(-70, j.y, back(clamp(e / .5, 0, 1))); ctx.strokeStyle = 'rgba(235,240,245,.8)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(j.x, 0); ctx.lineTo(j.x, y); ctx.stroke(); orn(j.it, j.x, y, 0); } }
    // сніжинки фоловерів
    falls = falls.filter(f => t - f.t < 5); falls.forEach(f => { const e = t - f.t, a = clamp(e * 3, 0, 1) * clamp((5 - e) * 1.2, 0, 1), y = 14 + ease(clamp(e / 4, 0, 1)) * 92, x = f.x + Math.sin(e * 1.7) * 16; ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('#8fdcff'), x - 40, y - 40, 80, 80); ctx.globalCompositeOperation = 'source-over'; ctx.translate(x, y); ctx.rotate(e * .5); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -19); ctx.moveTo(0, -10); ctx.lineTo(-5, -15); ctx.moveTo(0, -10); ctx.lineTo(5, -15); ctx.stroke(); } ctx.restore(); });
    // сніг і частинки
    ctx.fillStyle = '#fff'; flakes.forEach(f => { f.y += f.v * dt; f.x += Math.sin(t + f.p) * 8 * dt; if (f.y > 285) { f.y = 0; f.x = Math.random() < .5 ? rnd(0, 720) : rnd(1200, W); } ctx.globalAlpha = .6 * clamp(Math.min(f.y / 30, (285 - f.y) / 150), 0, 1); ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); });
    parts = parts.filter(p => (p.life -= p.d * dt * .9) > 0); parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.k) p.vy *= .985; ctx.globalAlpha = clamp(p.life * 1.5, 0, 1) * clamp((295 - p.y) / 90, 0, 1); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (p.k ? .75 : .6), 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
    tags = tags.filter(g => t - g.t < g.dur); tags.forEach(drawTag);
    if (opt.onFrame) opt.onFrame(t, dt);
  }

  // ---------- дії ----------
  const RANK = { orange: 0, cookie: 1, face: 1.5, gift: 2, crystal: 2.5, ball: 3, glass: 4 }, EDGE = { face: '#19b5f2', orange: '#ff9a2e', cookie: '#e09a4c', gift: '#a45cff', ball: '#ff6a2b', glass: '#ff4fc3', star: '#ffc53a' };
  const paid = it => RANK[it.type] >= 2.5;
  // Місце для іграшки: спершу вільне, потім те, де висить найменш важлива й найстаріша. Донати й бітси місце отримують завжди.
  const isFace = (it, who) => it && it.type === 'face' && [it.id, String(it.nick).toLowerCase()].includes(who);
  function place(it) {
    if (it.type === 'face') { const own = slots.find(s => isFace(s.item, it.id)); if (own) return own; }      // у глядача один шарик, повторний висить там само
    const busy = queue.concat(job && !job.done ? [job] : []).map(j => j.to), open = slots.filter(s => !busy.includes(s)), big = paid(it) ? 1 : 0, must = big || it.type === 'face', order = (a, b) => RANK[a.item.type] - RANK[b.item.type] || a.item.ord - b.item.ord;
    const f = open.filter(s => !s.item), same = f.filter(s => s.big === big && !(it.type === 'face' && s.x > 1516)); if (same.length) return pick(same);
    const weak = open.filter(s => s.item && RANK[s.item.type] <= RANK[it.type]).sort(order), here = weak.filter(s => s.big === big);
    if (big && here.length && !paid(here[0].item)) return here[0]; if (f.length) return pick(f); return here[0] || weak[0] || (must ? open.filter(s => s.item).sort(order)[0] : null) || null;
  }
  function settle(j) { j.it.t = -99; j.it.type === 'star' ? star = j.it : j.to.item = j.it; }
  // темні кольори ніків робимо яскравішими, щоб вогник було видно
  function bright(hex, seed) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLS[h % COLS.length]; }
    let v = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16)); const lum = v[0] * .3 + v[1] * .59 + v[2] * .11, m = Math.max(...v);
    if (m < 40) return '#fff0b0'; v = v.map(x => x * 255 / m); const k = clamp((130 - lum) / 200, 0, .45); return '#' + v.map(x => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0')).join('');
  }
  // команда «сніг»: якщо можна, це ще одна порція донизу, інакше сиплеться лише з гілок
  const shed = k => { if (!(opt.extraSnow && opt.extraSnow())) snowfall(k); };
  const api = {
    // порція снігу з гілок (раз на 5 хвилин, рахує ground.js)
    wind(v) { gale = v; }, drop() { level = Math.max(level, .5); snowfall(1); sw.forEach(s => { s.u += s.mid ? 8 : 46; }); },
    // повідомлення в чаті: новий глядач отримує вогник, знайомий спалахує.
    // Усі вогники зайняті: новому дістається вогник того, хто найдовше мовчить. first — перше повідомлення на каналі взагалі.
    light(id, nick, col, first) {
      const quiet = asleep(), own = bulbs.find(b => b.on && b.id === id); if (!quiet) energy = Math.min(1.4, energy + .13);
      if (own) { own.seen = ord++; own.nick = nick; if (!quiet) { own.pulse = now + 1.1; push(own.x0, .22); } return; }
      const b = fill.find(b => !b.on) || bulbs.filter(b => b.low < 2).reduce((a, c) => c.seen < a.seen ? c : a);
      Object.assign(b, { id, nick, col: bright(col, id), seen: ord++, on: quiet ? -99 : now || .001, gold: first ? 1 : 0 });
      if (!quiet) { push(b.x0, .3); bell(1175, 0, .03); if (!b.low) { burst(b.x, b.y + 12, first ? 22 : 8, [b.col, '#fff'], first ? 150 : 90); tag(nick, first ? 'вперше у зграї!' : '', b.x0, b.y + 46, first ? '#ffd35c' : b.col, first ? 5 : 2.4, first ? 21 : 18); } else if (first) tag(nick, 'вперше у зграї!', 1350, 168, '#ffd35c', 5); }
      if (!wasFull && bulbs.every(b => b.on)) { wasFull = true; if (!quiet) { api.party(); tag('Гірлянда повна!', `горять усі ${BULBS} вогників`, 1350, 168, '#ffc53a', 6); } }
      changed();
    },
    // іскри біля вогника глядача (бітси)
    spark(id) { const b = bulbs.find(b => b.on && b.id === id); if (b && !asleep()) { b.pulse = now + 2; push(b.x0, .5); burst(b.x, b.y + 12, 22, ['#ecd9ff', '#a866ff', '#5ff0e4', '#fff'], 190); bell(1568, 0, .04); } },
    // it: {type: ball | glass | crystal | orange | cookie | gift | star, nick, n, c, k}; why — другий рядок підпису
    hang(it, why) {
      if (it.type === 'face' && !it.col) { const b = bulbs.find(b => b.on && b.id === it.id); if (b) it.col = b.col; }      // обідок шарика кольору вогника глядача
      const top = it.type === 'star', to = top ? { x: STAR[0], y: STAR[1] } : place(it); if (!to) return; it.ord = ord++;
      const j = { it, to, x: to.x, y: top ? 4 : to.y, h: top ? 134 : hOf(it), say: [it.nick, why], paw: !!NEED[it.type], col: it.type === 'crystal' ? T.GEMGLOW[it.c || 0] : EDGE[it.type] };
      const vip = j => j.it.type === 'star' || paid(j.it), i = vip(j) ? queue.findIndex(q => !vip(q)) : -1; i < 0 ? queue.push(j) : queue.splice(i, 0, j);
      if (asleep()) while (queue.length > 3) settle(queue.shift()); changed();
    },
    // модератор знімає шарик глядача
    unface(who) { who = String(who || '').toLowerCase(); slots.forEach(s => { if (isFace(s.item, who)) { if (!asleep()) burst(s.x, s.y + 30, 14, ['#fff', '#d5e8f4'], 90); s.item = null; } }); queue = queue.filter(j => !isFace(j.it, who)); tags = tags.filter(t => String(t.a).toLowerCase() !== who); changed(); },
    shout(id) {
      if (asleep() || now - partyAt < 90) return; shouts.set(id, now); bell(523 + 40 * shouts.size, 0, .04);
      if (shouts.size >= CROWD) return api.party(); tag('засвітись!', `кричать ${shouts.size} з ${CROWD}`, 1350, 168, '#ffb21f', 6);
    },
    party() { shouts.clear(); if (asleep()) return; partyAt = now; blaze = 7; energy = 1.4; snowfall(.7); sw.forEach(s => { s.u += s.mid ? 10 : 60; }); chime([523, 659, 784, 1047, 1319]); },
    // 00:00: усе спалахує
    newyear() { deadAt = -99; blaze = 16; energy = 1.4; level = Math.max(level, .8); snowfall(1.2); wave = { x: -200, p: -200, n: 3 }; sw.forEach(s => { s.u += s.mid ? 12 : 90; }); },
    follow(nick) { if (asleep() || falls.length > 3) return; const x = wave || falls.length % 2 ? rnd(590, 670) : rnd(1290, 1410); falls.push({ x, t: now }); tag(nick, 'тепер зі зграєю', x, 158, '#8fdcff', 4.8); chime([1047, 1319]); },
    raid(nick, n, storm) { if (asleep()) return; wave = { x: -200, p: -200, n: 3 }; energy = 1.4; snowfall(1); if (!storm) tag(nick, n > 0 ? `рейд: ${n}` : 'рейд!', 1350, 168, '#ffc02e', 7, 25); chime([392, 523, 659, 784]); },
    death() { if (asleep() || now - deadAt < 2.5) return; deadAt = now; push(960, 1); push(300, .8); push(1600, .8); },
    shake() { if (asleep()) return; level = Math.max(level, .6); shed(1.2); sw.forEach(s => { s.u += s.mid ? 12 : 90; s.v += rnd(-1, 1) * (s.mid ? 12 : 90); }); },
    clear() { slots.forEach(s => s.item = null); bulbs.forEach(b => Object.assign(b, { on: 0, id: '', nick: '', seen: 0, gold: 0, pulse: 0 })); star = null; queue = []; job = null; tags = []; shouts.clear(); wasFull = false; blaze = 0; level = .3; changed(); },
    // знімок для відновлення після перезавантаження джерела; те, що ще в черзі, вважаємо вже повішеним
    save() {
      const clean = ({ type, nick, n, c, k, ord, id, a, col }) => ({ type, nick, n, c, k, ord, id, a, col }), items = new Map(slots.map((s, i) => [i, s.item]).filter(e => e[1])); let top = star;
      (job && !job.done ? [job] : []).concat(queue).forEach(j => { j.it.type === 'star' ? top = j.it : items.set(slots.indexOf(j.to), j.it); });
      return { ord, wasFull, level, star: top && clean(top), items: [...items].map(([i, it]) => [i, clean(it)]), bulbs: bulbs.map((b, i) => b.on ? [i, b.id, b.nick, b.col, b.seen, b.gold] : 0).filter(Boolean) };
    },
    restore(d) {
      ord = d.ord || 1; wasFull = !!d.wasFull; level = clamp(+d.level || .3, .1, 1); if (d.star) star = { ...d.star, t: -99 };
      (d.items || []).forEach(([i, it]) => { if (slots[i] && T.make[it.type]) slots[i].item = { ...it, t: -99 }; });
      (d.bulbs || []).forEach(([i, id, nick, col, seen, gold]) => { if (bulbs[i]) Object.assign(bulbs[i], { on: -99, id, nick, col, seen, gold }); });
    },
    info: () => ({ lit: bulbs.filter(b => b.on).length, gold: bulbs.filter(b => b.gold).length, items: slots.filter(s => s.item).map(s => s.item.type + (s.item.n || '')), queue: queue.length, star: star && star.nick, shouts: shouts.size, falls: falls.length, dark: now - deadAt < 6, wave: !!wave, blaze: blaze > 0, level: +level.toFixed(2) })
  };
  const first = new Promise(r => { arm.onload = arm.onerror = r; });
  api.ready = Promise.all([first, document.fonts ? Promise.race([document.fonts.load('800 21px Montserrat', 'Зграя'), new Promise(r => setTimeout(r, 1500))]).catch(() => 0) : 0]).then(() => requestAnimationFrame(frame));
  return api;
};
