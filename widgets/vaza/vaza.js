/* Побажання з вази: Апероль дістає з вази побажання й розгортає його на екрані.
   Vaza(canvas, {img, sound}) → show({nick, num, text, hot}), draw(t) */
window.Vaza = function (cv, opt = {}) {
  const W = 1500, H = 640, K = .66, OX = 22, OY = 616 - 861 * K, TAU = Math.PI * 2, ctx = cv.getContext('2d'), F = 'Nunito, "Segoe UI", sans-serif', FU = 'Montserrat, "Segoe UI", sans-serif';
  const L = { tail: [26, 531], body: [180, 360], ruff: [415, 388], head: [80, 83], eyes: [319, 280], pawL: [333, 510], gift: [343, 561] };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), P = (e, a, b) => clamp((e - a) / (b - a), 0, 1), back = t => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2, mix = (a, b, k) => a + (b - a) * k;
  const T = { in: .6, dip: 1.0, out: 2.2, lift: 2.75, open: 3.55 }, img = {}, snd = opt.sound;
  // сувій: лівий край у лапці
  const PX = 512, PY = 164, PW = 940, PH = 292;
  let queue = [], cur = null, last = 0, S = 1;

  const load = n => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = (opt.src || (q => '../yalynka/' + q + '.webp'))(n); img[n] = i; });
  function size(w) { cv.width = Math.round(w); cv.height = Math.round(w * H / W); S = cv.width / W; }

  // рівномірний перенос: найвужча ширина, за якої рядків не більшає; короткі слова не лишаються в кінці рядка
  function wrap(text, max) {
    const ws = text.replace(/(^| )([а-яіїєґА-ЯІЇЄҐ]{1,2}) /g, '$1$2\u00a0').replace(/(\u00a0)([а-яіїєґ]{1,2}) /g, '$1$2\u00a0').split(' '), go = m => { const o = []; let l = ''; ws.forEach(w => { const n = l ? l + ' ' + w : w; if (l && ctx.measureText(n).width > m) { o.push(l); l = w; } else l = n; }); o.push(l); return o; };
    const base = go(max).length; let m = max; while (m > max * .5 && go(m - 14).length === base && go(m - 14).every(l => ctx.measureText(l).width <= max)) m -= 14; return go(m);
  }
  function plan(j) { const fit = n => { for (let s = n < 3 ? 66 : 58; s > 34; s -= 2) { ctx.font = `800 ${s}px ${F}`; const l = wrap(j.text, PW - 252); if (l.length <= n && l.length * s * 1.2 < PH - 62 && l.every(q => ctx.measureText(q).width <= PW - 250)) return [s, l]; } return null; };
    const two = fit(2), three = fit(3) || fit(4); [j.size, j.lines] = two && two[0] >= 48 ? two : three; j.hold = clamp(5.5 + j.text.length * .055, 7.5, 11); }

  // ---------- малюнки ----------
  function roll(x, y, a, len, r, col, k = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#fffefa'); g.addColorStop(.45, '#fbf3e0'); g.addColorStop(1, '#d8c7a3');
    ctx.fillStyle = g; ctx.strokeStyle = 'rgba(120,96,60,.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-len / 2, -r); ctx.lineTo(len / 2, -r); ctx.ellipse(len / 2, 0, r * .42, r, 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-len / 2, r); ctx.ellipse(-len / 2, 0, r * .42, r, 0, Math.PI / 2, -Math.PI / 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2c6'; ctx.beginPath(); ctx.ellipse(len / 2, 0, r * .42, r, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(len / 2, 0, r * .2, r * .52, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(-7, -r - 1, 14, r * 2 + 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-7, -r - 1, 14, r * .7); ctx.restore();
  }
  const C = ['#ff5a36', '#8a4bff', '#ffb21f', '#ff4fa3', '#33b6e8'], VX = 742, VR = 596;     // ваза в координатах малюнка Апероль
  const IN = Array.from({ length: 21 }, (_, i) => { const q = Math.sin(i * 12.9898) * 43758.5453, r = q - Math.floor(q), row = Math.floor(i / 5), n = i % 5; return { x: (n - 2) * 38 + (row % 2 ? 17 : -8) + r * 12, y: 832 - row * 39 - r * 9, a: (r - .5) * 1.7 + (n - 2) * .13, c: C[(i * 3 + row) % 5], f: r * 9 }; });
  function bowl(g) { g.beginPath(); g.moveTo(VX - 92, VR); g.bezierCurveTo(VX - 84, VR + 52, VX - 146, VR + 86, VX - 146, VR + 158); g.bezierCurveTo(VX - 146, VR + 232, VX - 96, 858, VX - 58, 858); g.lineTo(VX + 58, 858); g.bezierCurveTo(VX + 96, 858, VX + 146, VR + 232, VX + 146, VR + 158); g.bezierCurveTo(VX + 146, VR + 86, VX + 84, VR + 52, VX + 92, VR); }
  function vaseBack(t, shake) {
    ctx.fillStyle = 'rgba(50,40,110,.3)'; ctx.beginPath(); ctx.ellipse(VX, 860, 108, 12, 0, 0, TAU); ctx.fill();
    ctx.save(); bowl(ctx); ctx.closePath(); const g = ctx.createLinearGradient(VX - 146, 0, VX + 146, 0); g.addColorStop(0, 'rgba(205,190,255,.62)'); g.addColorStop(.5, 'rgba(235,240,255,.34)'); g.addColorStop(1, 'rgba(150,200,255,.6)'); ctx.fillStyle = g; ctx.fill(); ctx.clip();
    IN.forEach((s, i) => roll(VX + s.x + shake * 7 * Math.sin(t * 21 + s.f), s.y - shake * 9 * Math.abs(Math.sin(t * 15 + s.f)), s.a + shake * .25 * Math.sin(t * 17 + s.f), 92, 15, s.c)); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(VX, VR, 92, 17, 0, Math.PI, TAU); ctx.stroke();
  }
  function vaseFront() {
    ctx.save(); bowl(ctx); ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(70,40,130,.55)'; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(VX, VR, 92, 17, 0, 0, Math.PI); ctx.strokeStyle = 'rgba(70,40,130,.5)'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(VX - 118, VR + 126); ctx.quadraticCurveTo(VX - 128, VR + 160, VX - 112, VR + 204); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(VX + 120, VR + 130); ctx.quadraticCurveTo(VX + 126, VR + 150, VX + 122, VR + 172); ctx.stroke();
    // стрічка з бантом
    const y = VR + 37; ctx.strokeStyle = '#ff6a2b'; ctx.lineWidth = 17; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(VX - 87, y - 8); ctx.quadraticCurveTo(VX, y + 20, VX + 87, y - 8); ctx.stroke(); ctx.strokeStyle = 'rgba(255,220,150,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(VX - 88, y - 13); ctx.quadraticCurveTo(VX, y + 14, VX + 88, y - 13); ctx.stroke();
    ctx.fillStyle = '#ffb21f'; ctx.strokeStyle = '#b8630a'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.moveTo(VX, y + 6); ctx.bezierCurveTo(VX + s * 18, y - 24, VX + s * 58, y - 26, VX + s * 54, y + 4); ctx.bezierCurveTo(VX + s * 56, y + 30, VX + s * 18, y + 26, VX, y + 6); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(VX + s * 3, y + 10); ctx.lineTo(VX + s * 34, y + 52); ctx.lineTo(VX + s * 18, y + 50); ctx.lineTo(VX + s * 10, y + 58); ctx.closePath(); ctx.fill(); ctx.stroke(); }); ctx.beginPath(); ctx.arc(VX, y + 6, 11, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function ball(x, y, r, n) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -r - 17, 7, 0, TAU); ctx.stroke(); ctx.fillStyle = '#ffc53a'; ctx.beginPath(); ctx.roundRect(-13, -r - 11, 26, 16, 4); ctx.fill();
    const g = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r); g.addColorStop(0, '#b98bff'); g.addColorStop(.55, '#7a3cf0'); g.addColorStop(1, '#45189c'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-r * .42, -r * .5, r * .2, r * .12, -.7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `900 ${n > 99 ? 40 : 48}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, 0, 4); ctx.restore();
  }
  function chili(x, y, k, n, a = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); ctx.translate(-21, -17); const g = ctx.createLinearGradient(7, 8, 32, 32); g.addColorStop(0, '#ff6a4a'); g.addColorStop(.5, '#e8202f'); g.addColorStop(1, '#a30d22'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(7, 12); ctx.bezierCurveTo(7, 7, 19, 7, 19, 12); ctx.bezierCurveTo(19, 21, 24, 27, 35, 29); ctx.bezierCurveTo(20, 35, 6, 26, 7, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10.5, 13); ctx.quadraticCurveTo(10.5, 20, 15, 25); ctx.stroke(); ctx.fillStyle = '#3f9b3a'; ctx.beginPath(); ctx.ellipse(13, 9.4, 6.6, 2.7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3f9b3a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(13, 9); ctx.quadraticCurveTo(13, 3.4, 19, 2.6); ctx.stroke(); ctx.restore();
    if (n) { ctx.fillStyle = '#a30d22'; ctx.font = `900 46px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + 78); }
  }
  function heart(x, y, r, a, col) { ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, r * .9); ctx.bezierCurveTo(-r * 1.5, -r * .2, -r * .7, -r * 1.2, 0, -r * .4); ctx.bezierCurveTo(r * .7, -r * 1.2, r * 1.5, -r * .2, 0, r * .9); ctx.fill(); ctx.restore(); }

  function paper(j, e, k, t) {
    if (k <= 0) return; const w = Math.max(24, PW * k), hot = j.hot; ctx.save(); ctx.translate(PX, PY + PH / 2); ctx.rotate(-.012); ctx.translate(0, -PH / 2);
    ctx.save(); ctx.shadowColor = 'rgba(20,6,46,.5)'; ctx.shadowBlur = 26 * S; ctx.shadowOffsetY = 10 * S; const g = ctx.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, hot ? '#fff1ee' : '#fffdf7'); g.addColorStop(1, hot ? '#ffd9d6' : '#f6ebd4'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, PH); ctx.restore();
    ctx.setLineDash([13, 9]); ctx.strokeStyle = hot ? '#d8606a' : '#a58f66'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(w, 13); ctx.moveTo(0, PH - 13); ctx.lineTo(w, PH - 13); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.beginPath(); ctx.rect(0, -60, w - 8, PH + 120); ctx.clip();
    if (hot) chili(116, 128, 3.5, j.num, .06 * Math.sin(t * 3)); else ball(116, PH / 2 + 12, 55, j.num);
    ctx.font = `800 ${j.size}px ${F}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const lh = j.size * 1.2, y0 = PH / 2 - (j.lines.length - 1) * lh / 2 + 3; let i = 0;
    j.lines.forEach((l, q) => { let x = 206; l.split(' ').forEach(word => { const a = P(e, T.lift + .45 + i * .07, T.lift + .8 + i * .07); i++; ctx.globalAlpha = a; ctx.fillStyle = hot ? '#5c0a1e' : '#2a1250'; ctx.fillText(word, x, y0 + q * lh + (1 - ease(a)) * 16); x += ctx.measureText(word + ' ').width; }); }); ctx.restore();
    // закручені краї
    const curl = x => { const r = 15, q = ctx.createLinearGradient(x - r, 0, x + r, 0); q.addColorStop(0, hot ? '#e9a9a6' : '#d9c8a4'); q.addColorStop(.4, '#fffefa'); q.addColorStop(1, hot ? '#e09a98' : '#cbb88f'); ctx.fillStyle = q; ctx.strokeStyle = hot ? 'rgba(150,40,50,.6)' : 'rgba(120,96,60,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - r, -9, r * 2, PH + 18, 9); ctx.fill(); ctx.stroke(); }; curl(w); curl(0); ctx.restore();
  }
  function plate(j, a, t) {
    if (a <= 0) return; const lab = j.hot ? 'Побажання з перчиком для' : 'Побажання для'; let s = 42; ctx.save(); ctx.globalAlpha = clamp(a * 1.5, 0, 1); ctx.font = `800 26px ${FU}`; const w1 = ctx.measureText(lab).width; ctx.font = `900 ${s}px ${FU}`; while (s > 26 && ctx.measureText(j.nick).width > 470) ctx.font = `900 ${--s}px ${FU}`; const w2 = ctx.measureText(j.nick).width, w = w1 + w2 + 78, x = PX + 40, y = PY - 40, k = .8 + .2 * back(clamp(a, 0, 1));
    ctx.translate(x + w / 2, y); ctx.scale(k, k); ctx.translate(-w / 2, 0); const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#ff7e29'); g.addColorStop(.55, j.hot ? '#ff2d55' : '#ff3df0'); g.addColorStop(1, j.hot ? '#ffb21f' : '#66e4ff');
    ctx.fillStyle = 'rgba(32,10,54,.95)'; ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(0, -36, w, 72, 36); ctx.fill(); ctx.stroke(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#e6cfff'; ctx.font = `800 26px ${FU}`; ctx.fillText(lab, 30, 2); ctx.fillStyle = '#ffc53a'; ctx.font = `900 ${s}px ${FU}`; ctx.fillText(j.nick, 30 + w1 + 16, 2); ctx.restore();
  }

  // ---------- сцена ----------
  const REST = .5, DIP = .6, HOLD = -.27;
  function scene(j, t) {
    const e = t - j.t, end = T.open + j.hold, x = e - end, gone = P(x, .45, 1), a = P(e, 0, .45) * (1 - gone), open = back(P(e, T.lift, T.open)) * (1 - ease(P(x, 0, .5)));
    if (x > 1) return false; ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - ease(P(e, 0, T.in))) * 70 + ease(gone) * 70);
    const down = ease(P(e, T.in, T.dip)), up = ease(P(e, T.out, T.lift)), rum = P(e, T.dip, T.dip + .15) * (1 - P(e, T.out - .15, T.out + .1)), arm = mix(mix(REST - .75 * Math.sin(Math.PI * P(e, T.in * .6, T.dip)), DIP, down), HOLD, up) + rum * .07 * Math.sin(t * 19), len = mix(mix(.86, 1.27, down), 1.13, up);
    ctx.save(); ctx.translate(OX, OY); ctx.scale(K, K); const part = n => ctx.drawImage(img[n], L[n][0], L[n][1]);
    ctx.fillStyle = 'rgba(50,40,110,.3)'; ctx.beginPath(); ctx.ellipse(270, 862, 170, 14, 0, 0, TAU); ctx.ellipse(500, 862, 160, 13, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(262, 770); ctx.rotate(Math.sin(t * (open > .5 ? 11 : 3.4)) * (open > .5 ? .08 : .035)); ctx.translate(-262, -770); part('tail'); ctx.restore(); part('body'); part('gift'); vaseBack(t, rum);
    ctx.save(); ctx.translate(483, 494 + rum * 5 * Math.sin(t * 19)); ctx.rotate(arm); ctx.scale(len, 1);
    if (e > T.out - .2 && open <= .02) { ctx.save(); ctx.translate(222, 6); ctx.scale(1 / len, 1); ctx.rotate(-arm + mix(-.9, 1.57, up)); roll(0, 0, 0, 104, 17, j.hot ? '#e8202f' : '#8a4bff', 1.45); ctx.restore(); }
    if (open <= .02) ctx.drawImage(img.arm, -49, -80.5); ctx.restore(); vaseFront(); ctx.restore();
    paper(j, e, open, t);
    // лапка тримає край сувою, тому малюється поверх нього
    ctx.save(); ctx.translate(OX, OY); ctx.scale(K, K); if (open > .02) { ctx.save(); ctx.translate(483, 494); ctx.rotate(arm); ctx.scale(len, 1); ctx.drawImage(img.arm, -49, -80.5); ctx.restore(); } part('ruff'); part('pawL');
    const read = P(e, T.open, T.open + .3) * (1 - P(x, -.2, 0)); ctx.save(); ctx.translate(340, 520); ctx.rotate(.05 * down * (1 - up) + .02 * Math.sin(t * 1.6) + (open > .5 ? .02 * Math.sin(t * 6) * read : 0)); ctx.translate(-340, -520); part('head'); if ((j.hot && read > .3) || (t % 3.7 < .16)) part('eyes'); ctx.restore(); ctx.restore();
    plate(j, P(e, .25, .75) * (1 - P(x, 0, .35)), t);
    // іскорки над вазою, а для перчика — сердечка
    if (open > .6) for (let i = 0; i < 9; i++) { const q = (t * .32 + i / 9) % 1, hx = PX + 60 + (i * 397 % (PW - 90)), hy = PY + PH - 6 - q * (PH + 70) * .34 + 34; if (j.hot) heart(PX + PW - 20 - (i * 131 % 230) + 12 * Math.sin(i * 2.4 + t * 1.5), PY - 14 - q * 112, 11 + i % 3 * 5, Math.sin(q * Math.PI) * .95, ['#ff2d55', '#ff7ba8', '#e8202f'][i % 3]); else { ctx.save(); ctx.globalAlpha *= Math.sin(q * Math.PI); ctx.fillStyle = ['#ffc53a', '#fff', '#ff9be8'][i % 3]; ctx.translate(hx, PY + PH + 34 + 26 * Math.sin(i * 1.9) * .6 - q * 30); const r = 5 + i % 3 * 3; ctx.beginPath(); for (let n = 0; n < 8; n++) { const u = n / 8 * TAU, d = n % 2 ? r * .36 : r; ctx.lineTo(Math.cos(u) * d, Math.sin(u) * d); } ctx.fill(); ctx.restore(); } }
    ctx.restore(); return true;
  }
  function draw(t) {
    // поки сцена схована, час для побажання стоїть: після повернення він дограє з того ж місця
    if (cur && t - last > 1.2) cur.t += t - last; last = t; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); if (!cur && queue.length) { cur = queue.shift(); cur.t = t; plan(cur); if (opt.onStart) opt.onStart(cur); }
    if (!cur) return false; const e = t - cur.t, step = e > T.open - .5 ? 3 : e > T.lift - .5 ? 2 : e > T.dip ? 1 : 0;
    if (snd && step > (cur.step || 0)) { cur.step = step; if (step === 1) { snd.rustle(.8); setTimeout(() => snd.rustle(.6), 420); setTimeout(() => snd.rustle(.7), 860); } else if (step === 2) snd.rustle(1); else (cur.hot ? [523, 659, 784, 698, 880] : [659, 784, 988, 1319]).forEach((f, i) => snd.bell(f, i * .11, .07)); }
    ctx.setTransform(S, 0, 0, S, 0, 0); if (!scene(cur, t)) { cur = null; return queue.length > 0; } return true;
  }
  return { W, H, size, draw, show(o) { queue.push({ nick: String(o.nick || '').slice(0, 25), num: +o.num, text: o.text, hot: !!o.hot }); }, stop() { queue = []; cur = null; }, wait: () => queue.length, busy: () => !!cur,
    ready: Promise.all(['tail', 'body', 'ruff', 'head', 'arm', 'pawL', 'eyes', 'gift'].map(load).concat(document.fonts ? [Promise.race([Promise.all([`800 40px Nunito`, `900 40px Nunito`, `800 26px Montserrat`, `900 40px Montserrat`].map(f => document.fonts.load(f, 'Побажання a1'))), new Promise(r => setTimeout(r, 4000))])] : [])) };
};
