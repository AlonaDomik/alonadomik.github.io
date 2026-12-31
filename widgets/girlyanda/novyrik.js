/* Новорічний відлік і салют: спільне для гірлянди, ялинки й завірюхи.
   Остання хвилина року: вогники гаснуть один за одним, на останні 10 секунд — великі цифри, о 00:00 — салют.
   Час береться з годинника комп'ютера, де запущено OBS. Нічого вмикати не треба, спрацьовує щороку сам.
   NewYear({cv | host, area, text, snd, onStart, onTick, onGo})
     cv   — власне полотно на весь кадр 1920 x 1080 (гірлянда, завірюха); без нього салют малює господар через draw(ctx) (ялинка)
     area — [x0, x1, y0, y1, r] де розриваються ракети й який у них розмір
     text — писати відлік і привітання на полотні */
window.NewYear = function (opt) {
  const W = 1920, H = 1080, FONT = 'Montserrat, "Segoe UI", system-ui, sans-serif', TAU = Math.PI * 2, KEY = 'alona_ny_shown';
  const SPAN = 60, SHOW = 16, LATE = 600;      // секунд: відлік, салют, скільки чекати, якщо опівночі сцена була схована
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  const COLS = ['#ff5a36', '#ffb21f', '#ff4fc3', '#4fdcff', '#b07bff', '#6dff8a', '#fff0b0'];
  const cv = opt.cv || null, cx = cv && cv.getContext('2d'), [X0, X1, Y0, Y1, R0] = opt.area || [90, 1830, 150, 470, 200];
  let trial = null, target = 0, year = 0, done = 0, go = -999, now = 0, tick = 0, begun = 0, next = 0, shells = [], shown = false, live = true, marked = 0, fired = 0;
  addEventListener('obsSourceActiveChanged', e => { if (e.detail && typeof e.detail.active === 'boolean') live = e.detail.active; });

  // найближча північ 1 січня; перші 10 хвилин року ще рахується та, що минула
  function aim() {
    if (trial) { target = trial.at; return; }
    const d = new Date(), y = d.getFullYear(), t0 = new Date(y, 0, 1).getTime(); year = d - t0 < LATE * 1000 ? y : y + 1; target = new Date(year, 0, 1).getTime();
  }
  const left = () => (target - Date.now()) / 1000, span = () => trial ? trial.span : SPAN, party = () => now - go;
  const seen = () => { if (done === target) return true; if (trial) return false; try { return +localStorage.getItem(KEY) === target; } catch (e) { return false; } };

  // ---------- салют ----------
  // Місце кожної іскри рахується формулою від часу, тому хвостик — це просто та сама іскра трохи раніше.
  const PAW = (() => { const P = [], el = (x, y, a, b, r, n) => { for (let i = 0; i < n; i++) { const q = i / n * TAU, c = Math.cos(q) * a, s = Math.sin(q) * b; P.push([x + c * Math.cos(r) - s * Math.sin(r), y + c * Math.sin(r) + s * Math.cos(r)]); } }; el(0, .38, .56, .44, 0, 26); el(0, .38, .26, .2, 0, 9); [[-.78, -.16, -.45], [-.3, -.62, -.12], [.3, -.62, .12], [.78, -.16, .45]].forEach(([x, y, r]) => el(x, y, .19, .28, r, 12)); return P; })();
  function shell(x, y, kind, lift = .75) {
    const c = pick(COLS), c2 = pick(COLS.filter(q => q !== c)), z = R0 * rnd(.8, 1.12), sets = [], add = (list, col, o) => { for (let i = 0; i < 3; i++) sets.push({ p: list.filter((_, j) => j % 3 === i).map(p => [p[0], p[1]]), col, f: rnd(0, TAU), k: 2.1, g: 60, tail: .16, w: 3.8, ...o }); };
    const sphere = (n, a, b) => Array.from({ length: n }, () => { const q = rnd(0, TAU), v = rnd(a, b) ** .6; return [Math.cos(q) * v, Math.sin(q) * v]; }), ring = (n, r, sq = 1, tilt = 0) => Array.from({ length: n }, (_, i) => { const q = i / n * TAU, a = Math.cos(q) * r, b = Math.sin(q) * r * sq; return [a * Math.cos(tilt) - b * Math.sin(tilt), a * Math.sin(tilt) + b * Math.cos(tilt)]; });
    let life = 2.1;
    if (kind === 'paw') { life = 2.9; add(PAW, c === '#fff0b0' ? '#ffb21f' : c, { g: 22, tail: .1, w: 4.4, k: 2.8 }); }
    else if (kind === 'ring') { const t = rnd(-.6, .6); add(ring(42, 1.05, rnd(.3, .6), t), c, {}); add(sphere(36, 0, .35), c2, { w: 2.8 }); }
    else if (kind === 'willow') { life = 3; add(sphere(66, .3, 1), '#ffd98a', { g: 150, tail: .42, w: 2.4, k: 1.7 }); }
    else { add(sphere(105, .45, 1.05), c, {}); add(sphere(45, 0, .3), c2, { w: 3 }); }
    sets.forEach(s => s.p.forEach(p => { p[0] *= z * s.k; p[1] *= z * s.k; }));
    shells.push({ x, y, t: now, lift, sx: x + rnd(-60, 60), len: rnd(.75, 1) * Math.min(420, H * .4) * (R0 / 175), sets, life, z, c, pop: false });
  }
  const spot = side => { const m = (X0 + X1) / 2, x = side ? rnd(m + 40, X1) : rnd(X0, m - 40); return [x, opt.low && x < opt.low[0] ? rnd(opt.low[1], opt.low[2]) : rnd(Y0, Y1)]; };
  const KIND = ['ball', 'paw', 'ring', 'ball', 'willow', 'paw', 'ball', 'ring']; let order = 0;
  function volley() {
    const e = party(); if (e > SHOW - 3.4) return;
    if (fired !== go) { fired = go; [.12, .34, .55, .74, .93].forEach((f, i) => { const x = X0 + (X1 - X0) * f; shell(x, opt.low && x < opt.low[0] ? opt.low[1] : Y0 + (Y1 - Y0) * (i % 2 ? .15 : .55), i === 2 || i === 0 ? 'paw' : 'ball', .28 + i * .09); }); next = now + 1.1; return; }
    if (now < next) return; const n = e > SHOW - 5.2 ? 3 : Math.random() < .35 ? 2 : 1; for (let i = 0; i < n; i++) shell(...spot((order + i) % 2), KIND[order++ % KIND.length], rnd(.55, .85)); next = now + (e > SHOW - 5.2 ? .42 : rnd(.45, .85));
  }
  function draw(g) {
    if (!shells.length) return; g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    shells = shells.filter(s => now - s.t < s.lift + s.life);
    shells.forEach(s => {
      const e = now - s.t - s.lift;
      if (e < 0) { const p = clamp((now - s.t) / s.lift, 0, 1), f = q => { const u = 1 - (1 - clamp(q, 0, 1)) ** 2; return [s.sx + (s.x - s.sx) * u, s.y + s.len * (1 - u)]; }; [[.2, .25, 5], [.1, .6, 4], [.04, 1, 3]].forEach(([d, a, w]) => { g.globalAlpha = a * clamp((1 - p) * 6 + .25, 0, 1); g.strokeStyle = '#ffe3a0'; g.lineWidth = w; g.beginPath(); g.moveTo(...f(p - d)); g.lineTo(...f(p)); g.stroke(); }); return; }
      if (!s.pop) { s.pop = true; if (opt.snd && opt.snd.boom) opt.snd.boom(((s.x - (X0 + X1) / 2) / (X1 - X0)) * 1.4, s.z / R0); }
      if (e < .35) { const r = s.z * (.5 + e * 2.2), q = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r); q.addColorStop(0, '#ffffff'); q.addColorStop(.25, s.c + 'aa'); q.addColorStop(1, s.c + '00'); g.globalAlpha = .75 * (1 - e / .35); g.fillStyle = q; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.fill(); }
      const fade = clamp((s.life - e) / (s.life * .45), 0, 1);
      s.sets.forEach(q => {
        const u = v => (1 - Math.exp(-q.k * v)) / q.k, a = u(e), b0 = Math.max(0, e - q.tail * (.5 + .5 * fade)), b = u(b0), ga = q.g * (e - a), gb = q.g * (b0 - b), tw = fade < .8 ? .55 + .45 * Math.sin(now * 26 + q.f) : 1;
        g.beginPath(); q.p.forEach(([vx, vy]) => { g.moveTo(s.x + vx * b, s.y + vy * b + gb); g.lineTo(s.x + vx * a, s.y + vy * a + ga + .1); });
        g.globalAlpha = .3 * fade * tw; g.strokeStyle = q.col; g.lineWidth = q.w * 2.7; g.stroke(); g.globalAlpha = fade * tw; g.lineWidth = q.w; g.stroke(); g.globalAlpha = .85 * fade * tw * clamp(1.5 - e, 0, 1); g.strokeStyle = '#fff'; g.lineWidth = q.w * .45; g.stroke();
      });
    });
    g.restore();
  }

  // ---------- написи (гірлянда) ----------
  const CX = 962, dark = 'rgba(32,10,54,.92)';
  function big(g, s, x, y, size, k, a, cols = ['#fff6c8', '#ffc53a', '#ff6a2b']) {
    if (a <= 0) return; g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(x, y); g.scale(k, k); g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = dark; g.lineWidth = size * .15; g.strokeText(s, 0, 0); const q = g.createLinearGradient(0, -size * .4, 0, size * .4); cols.forEach((c, i) => q.addColorStop(i / (cols.length - 1), c)); g.fillStyle = q; g.fillText(s, 0, 0); g.restore();
  }
  function words(g) {
    const l = left(), p = party();
    if (l > 0 && l <= span()) {
      if (l > 10) { const s = `До Нового року ${clock(l)}`, a = clamp((span() - l) * 3, 0, 1) * clamp((l - 10) * 3, 0, 1); g.save(); g.globalAlpha = a; g.font = `800 27px ${FONT}`; const w = g.measureText('До Нового року 0:00').width + 48; g.fillStyle = dark; g.strokeStyle = '#ffc53a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(CX - w / 2, 68, w, 48, 24); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, CX, 93); g.restore(); }
      else { const n = Math.ceil(l), e = n - l; big(g, String(n), CX, 190, 170, 1 + .7 * (1 - ease(clamp(e / .22, 0, 1))), clamp(e * 9, 0, 1) * clamp((1 - e) * 5, 0, 1)); }
    }
    if (p >= 0 && p < 10) { const a = clamp((10 - p) * 1.6, 0, 1), k = back(clamp(p / .5, 0, 1)); big(g, String(year), CX, 215, 210, k * (1 + .012 * Math.sin(p * 4)), a); big(g, 'З Новим роком, зграє!', CX, 352, 58, back(clamp((p - .35) / .45, 0, 1)) || .001, p > .35 ? a : 0, ['#ffffff', '#ffe3ff']); }
  }
  const clock = l => { const n = Math.ceil(l); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

  function step(t) {
    now = t; aim(); const l = left();
    if (trial && l < -SHOW - 4) { trial = null; aim(); return finish(); }
    if (l > 0 && l <= span()) {
      if (begun !== target) { begun = target; tick = 0; if (opt.onStart) opt.onStart(); }
      const n = Math.ceil(l); if (n <= 10 && n !== tick) { tick = n; if (opt.snd) opt.snd.bell(n > 3 ? 784 : 1047, 0, .06, .5); if (opt.onTick) opt.onTick(n); }
    } else if (l <= 0 && l > (trial ? -8 : -LATE) && !seen()) { done = target; go = t; next = 0; shells = []; order = 0; if (opt.snd) [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => opt.snd.bell(f, i * .09, .07)); if (opt.onGo) opt.onGo(year); }
    // показане в одній сцені не повторюється в іншій
    if (!trial && live && party() > 3 && marked !== done) { marked = done; try { localStorage.setItem(KEY, String(done)); } catch (e) {} }
    if (party() < SHOW) volley(); finish();
  }
  function finish() {
    if (!cv) return; const l = left(), on = shells.length > 0 || party() < 10 || (opt.text && l > 0 && l <= span()); if (!on) { if (shown) { shown = false; cv.style.display = 'none'; } return; }
    if (!shown) { shown = true; cv.style.display = 'block'; } const r = cv.parentNode.getBoundingClientRect(), w = Math.round(clamp(r.width * Math.min(devicePixelRatio || 1, 2), 480, 3840)); if (Math.abs(w - cv.width) > 1) { cv.width = w; cv.height = Math.round(w * H / W); }
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.setTransform(w / W, 0, 0, w / W, 0, 0); draw(cx); if (opt.text) words(cx);
  }
  const api = {
    step, draw, left, clock,
    // скільки вогників із n горить під час відліку; null — відліку зараз немає
    lights(n) { const l = left(), s = span(); return l <= 0 || l > s ? null : l > 10 && s > 10 ? 10 + Math.ceil((l - 10) / (s - 10) * (n - 10)) : Math.min(n, Math.ceil(l)); },
    counting: () => { const l = left(); return l > 0 && l <= span(); }, partying: () => party() < SHOW,
    // на цей час нові завірюхи (busy) і хмаринки біля ялинки (soon) чекають
    busy: () => { const l = left(); return (l > 0 && l < span() + 2) || party() < SHOW; }, soon: () => { const l = left(); return (l > 0 && l < 17) || party() < 8; },
    // репетиція або повтор: !ялинка відлік або ?ny=20; у січні й лютому вітає з роком, що вже настав
    trial(sec) { aim(); const l = left(); if (!trial && l > -SHOW && l < 90) return false; sec = clamp(+sec || 20, 3, 60); trial = { at: Date.now() + sec * 1000, span: sec }; const d = new Date(); year = d.getFullYear() + (d.getMonth() < 2 ? 0 : 1); aim(); return true; },
    info: () => ({ left: Math.round(left() * 10) / 10, trial: !!trial, year, shells: shells.length, party: party() < SHOW })
  };
  aim(); const q = parseFloat(new URLSearchParams(location.search).get('ny')); if (q > 0) api.trial(q);
  return api;
};
