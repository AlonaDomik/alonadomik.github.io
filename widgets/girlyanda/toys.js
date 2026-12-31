/* Іграшки для гірлянди: ті самі, що на ялинці (з widgets/yalynka/tree.js). */
window.Toys = function (FONT) {
  const TAU = Math.PI * 2;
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
  const SIZE = { ball: .92, glass: .84, orange: .74, cookie: .82, gift: .84, crystal: .86, star: 1 };


  const GLOW = { glass: '#ff9a3a', star: '#ffc53a', crystal: o => GEMGLOW[o.c || 0] };
  make.face = window.AvatarBall(FONT); SIZE.face = 1.02;      // шарик з аватаркою, ../yalynka/avatar.js
  return { make, SIZE, GEMGLOW, GLOW };
};
