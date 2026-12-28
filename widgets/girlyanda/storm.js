/* Завірюха на весь екран і великий снігоочисник, за кермом якого Апероль. Коли й що показувати, вирішує ground.js. */
window.Storm = function ({ make, put, lg, rg, paw, W, H, FONT }) {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  // ---------- завірюха ----------
  const far = Array.from({ length: 1100 }, () => ({ x: rnd(0, W), y: rnd(-60, H), vx: rnd(720, 1150), vy: rnd(110, 300) })), mid = Array.from({ length: 420 }, () => ({ x: rnd(0, W), y: rnd(-60, H), vx: rnd(1150, 1750), vy: rnd(160, 420) })), near = Array.from({ length: 34 }, () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(1700, 2500), vy: rnd(150, 380), r: rnd(16, 46) }));
  let clouds = null, frost = null, dot = null;
  function build() {
    { const [c, g] = canvas(1024, 512); for (let i = 0; i < 70; i++) { const x = rnd(0, 1024), y = rnd(-20, 532), r = rnd(50, 170), a = rnd(.05, .2); [-1024, 0, 1024].forEach(d => { const q = g.createRadialGradient(x + d, y, 0, x + d, y, r); q.addColorStop(0, `rgba(240,247,255,${a})`); q.addColorStop(1, 'rgba(240,247,255,0)'); g.fillStyle = q; g.save(); g.translate(0, y); g.scale(1, .45); g.translate(0, -y); g.fillRect(x + d - r, y - r, r * 2, r * 2); g.restore(); }); } clouds = c; }
    { const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.35, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); dot = c; }
    // іній: біліє по кутах, від країв ростуть голочки
    { const [c, g] = canvas(1280, 720), q = g.createRadialGradient(640, 360, 330, 640, 360, 760); q.addColorStop(0, 'rgba(225,240,252,0)'); q.addColorStop(.55, 'rgba(225,240,252,.2)'); q.addColorStop(1, 'rgba(240,248,255,.9)'); g.fillStyle = q; g.fillRect(0, 0, 1280, 720); g.lineCap = 'round';
      const fern = (x, y, a, l, d) => { if (l < 5) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = `rgba(250,253,255,${.22 + d * .1})`; g.lineWidth = .6 + d * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (d > 0) for (let i = 1; i < 6; i++) { const f = i / 6; [-1, 1].forEach(s => fern(x + (X - x) * f, y + (Y - y) * f, a + s * 1.02, l * .36 * (1.1 - f * .6), d - 1)); } };
      for (let i = 0; i < 64; i++) { const e = i % 4, u = Math.random() ** .6 * .5, f = Math.random() < .5 ? u * .8 : 1 - u * .8, x = e < 2 ? f * 1280 : e === 2 ? 0 : 1280, y = e === 0 ? 0 : e === 1 ? 720 : f * 720, a = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][e] + rnd(-.5, .5), corner = Math.abs(f - .5) * 2; fern(x, y, a, rnd(30, 60) + 90 * corner * Math.random(), 2); } frost = c; }
  }
  // I — сила вітру 0..1, ice — іній 0..1
  function draw(g, t, dt, I, ice, title) {
    if (!clouds) build(); g.clearRect(0, 0, W, H); const gust = 1 + .28 * Math.sin(t * 1.9) + .14 * Math.sin(t * 5.3);
    if (I > .01) {
      g.fillStyle = `rgba(214,228,244,${.27 * I})`; g.fillRect(0, 0, W, H);
      [[330, 1, 0, 1.15], [760, .85, -90, 1.5], [1250, .6, -40, 1.25]].forEach(([v, a, y, k], i) => { const w = W * [1, 1.35, 1.8][i], o = (t * v) % w; g.globalAlpha = a * I; for (let x = o - w; x < W; x += w) g.drawImage(clouds, x, y, w + 1, H * k); }); g.globalAlpha = 1; g.lineCap = 'round';
      const lines = (L, k, w, a) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); const n = L.length * Math.min(1, I * 1.2) | 0; for (let i = 0; i < n; i++) { const f = L[i]; f.x += f.vx * gust * dt; f.y += (f.vy + 230 * Math.sin(t * 2.3 + f.x * .0052 + f.vx * .01)) * dt; if (f.x > W + 70) { f.x = rnd(-160, -40); f.y = rnd(-160, H); } if (f.y > H + 30) f.y = -20; else if (f.y < -170) f.y = H; g.moveTo(f.x, f.y); g.lineTo(f.x - f.vx * k * gust, f.y - (f.vy + 230 * Math.sin(t * 2.3 + f.x * .0052 + f.vx * .01)) * k); } g.stroke(); };
      lines(far, .0045, 2.6, .8 * I); lines(mid, .0075, 5, .88 * I);
      near.forEach(f => { f.x += f.vx * gust * dt; f.y += f.vy * dt; if (f.x > W + 90) { f.x = rnd(-400, -90); f.y = rnd(-100, H); } g.globalAlpha = .5 * I; g.drawImage(dot, f.x - f.r * 1.7, f.y - f.r * .8, f.r * 3.4, f.r * 1.6); }); g.globalAlpha = 1;
    }
    if (ice > .01) { g.globalAlpha = Math.min(1, ice); g.drawImage(frost, 0, 0, W, H); g.globalAlpha = 1; }
    if (title && title.a > 0) {
      const x = W / 2 + Math.sin(t * 17) * 2 * I, y = title.y || 372, fit = (s, z, w, max) => { do g.font = `${w} ${z}px ${FONT}`; while (g.measureText(s).width > max && (z -= 2) > 20); };
      g.save(); g.globalAlpha = title.a; g.translate(x, y); g.rotate(Math.sin(t * 2.3) * .008); g.scale(title.k, title.k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const s = title.big; fit(s, 118, 900, 1200); g.strokeStyle = 'rgba(30,10,54,.92)'; g.lineWidth = 22; g.strokeText(s, 0, 0); g.fillStyle = lg(g, 0, -52, 0, 52, '#ffffff', '#d9efff', '#7cc4ff'); g.fillText(s, 0, 0);
      title.names.forEach((n, i) => { const z = title.names.length > 1 ? 40 : 52; fit(n, z, 800, 1050); const w = g.measureText(n).width + 56, yy = 104 + i * 74; g.fillStyle = 'rgba(30,10,54,.92)'; g.strokeStyle = '#ff8a4a'; g.lineWidth = 3; g.beginPath(); g.roundRect(-w / 2, yy - 34, w, 68, 34); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillText(n, 0, yy + 2); }); g.restore();
    }
  }

  // ---------- великий снігоочисник ----------
  // нуль — земля, вісь x за напрямком руху; корма -232, ротор спереду до 326
  const R = 45, OUT = [296, -246]; let P = null;
  const windowPath = g => { g.beginPath(); g.moveTo(60, -214); g.lineTo(140, -214); g.quadraticCurveTo(149, -214, 151, -206); g.lineTo(168, -132); g.quadraticCurveTo(169, -124, 161, -124); g.lineTo(62, -124); g.quadraticCurveTo(54, -124, 54, -132); g.lineTo(54, -206); g.quadraticCurveTo(54, -214, 60, -214); g.closePath(); };
  function parts(A) {
    const orange = (g, y0, y1) => lg(g, 0, y0, 0, y1, '#ffb47c', '#ff7a2a', '#ee4f10', '#a62a05');
    const stripes = (g, x, y, w, h) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 3); g.clip(); g.fillStyle = '#ffc02e'; g.fillRect(x, y, w, h); g.fillStyle = '#23202c'; for (let i = -h; i < w + h; i += 24) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + 12, y + h); g.lineTo(x + i + 12 + h, y); g.lineTo(x + i + h, y); g.fill(); } g.restore(); };
    const chute = make(196, -290, 130, 184, g => {
      const tube = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(262, -112); g.bezierCurveTo(256, -160, 232, -200, 252, -230); g.quadraticCurveTo(266, -250, 296, -246); g.stroke(); };
      tube(36, '#5a1c06'); tube(31, '#f0590f'); tube(12, 'rgba(255,190,140,.75)'); g.strokeStyle = '#39424f'; g.lineWidth = 7; [[-262, -140, 0]].forEach(() => { g.beginPath(); g.moveTo(240, -150); g.lineTo(272, -156); g.moveTo(228, -198); g.lineTo(262, -202); g.stroke(); });
      g.fillStyle = '#2b303b'; g.beginPath(); g.ellipse(296, -246, 6, 17, .1, 0, TAU); g.fill();
    });
    const body = make(-262, -300, 486, 302, g => {
      g.fillStyle = '#262a35'; g.beginPath(); g.roundRect(-228, -74, 446, 28, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-224, -72, 438, 3);
      // прапорець
      g.strokeStyle = '#d5dbe4'; g.lineWidth = 3; g.beginPath(); g.moveTo(-216, -186); g.lineTo(-222, -274); g.stroke(); g.fillStyle = '#ff4fc3'; g.beginPath(); g.moveTo(-222, -274); g.quadraticCurveTo(-240, -272, -260, -260); g.quadraticCurveTo(-240, -254, -220.5, -246); g.closePath(); g.fill(); g.fillStyle = '#fff'; paw(g, -234, -261, .48);
      // кузов
      g.fillStyle = orange(g, -188, -64); g.beginPath(); g.roundRect(-234, -188, 270, 124, 14); g.fill(); g.strokeStyle = 'rgba(110,26,0,.7)'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = 'rgba(255,255,255,.38)'; g.beginPath(); g.roundRect(-226, -184, 254, 5, 3); g.fill(); stripes(g, -226, -88, 254, 14);
      // кабіна
      g.fillStyle = orange(g, -230, -64); g.beginPath(); g.moveTo(38, -64); g.lineTo(38, -214); g.quadraticCurveTo(38, -230, 54, -230); g.lineTo(146, -230); g.quadraticCurveTo(162, -230, 166, -214); g.lineTo(186, -130); g.lineTo(212, -124); g.quadraticCurveTo(220, -122, 220, -112); g.lineTo(220, -64); g.closePath(); g.fill(); g.strokeStyle = 'rgba(110,26,0,.7)'; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.96)'; paw(g, 78, -92, 1.15); g.fillStyle = '#39424f'; g.beginPath(); g.roundRect(146, -110, 20, 5, 2.5); g.fill(); g.fillStyle = 'rgba(60,10,0,.6)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(182, -112 + i * 10, 22, 4, 2); g.fill(); }
      // дах, проблискова планка
      g.fillStyle = '#2b303b'; g.beginPath(); g.roundRect(72, -240, 68, 11, 4); g.fill();
      // сніг на кузові й даху
      const cap = (x0, x1, y) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x0, y + 6); for (let x = x0; x <= x1; x += 8) g.lineTo(x, y - 6 - 3 * Math.sin(x * .07)); g.lineTo(x1, y + 6); for (let x = x1; x >= x0; x -= 16) g.quadraticCurveTo(x - 4, y + 10 + 4 * Math.sin(x), x - 16, y + 3); g.closePath(); g.fill(); }; cap(-232, 32, -188);
      // крила
      [-178, -78, 122].forEach(x => { g.fillStyle = '#7d2004'; g.beginPath(); g.arc(x, -44, R + 9, Math.PI * 1.02, -Math.PI * .02); g.arc(x, -44, R + 1, -Math.PI * .02, Math.PI * 1.02, true); g.closePath(); g.fill(); });
      g.fillStyle = '#5a6472'; g.beginPath(); g.ellipse(217, -100, 7, 12, 0, 0, TAU); g.fill(); g.fillStyle = rg(g, 219, -100, 0, 219, -100, 11, '#fff', '#fff3b8', '#ffd35c'); g.beginPath(); g.ellipse(219, -100, 5.4, 9.6, 0, 0, TAU); g.fill();
    });
    const cab = make(50, -220, 124, 100, g => { windowPath(g); g.fillStyle = lg(g, 0, -214, 0, -124, '#2b1a52', '#6b46a8'); g.fill(); g.fillStyle = '#3c2470'; g.beginPath(); g.roundRect(60, -180, 17, 60, 7); g.fill(); });
    const glass = make(48, -222, 128, 104, g => { g.save(); windowPath(g); g.clip(); g.fillStyle = 'rgba(190,230,255,.12)'; g.fillRect(48, -222, 128, 104); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(66, -222); g.lineTo(82, -222); g.lineTo(64, -120); g.lineTo(48, -120); g.fill(); g.restore(); windowPath(g); g.strokeStyle = '#2b303b'; g.lineWidth = 5; g.stroke(); });
    const drum = make(200, -134, 136, 136, g => {
      g.fillStyle = '#39424f'; g.beginPath(); g.roundRect(196, -72, 46, 14, 4); g.fill(); g.fillStyle = lg(g, 0, -130, 0, 0, '#ff8f45', '#ee4f10', '#96260a'); g.beginPath(); g.moveTo(222, -118); g.quadraticCurveTo(224, -130, 238, -130); g.lineTo(304, -126); g.quadraticCurveTo(334, -92, 330, -2); g.lineTo(222, -2); g.closePath(); g.fill(); g.strokeStyle = 'rgba(90,20,0,.8)'; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = '#12151c'; g.beginPath(); g.arc(274, -60, 53, 0, TAU); g.fill(); stripes(g, 226, -10, 104, 8);
    });
    const ring = make(212, -122, 124, 124, g => { g.strokeStyle = lg(g, 222, -112, 326, -8, '#eef3f7', '#98a4b2', '#4b5664', '#c6d0da'); g.lineWidth = 7; g.beginPath(); g.arc(274, -60, 53, 0, TAU); g.stroke(); });
    const fan = make(-54, -54, 108, 108, g => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.fillStyle = lg(g, 0, -48, 0, 0, '#ffe08a', '#ffac1c', '#c26a04'); g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-20, -24, -5, -49); g.lineTo(11, -46); g.quadraticCurveTo(-2, -24, 7, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(80,40,0,.6)'; g.lineWidth = 1; g.stroke(); g.restore(); } g.fillStyle = '#ee4f10'; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(-2, -2, 4, 0, TAU); g.fill(); });
    P = { chute, body, cab, glass, drum, ring, fan };
  }
  function plate(hero) {
    return make(-228, -182, 258, 92, g => {
      g.fillStyle = lg(g, 0, -178, 0, -96, '#4a1c70', '#2e1049'); g.beginPath(); g.roundRect(-224, -178, 250, 82, 12); g.fill(); g.strokeStyle = lg(g, -224, 0, 26, 0, '#ff7e29', '#ff4fc3', '#66e4ff'); g.lineWidth = 3.4; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; const fit = (s, z, w) => { do g.font = `${w} ${z}px ${FONT}`; while (g.measureText(s).width > 230 && --z > 13); }; fit(hero.nick, 34, 900); g.fillStyle = '#fff'; g.fillText(hero.nick, -99, -149); fit(hero.sub, 24, 800); g.fillStyle = '#ffb27a'; g.fillText(hero.sub, -99, -116);
    });
  }
  const BUL = ['#ff4fc3', '#4fdcff', '#ffb21f', '#6dff8a', '#a56bff'];
  function big(g, x, Y, t, A, sign) {
    if (!P) parts(A); const buzz = Math.sin(t * 33) * .9, sway = Math.sin(t * 3.4); g.save(); g.translate(x, Y);
    g.fillStyle = 'rgba(10,16,40,.38)'; g.beginPath(); g.ellipse(30, 0, 290, 8, 0, 0, TAU); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter'; const c = g.createLinearGradient(220, 0, 640, 0); c.addColorStop(0, 'rgba(255,240,180,.4)'); c.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = c; g.beginPath(); g.moveTo(222, -108); g.lineTo(640, -190); g.lineTo(640, 0); g.lineTo(222, -92); g.closePath(); g.fill(); g.restore();
    g.save(); g.translate(0, buzz); g.rotate(sway * .003); put(g, P.chute); put(g, P.body); put(g, P.cab);
    g.save(); windowPath(g); g.clip(); g.translate(84, -14 + Math.sin(t * 8) * 1.2); g.scale(1.22, 1.22); put(g, A.body); g.strokeStyle = '#20242e'; g.lineWidth = 4.6; g.beginPath(); g.ellipse(50, -92, 5.5, 15, -.5, 0, TAU); g.stroke(); put(g, A.ruff); g.save(); g.translate(20, -92); g.rotate(sway * .05); g.translate(-20, 92); put(g, A.head); g.restore(); g.save(); g.translate(0, -5); put(g, A.pawL); g.restore(); g.restore();
    put(g, P.glass); put(g, sign);
    // вогники вздовж кузова й мигалки
    for (let i = 0; i < 13; i++) { const bx = -222 + i * 20, by = -183 + 4 * Math.sin((i + .5) * 1.57) ** 2, k = .55 + .45 * Math.sin(t * 7 - i * .9), col = BUL[i % 5]; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .6 * k; g.fillStyle = rg(g, bx, by, 0, bx, by, 14, col, col + '00'); g.fillRect(bx - 14, by - 14, 28, 28); g.restore(); g.fillStyle = col; g.beginPath(); g.ellipse(bx, by, 3, 4.4, 0, 0, TAU); g.fill(); }
    [[86, 0], [126, Math.PI]].forEach(([bx, ph]) => { const on = Math.sin(t * 10 + ph) > 0; g.fillStyle = on ? '#ffd84a' : '#c9780c'; g.beginPath(); g.arc(bx, -240, 8, Math.PI, 0); g.fill(); if (on) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(g, bx, -244, 0, bx, -244, 56, 'rgba(255,190,40,.8)', 'rgba(255,170,20,0)'); g.fillRect(bx - 58, -302, 116, 116); g.restore(); } });
    g.restore();
    [-178, -78, 122].forEach(wx => { g.save(); g.translate(wx, -R); g.scale(R / 35, R / 35); g.rotate(x / R); put(g, A.big); g.restore(); });
    put(g, P.drum); g.save(); g.translate(274, -60); g.rotate(t * 13); put(g, P.fan); g.restore(); put(g, P.ring); g.restore();
  }
  // струмінь снігу з труби
  function jet(g, x, Y, t, k) {
    if (!(k > .02) || !dot) return; const X = x + OUT[0] + 4, y = Y + OUT[1], bz = (f, a, b, c, d) => (1 - f) ** 3 * a + 3 * (1 - f) ** 2 * f * b + 3 * (1 - f) * f * f * c + f ** 3 * d; g.save();
    for (let i = 0; i < 46; i++) { const f = (i / 46 + t * 1.25) % 1, q = Math.sin(i * 12.99) * .5, w = (15 + 62 * f) * (1 + q * .4), px = bz(f, X, X + 90, X + 210, X + 400), py = bz(f, y, y - 44, y - 92, y + 96) + q * 74 * f; g.globalAlpha = k * .9 * (1 - f) ** .8; g.drawImage(dot, px - w, py - w, w * 2, w * 2); } g.restore();
  }
  return { draw, big, jet, plate, OUT };
};
