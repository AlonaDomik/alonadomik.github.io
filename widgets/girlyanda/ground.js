/* Сніг унизу кадру й тракторець, за кермом якого Апероль.
   Раз на opt.every секунд з гілок падає порція снігу й трохи підсипає низ кадру.
   Після opt.portions порцій зліва направо виїжджає тракторець і все згортає.
   Якщо від минулого виїзду був донат або рейд, він везе причіп із ніком (були обидва — два причепи).
   Рейд і великий донат здіймають завірюху (storm.js): тракторець грузне в кучугурах, і Апероль повертається на великому снігоочиснику.
   Час рахується, лише поки гірлянда на екрані. Малює, коли його кличе garland.js: step(t, dt). */
window.Ground = function (low, fall, opt = {}) {
  const W = 1920, LH = 560, FH = 1080, EVERY = opt.every || 300, MAX = opt.portions || 4, STEP = 8, N = W / STEP + 1;
  const lx = low.getContext('2d'), fx = fall.getContext('2d'), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
  const changed = () => opt.onChange && opt.onChange(), snd = opt.snd, T = opt.toys, FONT = 'Montserrat, "Segoe UI", system-ui, sans-serif';
  let h = new Float32Array(N), goal = new Float32Array(N), n = 0, acc = 0, lastDrop = -99, flakes = [], bits = [], puffs = [], tr = null, wait = 0, cargo = { raid: null, don: null }, st = null, pend = [], V = null, dirty = true, S = 0, FS = 0, now = 0;

  // ---------- рельєф снігу ----------
  // кожна порція лягає по-своєму, але разом не вище ніж ~36 px
  function layer() {
    const p = [rnd(0, 9), rnd(0, 9), rnd(0, 9)], a = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = i * STEP; a[i] = Math.max(2.6, 6.4 + 2.1 * Math.sin(x * .0052 + p[0]) + 1.3 * Math.sin(x * .017 + p[1]) + .6 * Math.sin(x * .049 + p[2]) + 3 * Math.exp(-((Math.min(x, W - x) / 120) ** 2))); } return a;
  }
  function land() { const a = layer(); for (let i = 0; i < N; i++) goal[i] = Math.min(38, goal[i] + a[i]); n = Math.min(MAX, n + 1); changed(); }
  const at = x => { const f = clamp(x / STEP, 0, N - 1.001), i = f | 0; return h[i] + (h[i + 1] - h[i]) * (f - i); };

  function portion(extra) {
    if (tr || st || pend.length || n >= MAX || (extra && now - lastDrop < 20)) return false; lastDrop = now;
    for (let i = 0; i < 230; i++) {
      let x = rnd(-10, W + 10); const mid = x > 700 && x < 1220; if (mid && Math.random() < .75) x = x < 960 ? rnd(20, 700) : rnd(1220, W - 20);
      flakes.push({ x, y: rnd(4, 40), w: rnd(0, 2.6), v: rnd(250, 400), d: rnd(-16, 16), p: rnd(0, TAU), r: rnd(1.5, 4.8), a: x > 700 && x < 1220 ? .35 : .85 });
    }
    if (snd) snd.fall(); land(); opt.onDrop && opt.onDrop(); return true;
  }

  // ---------- тракторець ----------
  const img = {}, L = { tail: [26, 531], body: [180, 360], ruff: [415, 388], head: [80, 83], pawL: [333, 510] }, K = .172, DX = -42, DY = -180;
  const load = k => new Promise(r => { const i = new Image(); i.onload = () => { img[k] = i; r(); }; i.onerror = r; i.src = 'dog_' + k + '.webp'; });
  const Z = 2.5, make = (x0, y0, w, hh, f) => { const c = document.createElement('canvas'); c.width = w * Z; c.height = hh * Z; const g = c.getContext('2d'); g.scale(Z, Z); g.translate(-x0, -y0); g.lineCap = g.lineJoin = 'round'; g.imageSmoothingQuality = 'high'; f(g); return { c, x0, y0, w, h: hh }; };
  const put = (g, s) => g.drawImage(s.c, s.x0, s.y0, s.w, s.h);
  const lg = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
  const rg = (g, x, y, r, X, Y, R, ...s) => { const q = g.createRadialGradient(x, y, r, X, Y, R); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
  function paw(g, x, y, k) { g.beginPath(); g.ellipse(x, y + 5 * k, 9.5 * k, 7.5 * k, 0, 0, TAU); [[-12, -3, -.5], [-4.6, -9.5, -.15], [4.6, -9.5, .15], [12, -3, .5]].forEach(([a, b, r]) => { g.moveTo(x + a * k, y + b * k); g.ellipse(x + a * k, y + b * k, 3.7 * k, 5 * k, r, 0, TAU); }); g.fill(); }
  let A = null;
  function build() {
    const dog = k => make(L[k][0] * K + DX - 1, L[k][1] * K + DY - 1, img[k].width * K + 2, img[k].height * K + 2, g => g.drawImage(img[k], L[k][0] * K + DX, L[k][1] * K + DY, img[k].width * K, img[k].height * K));
    const wheel = (R, lugs) => make(-R - 3, -R - 3, R * 2 + 6, R * 2 + 6, g => {
      g.fillStyle = '#14161d'; for (let i = 0; i < lugs; i++) { g.save(); g.rotate(i * TAU / lugs); g.beginPath(); g.roundRect(R - 5, -R * .085, 6.4, R * .17, 1.4); g.fill(); g.restore(); }
      g.fillStyle = rg(g, -R * .25, -R * .3, 1, 0, 0, R, '#4a4f5e', '#2a2d38', '#171922'); g.beginPath(); g.arc(0, 0, R - 1.6, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, R * .78, 0, TAU); g.stroke();
      g.fillStyle = '#6b3f05'; g.beginPath(); g.arc(0, 0, R * .6, 0, TAU); g.fill(); g.fillStyle = rg(g, -R * .2, -R * .25, 1, 0, 0, R * .58, '#fff0ae', '#ffc53a', '#d98a0e'); g.beginPath(); g.arc(0, 0, R * .55, 0, TAU); g.fill();
      g.fillStyle = 'rgba(110,58,2,.6)'; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.beginPath(); g.arc(Math.cos(a) * R * .35, Math.sin(a) * R * .35, R * .085, 0, TAU); g.fill(); }
      g.fillStyle = '#e6540f'; g.beginPath(); g.arc(0, 0, R * .17, 0, TAU); g.fill();
    });
    const back = make(-60, -150, 220, 152, g => {
      // прапорець зграї
      g.strokeStyle = '#d5dbe4'; g.lineWidth = 2; g.beginPath(); g.moveTo(-41, -58); g.lineTo(-45, -140); g.stroke();
      // спинка сидіння
      g.fillStyle = lg(g, -34, 0, -16, 0, '#4b2a86', '#7a49c9'); g.beginPath(); g.roundRect(-33, -98, 13, 44, 6); g.fill();
    });
    const front = make(-60, -125, 262, 127, g => {
      // рама й ківш-відвал позаду коліс
      g.fillStyle = '#2b2f3b'; g.beginPath(); g.roundRect(-14, -36, 150, 13, 4); g.fill();
      g.strokeStyle = '#8f9aa8'; g.lineWidth = 6; g.beginPath(); g.moveTo(112, -26); g.lineTo(166, -17); g.stroke(); g.strokeStyle = '#d6dde4'; g.lineWidth = 2; g.beginPath(); g.moveTo(112, -28); g.lineTo(166, -19); g.stroke();
      g.strokeStyle = '#5b6675'; g.lineWidth = 4; g.beginPath(); g.moveTo(138, -46); g.lineTo(166, -32); g.stroke();
      // вихлопна труба
      g.fillStyle = lg(g, 99, 0, 107, 0, '#4a5260', '#c3ccd6', '#59626f'); g.beginPath(); g.roundRect(99, -112, 7.5, 34, 2); g.fill(); g.fillStyle = '#2a2f39'; g.beginPath(); g.ellipse(102.8, -112, 5.4, 2.2, 0, 0, TAU); g.fill();
      // капот
      const hood = () => { g.beginPath(); g.moveTo(58, -36); g.lineTo(58, -74); g.quadraticCurveTo(59, -83, 69, -83.5); g.lineTo(134, -80); g.quadraticCurveTo(148, -78, 149, -64); g.lineTo(149, -40); g.quadraticCurveTo(149, -34, 142, -34); g.lineTo(60, -34); g.closePath(); };
      g.fillStyle = lg(g, 0, -84, 0, -34, '#ffb27a', '#ff7a2a', '#ee4f10', '#a92c06'); hood(); g.fill(); g.save(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(62, -80); g.quadraticCurveTo(104, -84, 142, -74); g.lineTo(142, -71.5); g.quadraticCurveTo(104, -79, 62, -75.5); g.closePath(); g.fill();
      g.fillStyle = 'rgba(60,10,0,.55)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(118 + i * 6, -64, 3, 20, 1.5); g.fill(); } g.fillStyle = 'rgba(255,246,226,.96)'; paw(g, 87, -58, .95); g.restore();
      g.strokeStyle = 'rgba(120,30,0,.7)'; g.lineWidth = 1.2; hood(); g.stroke();
      // борт під сидінням і крило над заднім колесом
      g.fillStyle = lg(g, 0, -66, 0, -30, '#ff8f45', '#f25a16', '#b53208'); g.beginPath(); g.moveTo(-10, -30); g.lineTo(-10, -62); g.lineTo(52, -62); g.quadraticCurveTo(60, -62, 60, -54); g.lineTo(60, -30); g.closePath(); g.fill();
      g.fillStyle = lg(g, 0, -86, 0, -40, '#ffc08e', '#ff7f30', '#d9430c'); g.beginPath(); g.moveTo(-43, -36); g.bezierCurveTo(-46, -92, 38, -96, 42, -40); g.lineTo(34, -40); g.bezierCurveTo(30, -78, -34, -76, -35, -36); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,30,0,.6)'; g.lineWidth = 1; g.stroke();
      // фара
      g.fillStyle = '#5a6472'; g.beginPath(); g.ellipse(148, -66, 5.5, 8, 0, 0, TAU); g.fill(); g.fillStyle = rg(g, 149, -66, 0, 149, -66, 7, '#fff', '#fff3b8', '#ffd35c'); g.beginPath(); g.ellipse(149.5, -66, 4, 6.4, 0, 0, TAU); g.fill();
      // відвал
      g.fillStyle = lg(g, 160, 0, 192, 0, '#5c6c84', '#c7d5e4', '#8195ae'); g.beginPath(); g.moveTo(170, -54); g.quadraticCurveTo(158, -26, 172, -1); g.lineTo(192, -1); g.quadraticCurveTo(174, -24, 184, -54); g.closePath(); g.fill(); g.strokeStyle = '#3f4c60'; g.lineWidth = 1.2; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(181, -50); g.quadraticCurveTo(170, -25, 185, -4); g.stroke();
      g.fillStyle = '#ffb21f'; g.beginPath(); g.moveTo(174, -5); g.lineTo(193, -5); g.lineTo(195, -.5); g.lineTo(172, -.5); g.closePath(); g.fill();
    });
    A = { tail: dog('tail'), body: dog('body'), ruff: dog('ruff'), head: dog('head'), pawL: dog('pawL'), big: wheel(35, 18), small: wheel(22, 14), back, front };
  }
  const BUL = ['#ff4fc3', '#4fdcff', '#ffb21f', '#6dff8a', '#a56bff'];
  function tractor(g, x, t, { dog = true, roll = x, shake = .5 } = {}) {
    const buzz = Math.sin(t * 46) * shake, sway = Math.sin(t * 5.2), Y = LH - 3; g.save(); g.translate(x, Y);
    g.fillStyle = 'rgba(10,16,40,.35)'; g.beginPath(); g.ellipse(62, 0, 118, 5, 0, 0, TAU); g.fill();
    // світло фари
    g.save(); g.globalCompositeOperation = 'lighter'; const c = g.createLinearGradient(150, 0, 330, 0); c.addColorStop(0, 'rgba(255,240,180,.34)'); c.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = c; g.beginPath(); g.moveTo(152, -72); g.lineTo(330, -96); g.lineTo(330, 0); g.lineTo(152, -60); g.closePath(); g.fill(); g.restore();
    g.translate(0, buzz); g.rotate(sway * .006); put(g, A.back);
    { const w = Math.sin(t * 9) * 3; g.fillStyle = '#ff4fc3'; g.beginPath(); g.moveTo(-45, -140); g.quadraticCurveTo(-58, -141 + w, -73, -133 + w); g.quadraticCurveTo(-58, -127 + w, -44.4, -122); g.closePath(); g.fill(); g.fillStyle = '#fff'; paw(g, -53, -131.5 + w * .5, .3); }
    const turn = (px, py, a, f) => { g.save(); g.translate(px, py); g.rotate(a); g.translate(-px, -py); f(); g.restore(); };
    if (dog) { turn(-4, -52, Math.sin(t * 11) * .16, () => put(g, A.tail)); put(g, A.body); }
    // кермо
    g.strokeStyle = '#3b4250'; g.lineWidth = 4; g.beginPath(); g.moveTo(62, -64); g.lineTo(49, -84); g.stroke(); g.strokeStyle = '#20242e'; g.lineWidth = 4.6; g.beginPath(); g.ellipse(48, -86, 5.5, 15, -.55, 0, TAU); g.stroke();
    if (dog) put(g, A.ruff); if (dog) turn(20, -92, sway * .035 + Math.sin(t * 11) * .012, () => { g.translate(0, Math.sin(t * 11) * .8); put(g, A.head); });
    put(g, A.front); if (dog) turn(26, -80, sway * .06, () => put(g, A.pawL));
    // вогники на капоті
    BUL.forEach((c, i) => { const bx = 66 + i * 15, by = -84 + 3.4 * Math.sin((i + .5) / 5 * Math.PI), k = .55 + .45 * Math.sin(t * 6 + i * 1.7); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 * k; g.fillStyle = rg(g, bx, by + 4, 0, bx, by + 4, 11, c, c + '00'); g.fillRect(bx - 12, by - 8, 24, 24); g.restore(); g.fillStyle = c; g.beginPath(); g.ellipse(bx, by + 4, 2.5, 3.6, 0, 0, TAU); g.fill(); });
    // мигалка
    { const on = Math.sin(t * 9) > 0; g.fillStyle = '#3a4150'; g.fillRect(125, -85, 13, 4); g.fillStyle = on ? '#ffd84a' : '#c9780c'; g.beginPath(); g.arc(131.5, -85, 5.4, Math.PI, 0); g.fill(); if (on) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(g, 131, -88, 0, 131, -88, 30, 'rgba(255,190,40,.75)', 'rgba(255,170,20,0)'); g.fillRect(100, -120, 64, 64); g.restore(); } }
    g.translate(0, -buzz); [[A.big, 0, 35], [A.small, 118, 22]].forEach(([s, wx, R]) => { g.save(); g.translate(wx, -R); g.rotate(roll / R); put(g, s); g.restore(); });
    g.restore();
  }
  // купа снігу перед відвалом
  function heap(g, x, t, load) {
    const k = clamp(load, 0, 1), H = 10 + 42 * k, w = 26 + 78 * k, y = LH; g.save(); g.translate(x, y);
    const path = (q, dy) => { const P = []; for (let i = 0; i <= 14; i++) { const f = i / 14; P.push([-10 + f * (w + 6), -H * q * Math.max(0, Math.sin(Math.PI * (.3 + f * .7))) ** .9 * (1 + .09 * Math.sin(i * 1.7 + t * 9)) + dy]); } g.beginPath(); g.moveTo(-14, 2); g.lineTo(...P[0]); for (let i = 0; i < 14; i++) g.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.lineTo(w + 8, 2); g.closePath(); };
    g.fillStyle = lg(g, 0, -H, 0, 0, '#ffffff', '#e3f0f8', '#a9c6de'); path(1, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; path(.72, -H * .2); g.globalAlpha = .5; g.fill(); g.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { const a = t * 5 + i * .9, r = 2.4 + 3.4 * k * (i % 3) / 2; g.fillStyle = i % 2 ? '#fff' : '#d3e4f0'; g.beginPath(); g.arc(w * (.45 + .32 * Math.cos(a)), -H * (.45 + .35 * Math.sin(a)), r, 0, TAU); g.fill(); } g.restore();
  }

  // ---------- причіп ----------
  // Беремо найбільший донат і останній рейд від минулого виїзду. Рейд їде першим.
  function load1(kind, nick, value) { if (kind === 'don' && cargo.don && cargo.don.v >= value) return; cargo[kind] = { nick, v: value }; changed(); }
  function trailer(kind, c) {
    const m = document.createElement('canvas').getContext('2d'), sub = kind === 'raid' ? (c.v > 0 ? `рейд: ${c.v}` : 'рейд!') : `донат ${c.v.toLocaleString('uk-UA')} ₴`; let z = 25;
    const wide = () => { m.font = `900 ${z}px ${FONT}`; const a = m.measureText(c.nick).width; m.font = `800 17px ${FONT}`; return Math.max(a, m.measureText(sub).width); }; while (wide() > 250 && z > 14) z--;
    const w = Math.round(clamp(wide() + 40, 150, 292)), hot = kind === 'raid' ? ['#ffd97a', '#ffb21f', '#c97a08'] : ['#ff9be0', '#ff4fc3', '#a81a7e'], deck = -26, top = -92;
    const s = make(-6, -150, w + 40, 152, g => {
      // дишло, рама
      g.strokeStyle = '#2b2f3b'; g.lineWidth = 5; g.beginPath(); g.moveTo(w - 4, deck + 5); g.lineTo(w + 27, -25); g.stroke(); g.strokeStyle = '#aab4c0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(w - 2, deck + 3.6); g.lineTo(w + 27, -26.4); g.stroke();
      // вантаж визирає з-за дошки
      const toy = (type, o, x, y, k, a) => { if (!T) return; const q = T.make[type](o); g.save(); g.translate(x, y); g.rotate(a); g.drawImage(q.c, -q.w * k / 2, -q.h * k, q.w * k, q.h * k); g.restore(); };
      if (kind === 'raid') { [[.16, -.14, '#4fdcff'], [.38, -.04, '#ff4fc3'], [.62, .05, '#6dff8a'], [.84, .15, '#ffb21f']].forEach(([f, a, c]) => { g.save(); g.translate(w * f, top + 6); g.rotate(a); g.strokeStyle = '#e4e9ef'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(0, -45); g.lineTo(-25, -36); g.lineTo(0, -27); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; paw(g, -8.5, -37, .3); g.restore(); }); }
      else { toy('gift', { n: 1 }, w * .2, top + 13, .46, -.1); toy('ball', { c: 0 }, w * .42, top + 11, .36, .12); toy('glass', {}, w * .62, top + 14, .4, -.05); toy('gift', { n: 1 }, w * .83, top + 12, .4, .12); }
      // дошка з ніком
      g.fillStyle = '#2b0d3e'; g.beginPath(); g.roundRect(0, top + 2, w, 62, 11); g.fill(); g.fillStyle = lg(g, 0, top, 0, top + 62, '#4a1c70', '#2e1049'); g.beginPath(); g.roundRect(0, top, w, 61, 11); g.fill(); g.strokeStyle = lg(g, 0, 0, w, 0, ...hot); g.lineWidth = 3; g.beginPath(); g.roundRect(2, top + 2, w - 4, 57, 9.5); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `900 ${z}px ${FONT}`; g.fillText(c.nick, w / 2, top + 23); g.fillStyle = hot[0]; g.font = `800 17px ${FONT}`; g.fillText(sub, w / 2, top + 46);
      // сніг на дошці й платформа
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(3, top + 5); for (let x = 3; x <= w - 3; x += 6) g.lineTo(x, top - 3.4 - 1.8 * Math.sin(x * .13 + w)); g.lineTo(w - 3, top + 5); g.quadraticCurveTo(w * .75, top + 1, w * .5, top + 4.5); g.quadraticCurveTo(w * .25, top + 1, 3, top + 5); g.closePath(); g.fill();
      g.fillStyle = lg(g, 0, deck - 6, 0, deck + 9, '#ffa05a', '#ee4f10', '#a92c06'); g.beginPath(); g.roundRect(-3, deck - 5, w + 6, 13, 4); g.fill(); g.strokeStyle = 'rgba(120,30,0,.6)'; g.lineWidth = 1; g.stroke();
    });
    return { s, w: w + 30, body: w };
  }
  function plow() {
    if (tr || st || !A) return false; tr = { x: -210, load: 0, t: now, cars: [] }; ['raid', 'don'].forEach(k => { if (cargo[k]) tr.cars.push(trailer(k, cargo[k])); }); tr.tail = tr.cars.reduce((a, c) => a + c.w, 0); tr.cargo = cargo; cargo = { raid: null, don: null };
    wait = 0; flakes = []; if (snd) snd.horn(); dirty = true; return true;
  }
  function cars(g, x, t) {
    let left = -44; tr.cars.forEach((c, i) => {
      left -= c.w; const jolt = Math.sin(t * 13 + i * 2) * .7; g.save(); g.translate(x + left, LH - 3); g.fillStyle = 'rgba(10,16,40,.35)'; g.beginPath(); g.ellipse(c.body / 2, 0, c.body * .52, 4, 0, 0, TAU); g.fill();
      g.save(); g.translate(0, jolt); g.rotate(Math.sin(t * 6 + i) * .004); put(g, c.s); g.restore();
      [.2, .8].forEach(f => { g.save(); g.translate(c.body * f, -15); g.scale(.68, .68); g.rotate((x + left) / 15); put(g, A.small); g.restore(); }); g.restore();
    });
  }

  // ---------- завірюха ----------
  // blow — мете, calm — стихло, try — тракторець грузне, back — здає назад, hush — пауза, big — їде снігоочисник
  // e — коли прийшла подія, wait — затримка перед початком, keep — скільки чекати, поки сцену покажуть (мс)
  function storm(nick, sub, k = .3, { e = Date.now(), wait: w = 0, keep = 180000 } = {}) {
    const hero = { nick, sub, k: clamp(k, 0, 1), e, from: Date.now() + w, till: Date.now() + keep }; if (opt.seen && opt.seen(hero)) return false;
    if (st && st.phase === 'blow' && now - st.t < st.dur - 1.5) { if (opt.mark) opt.mark([hero]); if (st.heroes.length < 3) st.heroes.push(hero); st.dur = Math.min(20, st.dur + 4); st.show = now; } else if (pend.length < 3) pend.push(hero); changed(); return true;
  }
  function begin(heroes) {
    if (opt.mark) opt.mark(heroes);
    const p = [rnd(0, 9), rnd(0, 9), rnd(0, 9)], dune = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i * STEP; dune[i] = 96 + 17 * Math.sin(x * .0061 + p[0]) + 11 * Math.sin(x * .014 + p[1]) + 3 * Math.sin(x * .041 + p[2]) + 16 * Math.exp(-((Math.min(x, W - x) / 170) ** 2)); }
    st = { phase: 'blow', t: now, dur: 9 + 6 * Math.max(...heroes.map(h => h.k)), heroes, show: now, I: 0, ice: 0, h0: h.slice(), dune, x: -230, roll: 0, load: 0, jet: 0, stuck: 0 }; flakes = []; goal.fill(0); n = 0; wait = 0; changed();
  }
  const phase = p => { st.phase = p; st.t = now; };
  function clear(upTo, dt, keep = 1.6) { const lim = Math.min(N, Math.floor(upTo / STEP)); let got = 0; for (let i = 0; i < lim; i++) { if (h[i] > keep) { got += h[i]; h[i] = keep; } else h[i] = Math.max(0, h[i] - dt * .5); } return got; }
  function spray(x, y, k, dt, a = 1) { for (let i = 0; i < 3; i++) if (Math.random() < dt * 40 * k) bits.push({ x: x + rnd(-6, 24), y: y + rnd(-10, 6), vx: a * rnd(60, 330), vy: rnd(-260, -40), r: rnd(1.4, 5), l: 1 }); }
  function play(t, dt) {
    const e = t - st.t; if (!V) V = window.Storm({ make, put, lg, rg, paw, W, H: FH, FONT });
    if (st.phase === 'blow') {
      st.I = ease(clamp(e / 1.8, 0, 1)) * ease(clamp((st.dur - e) / 2.4, 0, 1)); st.ice = Math.max(st.ice, .95 * ease(clamp((e - 1) / 5, 0, 1))); const f = ease(clamp((e - .8) / (st.dur - 2), 0, 1)); for (let i = 0; i < N; i++) h[i] = st.h0[i] + (Math.max(st.dune[i], st.h0[i]) - st.h0[i]) * f; if (snd) snd.wind(st.I); if (e > st.dur) { st.I = 0; phase('calm'); }
    } else {
      st.ice = Math.max(0, st.ice - dt / 7);
      if (st.phase === 'calm' && e > 1.3 && A) { phase('try'); if (snd) snd.horn(); }
      else if (st.phase === 'try') {
        const left = 168 - st.x, v = st.stuck ? 0 : 230 * ease(clamp(e / 1, 0, 1)) * clamp(left / 150, .12, 1); st.x += v * dt; st.roll += (st.stuck ? 330 : v) * dt; const blade = st.x + 184; st.load = Math.min(1, st.load + clear(blade, dt) * STEP / 16000); if (blade > 0) spray(blade + 14, LH - 40, .5 + st.load * .6, dt);
        if (!st.stuck && left < 4) st.stuck = t; if (st.stuck) { spray(st.x - 26, LH - 12, 1.2, dt, -1); if (Math.random() < dt * 20) puffs.push({ x: st.x + 103, y: LH - 118, r: 5, l: 1.2, d: 1 }); } if (snd) snd.engine(st.stuck ? 1.25 : 1, st.load, -.6); if (st.stuck && t - st.stuck > 3.6) phase('back');
      } else if (st.phase === 'back') { const v = 205 * ease(clamp((e - .3) / .8, 0, 1)); st.x -= v * dt; st.roll -= v * dt; st.load = Math.max(0, st.load - dt * 2); if (snd) { snd.engine(.8, 0, -.7); if ((e % .7) < dt) snd.beep(); } if (st.x < -240) phase('hush'); }
      else if (st.phase === 'hush' && e > .9) { phase('big'); st.x = -360; st.signs = st.heroes.map(V.plate); if (snd) snd.horn(true); }
      else if (st.phase === 'big') {
        const v = 262 * ease(clamp(e / 1.6, 0, 1)); st.x += v * dt; const nose = st.x + 322, on = nose > 0 && nose < W + 40; clear(nose - 26, dt); st.jet = clamp(st.jet + (on ? dt * 2 : -dt * 3), 0, 1);
        if (on) { spray(nose - 4, LH - 60, 1.3, dt); const X = st.x + V.OUT[0], y = LH + V.OUT[1]; for (let i = 0; i < 6; i++) if (Math.random() < dt * 60 * st.jet) bits.push({ x: X + rnd(0, 14), y: y + rnd(-12, 12), vx: rnd(380, 800), vy: rnd(-300, -20), r: rnd(1.4, 5.5), l: 1.4 }); }
        if (Math.random() < dt * 10) puffs.push({ x: st.x + 30, y: LH - 205, r: 6, l: 1.1 }); if (snd) snd.engine(ease(clamp(e / 1.5, 0, 1)) * clamp((W + 560 - st.x) / 700, 0, 1), on ? 1 : 0, (st.x / W) * 1.5 - .7, true);
        if (st.x > W + 590) { st = null; h.fill(0); goal.fill(0); n = 0; acc = 0; fall.style.display = 'none'; if (snd) snd.stop(); if (opt.onWind) opt.onWind(0); dirty = true; changed(); return; }
      }
    }
    if (opt.onWind) opt.onWind(st.I);
    // пелена, іній і напис
    if (st.I > 0 || st.ice > 0) {
      if (fall.style.display !== 'block') fall.style.display = 'block'; FS = fit(fall, FH); fx.setTransform(FS, 0, 0, FS, 0, 0); const q = t - st.show, a = st.phase === 'blow' ? clamp((q - .5) * 3, 0, 1) * clamp((Math.min(st.dur - (t - st.t), 7.5 - q)) * 1.6, 0, 1) : 0;
      V.draw(fx, t, dt, st.I, st.ice, { a, k: .9 + .1 * ease(clamp((q - .5) * 3, 0, 1)), y: opt.titleY, big: 'ЗАВІРЮХА!', names: st.heroes.map(o => `${o.nick} · ${o.sub}`) });
    } else if (fall.style.display !== 'none') fall.style.display = 'none';
  }
  function say(g, x, y, lines, a) {
    if (a <= 0) return; g.save(); g.globalAlpha = clamp(a, 0, 1); g.font = `800 25px ${FONT}`; const w = Math.max(...lines.map(s => g.measureText(s).width)) + 44, H = lines.length * 33 + 26, L0 = Math.max(12, x - 60);
    g.fillStyle = 'rgba(32,10,54,.95)'; g.strokeStyle = '#ff8a4a'; g.lineWidth = 3; g.beginPath(); g.roundRect(L0, y - H, w, H, 20); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + 6, y - 2); g.lineTo(x + 14, y + 20); g.lineTo(x + 32, y - 2); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 14, y + 20); g.lineTo(x + 32, y); g.stroke();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; lines.forEach((s, i) => { g.fillStyle = i ? '#ffb27a' : '#fff'; g.fillText(s, L0 + 22, y - H + 30 + i * 33); }); g.restore();
  }
  function drawStorm(g, t) {
    if (st.phase === 'try' || st.phase === 'back') { tractor(g, st.x + (st.stuck && st.phase === 'try' ? Math.sin(t * 31) * 2.2 : 0), t, { roll: st.roll, shake: st.stuck && st.phase === 'try' ? 1.8 : .5 }); if (st.load > .02 && st.phase === 'try') heap(g, st.x + 192, t, st.load); if (st.stuck) { const q = t - st.stuck; say(g, st.x + 30, LH - 182, q < 2 ? ['Ой! Застрягла…'] : ['Ой! Застрягла…', 'Кличу підмогу!'], Math.min(q * 4, st.phase === 'back' ? 1 - (t - st.t) * 1.5 : 1)); } }
    if (st.phase === 'big') {
      const X2 = st.x - 480; g.strokeStyle = '#2a2f39'; g.lineWidth = 5; g.beginPath(); g.moveTo(st.x - 228, LH - 60); g.quadraticCurveTo(st.x - 262, LH - 34, X2 + 176, LH - 40); g.stroke(); g.strokeStyle = '#ffb21f'; g.lineWidth = 2; g.stroke(); tractor(g, X2, t, { dog: false, shake: .2 });
      V.jet(g, st.x, LH - 3, t, st.jet); V.big(g, st.x, LH - 3, t, A, st.signs[Math.floor((t - st.t) / 2.4) % st.signs.length]);
    }
  }

  function drawSnow(g) {
    let top = 0; for (let i = 0; i < N; i++) top = Math.max(top, h[i]); if (top < .4) return;
    const line = (k, dy) => { g.beginPath(); g.moveTo(-4, LH + 4); for (let i = 0; i < N; i++) g.lineTo(i * STEP, LH - h[i] * k + dy); g.lineTo(W + 4, LH + 4); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(8,16,40,.5)'; g.shadowBlur = 7 * S; g.fillStyle = lg(g, 0, LH - Math.max(14, top), 0, LH, '#ffffff', '#e6f1f9', '#b4cee4'); line(1, 0); g.fill(); g.restore();
    g.fillStyle = 'rgba(140,175,210,.35)'; line(.62, 1); g.fill(); g.fillStyle = 'rgba(225,238,248,.75)'; line(.5, 1); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; for (let i = 3; i < N; i += 7) { const a = Math.sin(i * 12.9) * .5 + .5; if (h[i] > 9) { g.globalAlpha = .4 + .5 * a; g.beginPath(); g.arc(i * STEP + a * 20, LH - h[i] * (.3 + .5 * a), .8 + a, 0, TAU); g.fill(); } } g.globalAlpha = 1;
  }

  function fit(c, H) { const r = c.parentNode.getBoundingClientRect(), w = Math.round(clamp(r.width * Math.min(devicePixelRatio || 1, 2), 480, 3840)); if (Math.abs(w - c.width) > 1) { c.width = w; c.height = Math.round(w * H / W); dirty = true; } return w / W; }
  function step(t, dt) {
    now = t; S = fit(low, LH); if (!st) acc += dt;
    if (!st && !tr && pend.length && !(opt.hold && opt.hold())) { const c = Date.now(); pend = pend.filter(o => c < (o.till || 0) && !(opt.seen && opt.seen(o))); if (pend.some(o => c >= o.from)) { const q = pend; pend = []; begin(q); } }
    if (st) play(t, dt);
    if (acc >= EVERY && !tr && !st) { acc = 0; portion(); }
    // порція падає й лягає
    if (flakes.length) {
      if (fall.style.display !== 'block') fall.style.display = 'block'; FS = fit(fall, FH); fx.setTransform(FS, 0, 0, FS, 0, 0); fx.clearRect(0, 0, W, FH); fx.fillStyle = '#fff';
      flakes = flakes.filter(f => { if ((f.w -= dt) > 0) return true; f.y += f.v * dt; f.x += (f.d + Math.sin(t * 2 + f.p) * 22) * dt; if (f.y > FH - at(f.x) - 2) return false; fx.globalAlpha = f.a * clamp(-f.w * 4, 0, 1) * (1 - .5 * Math.sin(Math.PI * clamp((f.y - 120) / 800, 0, 1))); fx.beginPath(); fx.arc(f.x, f.y, f.r, 0, TAU); fx.fill(); return true; }); fx.globalAlpha = 1;
      if (!flakes.length) { fx.clearRect(0, 0, W, FH); fall.style.display = 'none'; }
    }
    const grow = now - lastDrop > 2.4 || !flakes.length; let moving = false;
    if (!tr && !st && grow) for (let i = 0; i < N; i++) { const d = goal[i] - h[i]; if (Math.abs(d) > .04) { h[i] += clamp(d, -dt * 1.2, dt * Math.max(2.2, d * .7)); moving = true; } }
    if (n >= MAX && !tr && !st && !(opt.hold && opt.hold()) && !flakes.length && !moving && (wait += dt) > 3) plow();
    // тракторець їде
    if (tr) {
      const e = t - tr.t, v = 215 * ease(clamp(e / 1.2, 0, 1)); tr.x += v * dt; const blade = tr.x + 184, lim = Math.min(N, Math.floor(blade / STEP)); let got = 0;
      for (let i = 0; i < lim; i++) { if (goal[i] > 0) { got += h[i]; goal[i] = 0; h[i] = Math.min(h[i], 1.6); } h[i] = Math.max(0, h[i] - dt * .5); }
      tr.load += got * STEP / 26000; if (blade > 0 && blade < W && tr.load > .02) { for (let k = 0; k < 2; k++) if (Math.random() < dt * 40) bits.push({ x: blade + rnd(10, 60 * clamp(tr.load, .3, 1)), y: LH - rnd(10, 20 + 34 * clamp(tr.load, 0, 1)), vx: rnd(150, 330), vy: rnd(-150, -30), r: rnd(1.2, 4), l: 1 }); }
      if (snd) snd.engine(ease(clamp(e / 1.2, 0, 1)) * clamp((W + 260 + tr.tail - tr.x) / 420, 0, 1), blade > 0 && blade < W ? clamp(tr.load, 0, 1) : 0, (tr.x / W) * 1.5 - .7);
      if (Math.random() < dt * 14) puffs.push({ x: tr.x + 103, y: LH - 118, r: 3, l: 1 });
      if (tr.x > W + 90 + tr.tail) { tr = null; if (snd) snd.stop(); h.fill(0); goal.fill(0); n = 0; wait = 0; opt.onPlow && opt.onPlow(false); changed(); }
    }
    bits = bits.filter(b => { b.l -= dt * 1.1; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.l > 0 && b.y < LH; }); puffs = puffs.filter(p => { p.l -= dt * .9; p.y -= 26 * dt; p.x -= 14 * dt; p.r += 9 * dt; return p.l > 0; });
    if (!(dirty || moving || tr || st || bits.length || puffs.length)) return; dirty = !!(moving || tr || st || bits.length || puffs.length);
    const g = lx; g.setTransform(S, 0, 0, S, 0, 0); g.clearRect(0, 0, W, LH); g.imageSmoothingQuality = 'high'; g.lineCap = g.lineJoin = 'round'; drawSnow(g);
    puffs.forEach(p => { g.globalAlpha = .6 * p.l; const c = p.d ? '96,98,112' : '230,236,246'; g.fillStyle = rg(g, p.x, p.y, 0, p.x, p.y, p.r * 1.5, `rgba(${c},.8)`, `rgba(${c},.45)`, `rgba(${c},0)`); g.fillRect(p.x - p.r * 1.5, p.y - p.r * 1.5, p.r * 3, p.r * 3); }); g.globalAlpha = 1;
    if (tr) { cars(g, tr.x, t); tractor(g, tr.x, t); if (tr.load > .01 && tr.x + 184 < W + 60) heap(g, tr.x + 192, t, tr.load); }
    if (st) drawStorm(g, t);
    g.fillStyle = '#fff'; bits.forEach(b => { g.globalAlpha = clamp(b.l * 1.6, 0, 1); g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }); g.globalAlpha = 1;
  }
  const round = a => Array.from(a, v => Math.round(v * 10) / 10);
  const api = {
    step, portion, plow, storm, raid: (nick, v) => load1('raid', nick, v), donate: (nick, v) => load1('don', nick, v), busy: () => !!tr || !!(st && st.phase !== 'blow'), info: () => ({ n, acc: Math.round(acc), snow: Math.round(Math.max(...h)), falling: flakes.length, tractor: tr && Math.round(tr.x), storm: st ? st.phase : pend.length ? 'soon' : null, heroes: st ? st.heroes.length : 0, cars: tr ? tr.cars.length : 0, cargo: [cargo.raid && cargo.raid.nick, cargo.don && cargo.don.nick] }),
    fillUp() { if (st) return; while (n < MAX) land(); h.set(goal); dirty = true; }, clear() { h.fill(0); goal.fill(0); n = 0; acc = 0; wait = 0; if (tr && snd) snd.stop(); tr = null; cargo = { raid: null, don: null }; if (st) { if (snd) snd.stop(); if (opt.onWind) opt.onWind(0); } st = null; pend = []; flakes = []; bits = []; fall.style.display = 'none'; dirty = true; },
    // завірюха, що ще не почалась, переживе оновлення джерела
    save: () => ({ n, acc: Math.round(acc), g: round(goal), s: st && st.phase !== 'big' ? st.heroes : pend, c: tr ? { raid: cargo.raid || tr.cargo.raid, don: cargo.don || tr.cargo.don } : cargo }),
    restore(d) { if (!d || !Array.isArray(d.g) || d.g.length !== N) return; n = clamp(d.n | 0, 0, MAX); acc = clamp(+d.acc || 0, 0, EVERY); goal.set(d.g.map(v => +v || 0)); h.set(goal); if (Array.isArray(d.s)) pend = d.s.slice(0, 3).map(o => ({ ...o, e: o.e || 0 })); if (d.c) cargo = { raid: d.c.raid || null, don: d.c.don || null }; dirty = true; }
  };
  api.ready = Promise.all(Object.keys(L).map(load)).then(() => { if (Object.keys(L).every(k => img[k])) build(); });
  return api;
};
