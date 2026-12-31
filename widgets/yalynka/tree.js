/* Ялинка зграї: малювання й анімація. Сцена 1130 x 1440, масштабується під розмір джерела в OBS.
   Події й збереження стану — в app.js. Тут: Tree(canvas, {sound, crowd, onChange, ny}) */
window.Tree = function (cv, opt = {}) {
  const W = 1130, H = 1440, OY = 360, CX = 645, SY = -222, ctx = cv.getContext('2d');
  const calm = false, CROWD = opt.crowd || 10, changed = () => opt.onChange && opt.onChange();
  const FONT = 'Montserrat, "Segoe UI", system-ui, sans-serif';
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixv = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t), back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

  // ---------- картинки ----------
  const img = {}, L = { tail: [26, 531], body: [180, 360], ruff: [415, 388], head: [80, 83], eyes: [319, 280], pawL: [333, 510], gift: [343, 561] };
  const load = n => new Promise(r => { const i = new Image(); i.onload = () => { img[n] = i; r(); }; i.onerror = r; i.src = n + '.webp'; });
  let style = opt.style || 'snow', S = 1, base = null, now = 0, last = 0;

  // ---------- звук ----------
  let ac = null, soundOn = !!opt.sound;
  function bell(f, delay = 0, vol = .06, dur = .9) {
    if (!soundOn) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      [[1, 1], [2.01, .4], [3.02, .16]].forEach(([k, v]) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
        o.frequency.value = f * k; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur / k);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur);
      });
    } catch (e) { soundOn = false; }
  }
  const chime = a => a.forEach((f, i) => bell(f, i * .09));

  // ---------- геометрія ялинки ----------
  // Габарити: TREE - масштаб ялинки, DOG - масштаб Апероль (0.74 було спочатку), ORN - масштаб прикрас
  const TREE = 1.35, DOG = .592, ORN = 1.18, mx = x => CX + (x - 600) * TREE, my = y => 990 + (y - 990) * TREE;
  const half = y => { const f = clamp((862 - y) / 694, 0, 1) ** (1 / .93); return 322 * (1 - f) ** .92 + 30; };
  const byDog = (x, y) => (y > 735 && x < 425) || (y > 560 && x < 345);
  const bulbs = [], wires = [];
  [205, 285, 378, 482, 594, 708, 822].forEach((y, r) => {
    const w = half(y) * .9, flip = r % 2 ? -1 : 1, A = [600 - w, y - 8 * flip], B = [600 + w, y + 14 * flip], C = [600, y + 34 + w * .16];
    const pts = [], n = Math.max(3, Math.round(w * 2 / 40));
    for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([(1 - t) ** 2 * A[0] + 2 * (1 - t) * t * C[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * C[1] + t * t * B[1]]); }
    wires.push(pts.map(([x, y]) => [mx(x), my(y)]));
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = mx((1 - t) ** 2 * A[0] + 2 * (1 - t) * t * C[0] + t * t * B[0]), yy = my((1 - t) ** 2 * A[1] + 2 * (1 - t) * t * C[1] + t * t * B[1]);
      if (!byDog(x, yy)) bulbs.push({ x, y: yy + 9, r, on: 0, col: '#fff', nick: '', id: '', seen: 0, ph: Math.random() * TAU, pulse: 0 });
    }
  });
  bulbs.sort((a, b) => b.r - a.r || ((a.x * 7919) % 101) - ((b.x * 7919) % 101));

  // новорічний відлік: вогники гаснуть знизу вгору, останні — під зіркою
  bulbs.slice().sort((a, b) => a.r - b.r || Math.abs(a.x - CX) - Math.abs(b.x - CX)).forEach((b, i) => b.last = i); const NY = opt.ny;

  const slots = [
    [572, 252, 0], [640, 262, 0], [528, 338, 0], [604, 352, 0], [676, 336, 0],
    [496, 428, 0], [566, 456, 1], [644, 440, 0], [714, 424, 0],
    [478, 526, 0], [546, 556, 1], [630, 562, 1], [708, 540, 0], [778, 522, 0],
    [566, 648, 1], [650, 662, 1], [738, 648, 1], [818, 626, 0],
    [536, 742, 0], [606, 756, 1], [690, 756, 1], [778, 740, 1], [856, 714, 0],
    [564, 834, 0], [644, 846, 1], [734, 842, 1], [820, 824, 1], [896, 800, 0],
    [484, 630, 0], [488, 830, 0]
  ].map(([x, y, big]) => ({ x: mx(x), y: my(y), big, item: null }));

  // ---------- прикраси (спрайти 2x, точка підвісу вгорі) ----------
  const cache = {};
  function sprite(key, w, h, draw) {
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = w * 2.4; c.height = h * 2.4;
    const g = c.getContext('2d'); g.scale(2.4, 2.4); g.lineJoin = g.lineCap = 'round'; draw(g, w, h);
    return cache[key] = { c, w, h };
  }
  const lg = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
  const rg = (g, x, y, r, X, Y, R, ...s) => { const q = g.createRadialGradient(x, y, r, X, Y, R); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
  function cap(g, x, y) {
    g.strokeStyle = '#ffe9a8'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 6, 4.5, 0, TAU); g.stroke();
    g.fillStyle = lg(g, x - 9, 0, x + 9, 0, '#a8651a', '#ffe9a0', '#b87420'); g.beginPath(); g.roundRect(x - 9, y - 2, 18, 10, 2.5); g.fill();
  }
  function paw(g, x, y, k) {
    g.beginPath(); g.ellipse(x, y + 5 * k, 9.5 * k, 7.5 * k, 0, 0, TAU);
    [[-12, -3, -.5], [-4.6, -9.5, -.15], [4.6, -9.5, .15], [12, -3, .5]].forEach(([a, b, r]) => { g.moveTo(x + a * k, y + b * k); g.ellipse(x + a * k, y + b * k, 3.7 * k, 5 * k, r, 0, TAU); });
  }
  const BALL = [['#ff9a52', '#f2400f', '#a81a0a'], ['#ff8ad8', '#d81b98', '#8a0f78'], ['#8fe9ff', '#1b8fe0', '#1548a8'], ['#ffe79a', '#eda312', '#b06a08'], ['#d3a5ff', '#7d35e0', '#4a18a0']];
  const GEM = [['#ecd9ff', '#a866ff', '#5b22b8'], ['#dcfffa', '#35d6cb', '#0c7c8c'], ['#ffe3ee', '#ff5a9c', '#a8125a']], GEMGLOW = ['#b98bff', '#5ff0e4', '#ff7fb4'];
  const make = {
    ball: o => sprite('ball' + (o.c || 0), 92, 108, g => {
      const [a, b, d] = BALL[o.c || 0], x = 46, y = 63, r = 38;
      g.fillStyle = rg(g, x - 13, y - 16, 3, x, y, r, a, b, b, d); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.save(); g.clip();
      g.fillStyle = 'rgba(255,226,140,.92)'; g.beginPath(); g.ellipse(x, y - 13, r * 1.02, 6, 0, 0, TAU); g.ellipse(x, y + 20, r * .92, 5, 0, 0, TAU); g.fill();
      g.fillStyle = b; g.beginPath(); g.ellipse(x, y - 17, r * 1.02, 6, 0, 0, TAU); g.ellipse(x, y + 16.5, r * .92, 5, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,236,170,.96)'; paw(g, x, y + 2, 1.02); g.fill();
      g.strokeStyle = 'rgba(200,240,255,.4)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r - 4, .2, 1.2); g.stroke(); g.restore();
      g.fillStyle = 'rgba(255,255,255,.78)'; g.beginPath(); g.ellipse(x - 16, y - 21, 9, 5, -.7, 0, TAU); g.fill(); cap(g, x, y - r - 3);
    }),
    glass: () => sprite('glass', 104, 142, g => {
      g.strokeStyle = '#ffd76a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(52, 6); g.lineTo(26, 32); g.moveTo(52, 6); g.lineTo(78, 32); g.stroke(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(52, 7, 4.5, 0, TAU); g.fill();
      const bowl = () => { g.beginPath(); g.moveTo(20, 30); g.bezierCurveTo(14, 66, 22, 92, 52, 94); g.bezierCurveTo(82, 92, 90, 66, 84, 30); g.closePath(); };
      g.fillStyle = 'rgba(210,240,255,.28)'; bowl(); g.fill(); g.save(); g.clip();
      g.fillStyle = lg(g, 0, 44, 0, 94, '#ffb52e', '#ff6a10', '#d92a05'); g.fillRect(0, 46, 104, 60);
      g.fillStyle = 'rgba(255,240,190,.9)'; g.beginPath(); g.ellipse(52, 46, 34, 4.5, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,250,235,.5)'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5;
      [[34, 52, -.2], [56, 50, .3], [46, 68, .1]].forEach(([x, y, r]) => { g.save(); g.translate(x + 7, y + 7); g.rotate(r); g.beginPath(); g.roundRect(-8, -8, 16, 16, 4); g.fill(); g.stroke(); g.restore(); }); g.restore();
      g.strokeStyle = '#e8fbff'; g.lineWidth = 3; bowl(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(27, 42); g.bezierCurveTo(24, 62, 27, 74, 35, 82); g.stroke();
      g.strokeStyle = '#d5f5ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 95); g.lineTo(52, 126); g.stroke();
      g.fillStyle = 'rgba(222,247,255,.92)'; g.beginPath(); g.ellipse(52, 129, 25, 5.5, 0, 0, TAU); g.fill();
      g.save(); g.translate(83, 33); g.scale(.46, .46); slice(g); g.restore();
    }),
    orange: () => sprite('orange', 84, 100, g => {
      g.strokeStyle = '#e8c27a'; g.lineWidth = 2; g.beginPath(); g.moveTo(42, 4); g.lineTo(42, 22); g.stroke(); g.translate(42, 57); g.scale(.98, .98); slice(g);
    }),
    cookie: o => sprite('cookie' + o.n, 108, 122, g => {
      g.strokeStyle = '#ff5a4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(54, 4); g.lineTo(54, 24); g.stroke();
      const shape = (k, dy = 0) => { g.beginPath(); g.ellipse(54, 80 + dy, 34 * k, 28 * k, 0, 0, TAU); [[17, 52, -.5], [40, 33, -.15], [68, 33, .15], [91, 52, .5]].forEach(([x, y, r]) => { g.moveTo(x, y + dy); g.ellipse(x, y + dy, 12.5 * k, 16 * k, r, 0, TAU); }); };
      g.fillStyle = '#6e3510'; shape(1.06, 4); g.fill(); g.fillStyle = rg(g, 44, 50, 6, 54, 66, 62, '#e09a4c', '#c97a30', '#a2561b'); shape(1.03); g.fill();
      g.strokeStyle = '#fff8ee'; g.lineWidth = 3; g.setLineDash([.1, 5.6]); g.lineWidth = 4.2;
      g.beginPath(); g.ellipse(54, 80, 28, 22.5, 0, 0, TAU); g.stroke();
      [[17, 52, -.5], [40, 33, -.15], [68, 33, .15], [91, 52, .5]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, 7.6, 11, r, 0, TAU); g.stroke(); }); g.setLineDash([]);
      g.fillStyle = '#fff8ee'; g.font = '900 ' + (String(o.n).length > 2 ? 24 : 31) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.n, 54, 82);
    }),
    gift: o => sprite('gift' + o.n, 92, 106, g => {
      g.strokeStyle = '#ffd76a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(46, 3); g.lineTo(46, 24); g.stroke();
      g.fillStyle = lg(g, 10, 0, 82, 0, '#a45cff', '#7a2fe0', '#4a14a8'); g.beginPath(); g.roundRect(12, 46, 68, 54, 5); g.fill();
      g.fillStyle = lg(g, 6, 0, 86, 0, '#bd83ff', '#8f43f2', '#5a1fc0'); g.beginPath(); g.roundRect(7, 34, 78, 18, 5); g.fill();
      g.fillStyle = lg(g, 38, 0, 54, 0, '#ffd45e', '#ff9a1f'); g.fillRect(39, 34, 14, 66);
      g.fillStyle = '#ffb02e'; g.strokeStyle = '#ffe08a'; g.lineWidth = 2; [[-1], [1]].forEach(([s]) => { g.beginPath(); g.moveTo(46, 34); g.bezierCurveTo(46 + s * 8, 10, 46 + s * 36, 10, 46 + s * 28, 28); g.bezierCurveTo(46 + s * 22, 36, 46 + s * 10, 35, 46, 34); g.fill(); g.stroke(); });
      g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(46, 32, 6, 0, TAU); g.fill();
      if (o.n > 1) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(22, 62, 48, 27, 13); g.fill(); g.fillStyle = '#4a14a8'; g.font = '900 20px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×' + o.n, 46, 77); }
    }),
    // кришталь за бітси: c — колір (0 фіолетовий, 1 бірюзовий, 2 рожевий)
    crystal: o => sprite('crystal' + (o.c || 0), 84, 140, g => {
      const [a, b, d] = GEM[o.c || 0], P = { t: [42, 30], l1: [20, 46], r1: [64, 46], l2: [14, 80], r2: [70, 80], ml: [32, 52], mr: [54, 50], nl: [30, 86], nr: [56, 84], e: [42, 134] };
      const f = (c, ...k) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = .8; g.beginPath(); k.forEach((n, i) => g[i ? 'lineTo' : 'moveTo'](...P[n])); g.closePath(); g.fill(); g.stroke(); };
      f(b, 't', 'l1', 'ml'); f(a, 't', 'ml', 'mr'); f(b, 't', 'mr', 'r1');
      f(lg(g, 14, 46, 32, 86, b, d), 'l1', 'l2', 'nl', 'ml'); f(lg(g, 30, 50, 56, 86, '#ffffff', a, b), 'ml', 'nl', 'nr', 'mr'); f(lg(g, 70, 46, 54, 86, a, b), 'mr', 'nr', 'r2', 'r1');
      f(d, 'l2', 'e', 'nl'); f(lg(g, 0, 84, 0, 134, a, b, d), 'nl', 'e', 'nr'); f(lg(g, 0, 80, 0, 134, b, d), 'nr', 'e', 'r2');
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.3; g.beginPath(); [['t', 'ml', 'nl', 'e'], ['t', 'mr', 'nr', 'e'], ['ml', 'mr'], ['nl', 'nr']].forEach(k => k.forEach((n, i) => g[i ? 'lineTo' : 'moveTo'](...P[n]))); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(24, 50); g.lineTo(28, 53); g.lineTo(25, 74); g.lineTo(20, 76); g.closePath(); g.fill();
      cap(g, 42, 24);
    }),
    star: o => sprite('star' + (o.off ? 0 : 1), 150, 150, g => {
      const P = (r, i) => [75 + Math.cos(-Math.PI / 2 + i * Math.PI / 5) * r, 78 + Math.sin(-Math.PI / 2 + i * Math.PI / 5) * r];
      const A = o.off ? ['#9d92c4', '#6f649c'] : ['#fff0a0', '#f79a0c'];
      for (let i = 0; i < 10; i++) { const p = P(i % 2 ? 29 : 66, i), q = P(i % 2 ? 66 : 29, i + 1); g.fillStyle = i % 2 ? A[0] : A[1]; g.strokeStyle = g.fillStyle; g.lineWidth = 3; g.beginPath(); g.moveTo(75, 78); g.lineTo(...p); g.lineTo(...q); g.closePath(); g.fill(); g.stroke(); }
    })
  };
  function slice(g) {
    g.fillStyle = '#c4540a'; g.beginPath(); g.arc(0, 0, 37, 0, TAU); g.fill(); g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(0, 0, 33, 0, TAU); g.fill();
    const n = 8, w = TAU / n / 2 - .07;
    for (let i = 0; i < n; i++) {
      g.save(); g.rotate(i * TAU / n); g.fillStyle = rg(g, 0, -4, 2, 0, -10, 24, '#ffc247', '#ff8a14', '#ee5f06'); g.strokeStyle = '#ff8a14'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -6); g.lineTo(-Math.sin(w) * 27, -Math.cos(w) * 27); g.arc(0, 0, 27, -Math.PI / 2 - w, -Math.PI / 2 + w); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,226,150,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-2, -14); g.lineTo(-4, -23); g.moveTo(3, -16); g.lineTo(5, -24); g.stroke(); g.restore();
    }
    g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-14, -20, 9, 4, -.7, 0, TAU); g.fill();
  }
  make.face = window.AvatarBall(FONT);      // шарик з аватаркою, avatar.js
  const SIZE = { face: .92, ball: .92, glass: .84, orange: .74, cookie: .82, gift: .84, crystal: .86, star: 1 };

  // ---------- світіння ----------
  const glows = {};
  function glow(col) {
    if (glows[col]) return glows[col];
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, col); q.addColorStop(.16, col + 'cc'); q.addColorStop(.45, col + '3a'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    return glows[col] = c;
  }
  const COLS = ['#ff5a36', '#ffb21f', '#ff4fc3', '#4fdcff', '#a56bff', '#6dff8a', '#fff0b0', '#ff7ba8'];

  // ---------- стан ----------
  let topStar = null, parts = [], words = [], floats = [], queue = [], job = null, blaze = 0, dim = 0, chorusT = null, shouts = new Map(), shoutAt = -99, firstShout = -99, partyAt = -999, ord = 1, wasFull = false, nextRoll = 6, roll = null, hop = -9, happy = 0, blinkAt = 3, hand = [475, 655], pile = 0, arm = .66, armV = 0, wind = 0, drive = false, windAt = -9999, gale = 0, away = 0, nyAt = -99;
  const flakes = Array.from({ length: calm ? 0 : 34 }, () => ({ x: rnd(0, W), y: rnd(-OY, 1050), v: rnd(26, 60), r: rnd(1.6, 4.2), p: rnd(0, TAU) }));
  let hint = 0;

  function burst(x, y, n, cols, sp = 260, up = 0) { if (calm) n = n / 4; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(.25, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 260, life: 1, d: rnd(.8, 1.7), s: rnd(3, 8), c: pick(cols), r: rnd(0, 6), star: Math.random() < .5 }); } }

  // ---------- малювання ----------
  function rebuild() {
    if (!img['tree_' + style]) return;
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height;
    const g = base.getContext('2d'); g.scale(S, S); g.translate(0, OY); g.imageSmoothingQuality = 'high'; g.drawImage(img.mound, 0, 945, W, 140); g.drawImage(img['tree_' + style], mx(250), my(105), 705 * TREE, 895 * TREE);
    g.lineWidth = 2.8; g.strokeStyle = style === 'neon' ? 'rgba(20,4,60,.8)' : 'rgba(4,34,24,.85)';
    wires.forEach(p => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); });
    bulbs.forEach(b => { g.fillStyle = 'rgba(12,18,30,.85)'; g.fillRect(b.x - 3.5, b.y - 14, 7, 8); g.fillStyle = 'rgba(214,226,255,.42)'; g.beginPath(); g.ellipse(b.x, b.y, 7, 9.5, 0, 0, TAU); g.fill(); });
  }
  function fit() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const d = Math.min(window.devicePixelRatio || 1, 2.5), w = Math.round(r.width * d);
    if (w === cv.width) return;
    cv.width = w; cv.height = Math.round(w * H / W); S = w / W; rebuild();
  }
  function orn(it, x, y, rot, k) {
    const s = make[it.type](it), z = SIZE[it.type] * k * (it.k || 1) * ORN;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(z, z); ctx.drawImage(s.c, -s.w / 2, -4, s.w, s.h); ctx.restore();
  }
  function fitText(t, size, max, w = 800) { do { ctx.font = `${w} ${size}px ${FONT}`; } while (ctx.measureText(t).width > max && (size -= 1) > 16); return size; }
  function tag(t, x, y, a, col = '#ff6a2b') {
    if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; const sz = fitText(t, 39, 390), w = ctx.measureText(t).width + 40; x = clamp(x, w / 2 + 6, W - w / 2 - 6);
    ctx.fillStyle = 'rgba(32,10,54,.94)'; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 28, w, 56, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${sz}px ${FONT}`; ctx.fillText(t, x, y + 1); ctx.restore();
  }
  function bubble(b, a, count) {
    if (a <= 0) return; const k = .85 + .15 * back(clamp(a, 0, 1)), x = 8, y = 20, w = 468, h = 240, q = 34;
    ctx.save(); ctx.globalAlpha = clamp(a * 1.4, 0, 1); ctx.translate(200, 470); ctx.scale(k, k); ctx.translate(-200, -470);
    ctx.beginPath(); ctx.moveTo(x + q, y); ctx.lineTo(x + w - q, y); ctx.arcTo(x + w, y, x + w, y + q, q); ctx.lineTo(x + w, y + h - q); ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
    ctx.lineTo(222, y + h); ctx.quadraticCurveTo(214, y + h + 110, 184, y + h + 208); ctx.quadraticCurveTo(172, y + h + 100, 152, y + h); ctx.lineTo(x + q, y + h); ctx.arcTo(x, y + h, x, y + h - q, q); ctx.lineTo(x, y + q); ctx.arcTo(x, y, x + q, y, q); ctx.closePath();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#ff7e29'); g.addColorStop(.55, '#ff3df0'); g.addColorStop(1, '#66e4ff');
    ctx.fillStyle = 'rgba(32,10,54,.95)'; ctx.fill(); ctx.strokeStyle = g; ctx.lineWidth = 5.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const m = x + w / 2;
    if (count) { ctx.fillStyle = '#ffc53a'; fitText(b[0], count, w - 60, 900); ctx.fillText(b[0], m, y + 98); ctx.fillStyle = '#e6cfff'; fitText(b[1], 42, w - 44, 800); ctx.fillText(b[1], m, y + 194); ctx.restore(); return; }
    ctx.fillStyle = '#fff'; fitText(b[0], 56, w - 44, 900); ctx.fillText(b[0], m, y + 64);
    ctx.fillStyle = '#e6cfff'; fitText(b[1], 39, w - 44, 700); ctx.fillText(b[1], m, y + 126);
    ctx.fillStyle = '#ffb27a'; fitText(b[2], 39, w - 44, 800); ctx.fillText(b[2], m, y + 184); ctx.restore();
  }

  // лапка: .66 рад лежить на подарунку, -.8 рад піднята до гілок
  const REST = .66, UP = -.8;
  function armTarget(t) {
    if (job && !job.done) return job.p < .16 ? REST + .1 : job.p < 1 ? UP + (calm ? 0 : .05 * Math.sin(t * 5)) : UP + .34 * Math.sin(Math.min(1, job.f * 2.4) * Math.PI);
    if (job && job.done && t - hop < 1.5) return UP + (calm ? 0 : .2 * Math.sin((t - hop) * 13));
    if (chorusT && t - chorusT.t < 5) return UP + (calm ? 0 : .22 * Math.sin(t * 10));
    return REST;
  }
  function dog(t, dt) {
    const K = DOG, ox = -6, oy = 1000 - 861 * K, h = t - hop, q = h >= 0 && h < 1.3 ? h : -1, idle = calm ? 0 : 1;
    const up = q >= 0 ? Math.abs(Math.sin(q / 1.3 * Math.PI * 3)) * 11 * (1 - q / 1.6) : 0, ex = q >= 0 ? 1 : job ? .5 : 0;
    arm += (armTarget(t) - arm) * Math.min(1, dt * 8.5); const lift = clamp((REST - arm) / (REST - UP), 0, 1.1);
    const part = n => ctx.drawImage(img[n], L[n][0], L[n][1]);
    const go = ease(away), group = f => { if (go >= 1) return; ctx.save(); if (go > 0) { ctx.globalAlpha = 1 - go ** 2; ctx.translate(-250 * go, -130 * Math.sin(Math.PI * go) + 60 * go); } ctx.translate(176, 1000 - up); ctx.rotate(lift * .012 + (q >= 0 ? Math.sin(q * 9) * .012 : 0)); ctx.scale(1, 1 + idle * .005 * Math.sin(t * 2.1)); ctx.translate(-176 + ox, -1000 + oy); ctx.scale(K, K); f(); ctx.restore(); };
    ctx.fillStyle = 'rgba(60,50,130,.34)'; ctx.beginPath(); if (go < .5) ctx.ellipse(186, 1003, 112, 11, 0, 0, TAU); ctx.moveTo(400, 1003); ctx.ellipse(292, 1003, 108, 11, 0, 0, TAU); ctx.fill();
    group(() => { ctx.save(); ctx.translate(262, 770); ctx.rotate(idle * Math.sin(t * (ex ? 13 : 3.2)) * (ex ? .1 : .035)); ctx.translate(-262, -770); part('tail'); ctx.restore(); part('body'); });
    ctx.save(); ctx.translate(ox, oy); ctx.scale(K, K); part('gift');
    if (lift < .5 && go < .4) { ctx.fillStyle = `rgba(30,8,70,${.38 * (1 - lift * 2)})`; ctx.beginPath(); ctx.ellipse(600, 622, 38, 9, .1, 0, TAU); ctx.fill(); } ctx.restore();
    group(() => {
      ctx.save(); ctx.translate(483, 494); ctx.rotate(arm); ctx.scale(.76 + .24 * Math.min(1, lift), 1);
      const m = ctx.getTransform(), hx = 215, hy = 24; hand = [(m.a * hx + m.c * hy + m.e) / S, (m.b * hx + m.d * hy + m.f) / S - OY];
      if (job && job.it && job.p < 1) { ctx.save(); ctx.setTransform(S, 0, 0, S, 0, OY * S); orn(job.it, hand[0], hand[1], idle * Math.sin(t * 5) * .14, .86 * back(clamp((job.p - .1) * 3.4, 0, 1))); ctx.restore(); }
      ctx.drawImage(img.arm, -49, -80.5); ctx.restore();
      part('ruff'); part('pawL');
      ctx.save(); ctx.translate(340, 520); ctx.rotate(idle * .016 * Math.sin(t * .9) + lift * .035 + (q >= 0 ? Math.sin(q * 11) * .028 : 0)); ctx.translate(-340, -520); part('head');
      if (t > blinkAt + .15) blinkAt = t + rnd(2.2, 5.5);
      if ((t > blinkAt && idle) || happy > t) part('eyes'); ctx.restore();
    });
  }

  function flyPos(j, p) {
    if (j.it.type === 'star') { const e = ease(p), a = -2.4 + e * 9.6, y = mixv(j.from[1], SY - 88, e), r = (half(990 + (y - 990) / TREE) + 60) * TREE * (1 - e ** 3), k = Math.min(1, p * 4); return [clamp(mixv(j.from[0], CX, k) + Math.cos(a) * r * k, 60, W - 60), y, Math.sin(a) < -.05 && p < .9]; }
    const e = ease(p), qx = (j.from[0] + j.to.x) / 2 - 20, qy = Math.min(j.from[1], j.to.y) - 170;
    return [(1 - e) ** 2 * j.from[0] + 2 * (1 - e) * e * qx + e * e * j.to.x, (1 - e) ** 2 * j.from[1] + 2 * (1 - e) * e * qy + e * e * j.to.y, false];
  }

  function step(t, dt) {
    // завірюха: вітер хитає ялинку, а поки Апероль за кермом, біля ялинки її немає
    const blow = performance.now() - windAt < 700; gale += ((blow ? wind : 0) - gale) * Math.min(1, dt * 4); away = clamp(away + (blow && drive && (!job || job.done) ? dt * 1.6 : -dt * 1.6), 0, 1);
    if (!job && queue.length && away === 0 && !(blow && drive) && !(NY && NY.soon()) && (!chorusT || t - chorusT.t > 5)) {
      chorusT = null; job = queue.shift(); job.t = t; job.p = 0; if (roll) roll.a = 0; bell(880, 0, .04); }
    if (job) {
      const e = t - job.t, F = job.it.type === 'star' ? 2.4 : calm ? .3 : 1.05;
      if (e < 1.5) job.p = e / 1.5 * .99;
      else if (e < 1.5 + F) { if (job.p < 1) job.from = hand.slice(); job.f = (e - 1.5) / F; job.p = 1 + Math.min(.5, job.f * (F / 1.05)); if (!calm) { const [x, y] = flyPos(job, job.f); if (Math.random() < dt * 60) parts.push({ x: x + rnd(-12, 12), y: y + rnd(10, 60), vx: rnd(-20, 20), vy: rnd(-10, 40), g: 60, life: 1, d: 1.6, s: rnd(4, 9), c: pick(['#ffe9a0', '#fff', '#ffb36b', '#ff9be8']), r: 0, star: true }); } }
      else if (!job.done) {
        job.done = true; job.p = 2; changed(); hop = t; happy = t + 2.2; const it = job.it; it.t = t; it.tag = t;
        if (it.type === 'star') { topStar = it; burst(CX, SY, 90, ['#fff3b0', '#ffc53a', '#fff', '#ff7e29'], 420); blaze = Math.max(blaze, 2.5); chime([523, 659, 784, 1047, 1319]); }
        else { job.to.item = it; burst(job.to.x, job.to.y + 34, it.type === 'glass' || it.type === 'crystal' ? 60 : 30, ['#fff', '#ffe9a0', '#ff9f6b', '#ff8ae0', '#8fe9ff'], it.type === 'glass' ? 330 : 230); chime(it.type === 'glass' ? [659, 784, 988, 1319] : [784, 988, 1175]); }
        if (it.type === 'gift' && it.n >= 5) pile = Math.min(4, pile + 1);
      } else if (e > 1.5 + F + 2.3) job = null;
    }
    shouts.forEach((at, id) => { if (t - at > 120) shouts.delete(id); });
    const wait = !chorusT && t - shoutAt < 9 ? .78 * Math.min(1, shouts.size / CROWD) : 0;
    dim += (wait - dim) * Math.min(1, dt * 3);
    if (chorusT) { const e = t - chorusT.t; dim = 0; if (e < 5 && Math.random() < dt * 5) burst(rnd(400, 980), rnd(-40, 700), 14, COLS, 240); if (e > 1.5 && !chorusT.hop) { chorusT.hop = true; hop = t; } if (e > (chorusT.long || 7)) chorusT = null; }
    blaze = Math.max(0, blaze - dt);
    if (!job && !chorusT && t > nextRoll) { const f = slots.filter(s => s.item); nextRoll = t + 4.4; if (f.length) { roll = { s: pick(f), t }; roll.s.item.t = t - .6; } }
    hint = Math.floor(t / 6) % 5;
  }

  function frame(ts) {
    requestAnimationFrame(frame); fit(); if (!base) return;
    const t = ts / 1000, dt = Math.min(.05, t - last); last = now = t; step(t, dt);
    ctx.setTransform(S, 0, 0, S, 0, OY * S); ctx.clearRect(0, -OY, W, H); ctx.imageSmoothingQuality = 'high';
    let fly = null; if (job && job.f !== undefined && !job.done) { const p = flyPos(job, job.f); fly = p; }
    const ny = NY ? NY.lights(bulbs.length) : null; if (NY) { NY.step(t); NY.draw(ctx); }
    const drawFly = () => orn(job.it, fly[0], fly[1] - (job.it.type === 'star' ? 0 : 0), (job.it.type === 'star' ? job.f * 6 * (1 - job.f) : Math.sin(t * 9) * .22), mixv(.86, 1, job.f));
    if (fly && fly[2]) drawFly();
    // промені зірки
    if ((topStar || blaze > 0) && !calm) { ctx.save(); ctx.translate(CX, SY); ctx.globalCompositeOperation = 'lighter'; ctx.rotate(t * .25); const n = 12, R0 = blaze > 0 ? 330 : 150, A = blaze > 0 ? .3 : .16; for (let i = 0; i < n; i++) { ctx.rotate(TAU / n); const R = Math.min(R0, 138 / Math.max(.01, Math.cos(t * .25 + (i + 1) * TAU / n))), g = ctx.createLinearGradient(0, 0, 0, -R); g.addColorStop(0, `rgba(255,214,110,${A})`); g.addColorStop(1, 'rgba(255,170,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * .1, -R); ctx.lineTo(R * .1, -R); ctx.fill(); } ctx.restore(); }
    // вітер нахиляє все, що на ялинці, а стовбур унизу лишається на місці
    const lean = gale * (.036 + .02 * Math.sin(t * 2.1) + .009 * Math.sin(t * 6.3)), FOOT = 985;
    ctx.setTransform(1, 0, -lean, 1, lean * (FOOT + OY) * S, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(S, 0, -lean * S, S, lean * FOOT * S, OY * S);
    // вогники
    ctx.globalCompositeOperation = 'lighter';
    bulbs.forEach((b, i) => {
      const full = blaze > 0 || ny !== null, on = ny !== null ? b.last < ny : b.on || full; if (ny !== null && !on && b.ny !== 0) burst(b.x, b.y, 7, [b.on ? b.col : COLS[i % 8], '#fff'], 110); b.ny = on ? 1 : 0; if (!on) return; const col = b.on ? b.col : COLS[i % COLS.length];
      let k = .72 + (calm ? 0 : .28 * Math.sin(t * 2.2 + b.ph)); if (ny === null && full) k = .8 + .5 * Math.max(0, Math.sin(t * 6 - b.r * 1.1 + i * .05));
      const age = t - b.on; if (b.on && age < 1.2) k += (1.2 - age) * 1.6; if (b.pulse > t) k += (b.pulse - t) * 1.4; k *= 1 - dim; if (gale > .05) k *= 1 - gale * .5 * (Math.sin(t * 23 + b.ph * 3) > .2 ? 1 : .15);
      const R = 42 + 24 * Math.min(1.6, k); ctx.globalAlpha = clamp(k, 0, 1); ctx.drawImage(glow(col), b.x - R, b.y - R, R * 2, R * 2); if (k > 1) { ctx.globalAlpha = clamp(k - 1, 0, 1); ctx.drawImage(glow(col), b.x - R, b.y - R, R * 2, R * 2); }
    });
    ctx.globalCompositeOperation = 'source-over';
    bulbs.forEach((b, i) => { if (ny !== null ? b.last >= ny : !b.on && blaze <= 0) return; ctx.globalAlpha = 1 - dim * .7; ctx.fillStyle = b.on ? b.col : COLS[i % COLS.length]; ctx.beginPath(); ctx.ellipse(b.x, b.y, 7.4, 9.8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(b.x - 1.7, b.y - 1.8, 3.1, 4.6, 0, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
    // прикраси
    slots.forEach(s => { const it = s.item; if (!it) return; const a = t - it.t, sw = calm ? 0 : (a < 4 ? Math.sin(a * 6.5) * .34 * Math.exp(-a * 1.1) : Math.sin(t * 1.3 + s.x) * .018) - gale * .5 * (.7 + .3 * Math.sin(t * 5.1 + s.x)), z = a < .35 && a > 0 ? 1 + .2 * Math.sin(a / .35 * Math.PI) : 1; ctx.fillStyle = 'rgba(6,14,24,.28)'; ctx.beginPath(); ctx.ellipse(s.x + 8, s.y + 57, 35, 40, 0, 0, TAU); ctx.fill(); if (it.type === 'crystal') { const R = 105 * (it.k || 1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5 + .22 * Math.sin(t * 2.4 + s.x); ctx.drawImage(glow(GEMGLOW[it.c || 0]), s.x - R, s.y + 72 * (it.k || 1) - R, R * 2, R * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } orn(it, s.x, s.y, sw, z); });
    const st = topStar || { type: 'star', off: 1 }; if (topStar) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('#ffc04a'), CX - 136, SY - 136, 272, 272); ctx.globalCompositeOperation = 'source-over'; }
    { const s = make.star(st), z = topStar ? 1.18 + (calm ? 0 : .03 * Math.sin(t * 3)) : .95; ctx.drawImage(s.c, CX - 75 * z, SY - 78 * z, 150 * z, 150 * z); }
    ctx.setTransform(S, 0, 0, S, 0, OY * S);
    // подарунки під ялинкою
    [['blue', 862, 900, 122], ['pink', 742, 922, 102], ['red', 976, 934, 86], ['violet', 660, 948, 76]].slice(0, pile).forEach(([n, x, y, w]) => { ctx.fillStyle = 'rgba(60,50,130,.34)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + w * .95, w * .56, 8, 0, 0, TAU); ctx.fill(); ctx.drawImage(img['gift_' + n], x, y, w, w * .96); });
    dog(t, dt);
    if (fly && !fly[2]) drawFly();
    // сніг і частинки
    ctx.fillStyle = '#fff'; flakes.forEach(f => { const m = blaze > 0 ? 2.2 : 1; f.y += f.v * dt * m; f.x += (Math.sin(t + f.p) * 14 + gale * 900) * dt; if (f.x > W + 10) f.x = -10; if (f.y > 1050) { f.y = -OY; f.x = rnd(0, W); } ctx.globalAlpha = .75 * clamp(Math.min((f.y + OY) / 120, (1050 - f.y) / 120, f.x / 80, (W - f.x) / 80), 0, 1); ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); });
    parts = parts.filter(p => (p.life -= p.d * dt * .8) > 0); parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= .985; ctx.globalAlpha = clamp(p.life * 1.5, 0, 1); ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + t * 2); if (p.star) { const s = p.s * 1.5; ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .28 : s; ctx.lineTo(Math.cos(i * TAU / 8) * r, Math.sin(i * TAU / 8) * r); } ctx.fill(); } else ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .7); ctx.restore(); }); ctx.globalAlpha = 1;
    // підписи
    floats = floats.filter(f => t - f.t < 2.6); floats.forEach(f => { const a = t - f.t; tag(f.s, f.x, f.y - 40 - ease(clamp(a, 0, 1)) * 22, clamp(a * 5, 0, 1) * clamp((2.6 - a) * 2, 0, 1), f.c); });
    slots.forEach(s => { const it = s.item; if (it && it.tag) { const a = t - it.tag; if (a < 3.4) tag(it.nick, s.x, s.y - 32, clamp(a * 5, 0, 1) * clamp((3.4 - a) * 2, 0, 1)); } });
    if (topStar && topStar.tag) { const a = t - topStar.tag, f = Math.max(clamp((5 - a) * 2, 0, 1), blaze > 3 ? 1 : 0); tag(topStar.nick, CX + 230, SY, f, '#ffc53a'); }
    if (roll && roll.a !== 0) { const a = t - roll.t; if (a < 3.2 && roll.s.item) tag(roll.s.item.nick, roll.s.x, roll.s.y - 32, clamp(a * 4, 0, 1) * clamp((3.2 - a) * 2, 0, 1)); }
    words = words.filter(w => t - w.t < 2.6); words.forEach(w => { const a = t - w.t; ctx.globalAlpha = clamp(a * 5, 0, 1) * clamp((2.6 - a) * 1.6, 0, 1); ctx.font = `900 54px ${FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(32,10,54,.9)'; const x = clamp(w.x, 320, W - 310); ctx.strokeText(w.s, x, w.y - a * 360); ctx.fillStyle = '#ffe9a0'; ctx.fillText(w.s, x, w.y - a * 360); }); ctx.globalAlpha = 1;
    if (job) { const a = t - job.t, end = 1.5 + (job.it.type === 'star' ? 2.4 : 1.05) + 2.3; bubble(job.say, Math.min(a * 3.5, (end - a) * 4, 1)); }
    else if (chorusT) { const a = t - chorusT.t; bubble(chorusT.say, Math.min(a * 3.5, ((chorusT.long || 7) - a) * 4, 1)); }
    else if (ny !== null) { const l = NY.left(), n = Math.ceil(l), e = n - l; l > 10 ? bubble([NY.clock(l), 'до Нового року'], Math.min(1, (t - nyAt) * 3.5), 118) : bubble([String(n), n > 5 ? 'до Нового року' : 'Загадуй бажання!'], 1, 150 + 40 * (1 - ease(clamp(e / .22, 0, 1)))); }
    else if (t - shoutAt < 8 && shouts.size) bubble(['Ялинко, засвітись!', 'пишіть «засвітись» у чат', `кричать ${shouts.size} з ${CROWD}`], Math.min((t - firstShout) * 3.5, (8 - t + shoutAt) * 4, 1));
    if (away > .6) tag('Я за кермом!', 262, 700, clamp((away - .6) * 3, 0, 1), '#ffc53a');
    // плашка-підказка
    const lit = bulbs.filter(b => b.on).length, hs = [`Вогників ${lit} з ${bulbs.length}`, 'Напиши в чат і засвіти вогник', 'Поділись стріком, отримай пряник', 'Пишіть «засвітись» усією зграєю', 'Донати й бітси прикрашають ялинку'][hint];
    fitText(hs, 38, 640); const hf = ctx.font; ctx.fillStyle = 'rgba(32,10,54,.92)'; ctx.beginPath(); ctx.roundRect(220, 1012, 690, 62, 31); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,106,43,.62)'; ctx.fillRect(220, 1012, 690 * lit / bulbs.length, 62); ctx.restore();
    ctx.strokeStyle = '#ff8a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(220, 1012, 690, 62, 31); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(hs, 565, 1044);
  }

  // ---------- дії ----------
  // Кого можна зняти, коли місць немає: спершу апельсинки, далі пряники, сабки, бітси, і лише потім донати.
  const RANK = { orange: 0, cookie: 1, face: 1.5, gift: 2, crystal: 2.5, ball: 3, glass: 4 };
  const asleep = () => performance.now() / 1000 - now > 1.5;      // джерело зараз не малюється (сховане в OBS)
  const isFace = (it, who) => it && it.type === 'face' && [it.id, String(it.nick).toLowerCase()].includes(who);
  function freeSlot(it) {
    if (it.type === 'face') { const own = slots.find(s => isFace(s.item, it.id)); if (own) return own; }      // у глядача один шарик, повторний висить там само
    const taken = queue.concat(job && !job.done ? [job] : []).map(j => j.to), f = slots.filter(s => !s.item && !taken.includes(s));
    const big = it.type === 'ball' || it.type === 'face' || it.type === 'glass' || (it.type === 'crystal' && it.k > 1.1) ? 1 : 0, c = f.filter(s => s.big === big);
    if (c.length || f.length) return pick(c.length ? c : f);
    const old = slots.filter(s => s.item && !taken.includes(s)).sort((a, b) => RANK[a.item.type] - RANK[b.item.type] || a.item.ord - b.item.ord)[0], d = old ? RANK[old.item.type] - RANK[it.type] : 1;
    return d < 0 ? old : bump(it) || (d === 0 || it.type === 'face' ? old : null);
  }
  // усі місця зайняті ще й чергою: важливіша прикраса забирає місце в найменш важливої з черги
  function bump(it) {
    let w = -1; queue.forEach((j, i) => { if (j.to && RANK[j.it.type] < RANK[it.type] && (w < 0 || RANK[j.it.type] < RANK[queue[w].it.type])) w = i; });
    return w < 0 ? null : queue.splice(w, 1)[0].to;
  }
  const vip = j => j.it.type === 'star' || RANK[j.it.type] >= 2.5;        // донати й бітси в черзі йдуть першими
  function settle(j) { j.it.t = -9; if (j.it.type === 'star') topStar = j.it; else { j.to.item = j.it; if (j.it.type === 'gift' && j.it.n >= 5) pile = Math.min(4, pile + 1); } }
  // темні кольори ніків робимо яскравішими, щоб вогник було видно
  function bright(hex, seed) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLS[h % COLS.length]; }
    let v = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16)); const lum = v[0] * .3 + v[1] * .59 + v[2] * .11, m = Math.max(...v);
    if (m < 40) return '#fff0b0'; v = v.map(x => x * 255 / m); const k = clamp((130 - lum) / 200, 0, .45); return '#' + v.map(x => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0')).join('');
  }
  function party(say) { chorusT = { t: now, say }; partyAt = now; shouts.clear(); shoutAt = -99; blaze = 11; hop = now; happy = now + 5; burst(CX, SY + 40, 120, COLS, 520); chime([523, 659, 784, 1047, 1319, 1568]); }
  const api = {
    // від завірюхи (widgets/girlyanda/zaviryuha.html): сила вітру 0..1 і чи Апероль за кермом. Без нових повідомлень вітер стихає сам.
    gale(v, d) { wind = clamp(+v || 0, 0, 1); drive = !!d; windAt = performance.now(); },
    // повідомлення в чаті: новий глядач отримує вогник, знайомий спалахує.
    // Усі вогники зайняті: новому дістається вогник того, хто найдовше мовчить.
    light(id, nick, col) {
      const own = bulbs.find(b => b.on && b.id === id), quiet = asleep(); if (own) { own.seen = ord++; own.nick = nick; own.pulse = now + 1.2; return 'old'; }
      let b = bulbs.find(b => !b.on), full = !b; if (full) b = bulbs.reduce((a, c) => c.seen < a.seen ? c : a);
      b.id = id; b.nick = nick; b.col = bright(col, id); b.seen = ord++; b.on = quiet ? -9 : now || .001;
      if (!quiet) { floats.push({ s: nick, x: b.x, y: b.y, t: now, c: b.col }); burst(b.x, b.y, full ? 18 : 10, [b.col, '#fff'], 150); bell(1175, 0, .035); }
      if (!wasFull && bulbs.every(b => b.on)) { wasFull = true; if (!quiet && !chorusT && !(NY && NY.busy())) party(['Гірлянда повна!', `горять усі ${bulbs.length} вогників`, 'Дякую, зграє!']); }
      changed(); return 'new';
    },
    // іскри біля вогника глядача (бітси)
    spark(id) { const b = bulbs.find(b => b.on && b.id === id); if (b && !asleep()) { b.pulse = now + 2; burst(b.x, b.y, 26, ['#ecd9ff', '#a866ff', '#5ff0e4', '#fff'], 230); bell(1568, 0, .04); } },
    // it: {type: ball | glass | crystal | orange | cookie | gift | star, nick, n, c, k}; say: три рядки для хмаринки Апероль
    hang(it, say) {
      if (it.type === 'face' && !it.col) { const b = bulbs.find(b => b.on && b.id === it.id); if (b) it.col = b.col; }      // обідок шарика кольору вогника глядача
      const to = it.type === 'star' ? null : freeSlot(it); if (it.type !== 'star' && !to) return false;
      it.ord = ord++; const j = { it, say, to }, at = vip(j) ? queue.findIndex(x => !vip(x)) : -1; at < 0 ? queue.push(j) : queue.splice(at, 0, j); if (asleep()) while (queue.length > 4) settle(queue.shift()); changed(); return true;
    },
    // модератор знімає шарик глядача
    unface(who) { who = String(who || '').toLowerCase(); slots.forEach(s => { if (isFace(s.item, who)) { if (!asleep()) burst(s.x, s.y + 40, 20, ['#fff', '#d5e8f4'], 140); s.item = null; } }); queue = queue.filter(j => !isFace(j.it, who)); changed(); },
    shout(id) {
      if (now - partyAt < 90 || (NY && NY.busy())) return; if (!shouts.size || now - shoutAt > 9) firstShout = now; shouts.set(id, now); shoutAt = now;
      if (!asleep()) { words.push({ x: rnd(520, 960), y: rnd(800, 930), t: now, s: pick(['засвітись!', 'Ялинко, засвітись!', 'ЗАСВІТИСЬ!']) }); bell(523 + 40 * shouts.size, 0, .05); }
      if (shouts.size >= CROWD) party(['Засвітилась!', 'зграя розбудила ялинку', 'Гав! Яка краса!']);
    },
    // 00:00: спалах і привітання; nystart — початок останньої хвилини
    nystart() { nyAt = now; bulbs.forEach(b => b.ny = 1); }, newyear(y) { if (job && !job.done) settle(job); job = null; party([`З Новим ${y}!`, 'щастя кожній лапці', 'Гав! Обіймаю зграю!']); chorusT.long = 11; blaze = 16; },
    party, clear() { slots.forEach(s => s.item = null); bulbs.forEach(b => { b.on = 0; b.id = b.nick = ''; b.seen = 0; }); topStar = null; queue = []; job = null; chorusT = null; roll = null; pile = 0; blaze = 0; wasFull = false; shouts.clear(); floats = []; changed(); },
    // знімок для відновлення після перезавантаження джерела; те, що ще в черзі, вважаємо вже повішеним
    save() {
      const items = new Map(slots.map((s, i) => [i, s.item]).filter(e => e[1])), clean = ({ type, nick, n, c, k, ord, id, a, col }) => ({ type, nick, n, c, k, ord, id, a, col }); let star = topStar, p = pile;
      queue.concat(job && !job.done ? [job] : []).forEach(j => { if (j.it.type === 'star') star = j.it; else { items.set(slots.indexOf(j.to), j.it); if (j.it.type === 'gift' && j.it.n >= 5) p = Math.min(4, p + 1); } });
      return { ord, pile: p, wasFull, star: star && clean(star), items: [...items].map(([i, it]) => [i, clean(it)]), bulbs: bulbs.map((b, i) => b.on ? [i, b.id, b.nick, b.col, b.seen] : 0).filter(Boolean) };
    },
    restore(d) {
      ord = d.ord || 1; pile = d.pile || 0; wasFull = !!d.wasFull; if (d.star) topStar = { ...d.star, t: -9 };
      (d.items || []).forEach(([i, it]) => { if (slots[i] && make[it.type]) slots[i].item = { ...it, t: -9 }; });
      (d.bulbs || []).forEach(([i, id, nick, col, seen]) => { if (bulbs[i]) Object.assign(bulbs[i], { on: -9, id, nick, col, seen }); });
    },
    info: () => ({ lit: bulbs.filter(b => b.on).length, bulbs: bulbs.length, slots: slots.length, items: slots.filter(s => s.item).map(s => s.item.type), queue: queue.length, star: topStar && topStar.nick, shouts: shouts.size, party: !!chorusT })
  };
  api.ready = Promise.all(['tree_' + style, 'mound', 'tail', 'body', 'ruff', 'head', 'arm', 'pawL', 'eyes', 'gift', 'gift_blue', 'gift_pink', 'gift_red', 'gift_violet'].map(load).concat(document.fonts ? [Promise.race([document.fonts.load('800 30px Montserrat', 'Ялинка'), new Promise(r => setTimeout(r, 1500))]).catch(() => 0)] : [])).then(() => { fit(); rebuild(); requestAnimationFrame(frame); });
  return api;
};
