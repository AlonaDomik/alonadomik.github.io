/* Скляний шарик з аватаркою глядача (редімка «Повісити шарик»). Спільний для ялинки й гірлянди.
   Прикраса {type: 'face', nick, id, a: адреса аватарки, col: колір ніка}. Поки аватарка вантажиться або її немає, на шарику перша літера ніка. */
window.AvatarBall = function (FONT) {
  const TAU = Math.PI * 2, W = 108, H = 124, X = 54, Y = 75, R = 45, Q = 3, cache = {}, COLS = ['#ff4fc3', '#19b5f2', '#ffb21f', '#41d98a', '#a56bff', '#ff6a2b'];
  const lg = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
  const good = u => /^https:\/\/static-cdn\.jtvnw\.net\/[\w\-./%]+$/.test(u || '');      // лише картинки Twitch
  function draw(c, it, img, col) {
    const g = c.getContext('2d'); g.setTransform(Q, 0, 0, Q, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.lineCap = g.lineJoin = 'round';
    // золота шапочка з гачком
    g.strokeStyle = '#e9b44a'; g.lineWidth = 3; g.beginPath(); g.arc(X, 13, 7.5, 0, TAU); g.stroke(); g.fillStyle = lg(g, X - 11, 0, X + 11, 0, '#a66c10', '#ffe9a0', '#d79421', '#8a5608'); g.beginPath(); g.roundRect(X - 11, 20, 22, 14, 3.5); g.fill();
    // кольоровий обідок
    g.fillStyle = lg(g, X - R, Y - R, X + R, Y + R, '#ffffff', col, col, '#2a0d3c'); g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, R - 5.5, 0, TAU); g.fill();
    // аватарка
    const r = R - 7; g.save(); g.beginPath(); g.arc(X, Y, r, 0, TAU); g.clip();
    if (img) { const s = Math.min(img.width, img.height); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, X - r, Y - r, r * 2, r * 2); }
    else { g.fillStyle = lg(g, X, Y - r, X, Y + r, '#5a2a8a', '#2b0d3e'); g.fillRect(X - r, Y - r, r * 2, r * 2); g.fillStyle = '#fff'; g.font = `900 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((it.nick || '?').charAt(0).toUpperCase(), X, Y + 3); }
    // скло: тінь по краю, відблиски
    let q = g.createRadialGradient(X - 8, Y - 10, r * .55, X, Y, r); q.addColorStop(0, 'rgba(20,6,40,0)'); q.addColorStop(.75, 'rgba(20,6,40,.1)'); q.addColorStop(1, 'rgba(20,6,40,.55)'); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2);
    g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(X - 13, Y - 25, 17, 8, -.55, 0, TAU); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(X - 21, Y - 24, 6.5, 3.6, -.75, 0, TAU); g.fill(); g.strokeStyle = 'rgba(210,240,255,.65)'; g.lineWidth = 2.6; g.beginPath(); g.arc(X, Y, r - 4, .35, 1.25); g.stroke();
    // сніг на шапочці
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X - 19, 37); g.quadraticCurveTo(X - 17, 27, X - 7, 28); g.quadraticCurveTo(X, 22, X + 8, 28); g.quadraticCurveTo(X + 18, 27, X + 19, 37); g.quadraticCurveTo(X + 9, 34, X + 4, 38); g.quadraticCurveTo(X - 4, 33, X - 9, 38); g.closePath(); g.fill();
  }
  return it => {
    const key = (it.id || it.nick) + '|' + (it.a || ''); if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = W * Q; c.height = H * Q; let h = 0; for (const x of it.nick || '') h = (h * 31 + x.charCodeAt(0)) >>> 0; const col = /^#[0-9a-f]{6}$/i.test(it.col || '') ? it.col : COLS[h % COLS.length];
    draw(c, it, null, col); let left = 3;
    const load = () => { const i = new Image(); i.onload = () => draw(c, it, i, col); i.onerror = () => { if (--left > 0) setTimeout(load, 4000); }; i.src = it.a; }; if (good(it.a)) load();
    return cache[key] = { c, w: W, h: H };
  };
};
