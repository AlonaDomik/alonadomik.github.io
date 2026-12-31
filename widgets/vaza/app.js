/* Події від Streamer.bot: CustomEvent 'alona-vaza', detail {nick, num}. Текст побажання береться з pobazhannia.json за номером.
   Параметри адреси: ?sound=0 — без звуку, ?w=78 — ширина сцени у відсотках кадру, ?test=37 — показати побажання одразу */
(() => {
  const q = new URLSearchParams(location.search), cv = document.getElementById('c'), HOT = 81;
  const V = window.Vaza(cv, { sound: q.get('sound') === '0' ? null : window.Sound(true) });
  const part = Math.max(20, Math.min(100, parseFloat(q.get('w')) || 78)) / 100;
  function fit() { const w = Math.min(innerWidth * part, innerHeight * .97 * V.W / V.H); cv.style.width = w + 'px'; V.size(Math.max(300, w * Math.min(2, devicePixelRatio || 1))); }
  let list = null;
  const lists = fetch('pobazhannia.json', { cache: 'no-cache' }).then(r => r.json()).then(l => { list = l; }).catch(() => {});
  async function take(d) {
    await lists; const n = Math.round(+d.num); const text = (list && list[n - 1]) || d.text; if (!text) return;
    V.show({ nick: d.nick || 'зграї', num: n, text, hot: n >= HOT });
  }
  addEventListener('alona-vaza', e => take(e.detail || {}));
  addEventListener('resize', fit);
  V.ready.then(() => { fit(); if (q.get('test')) take({ nick: q.get('nick') || 'Варенич', num: q.get('test') }); (function loop(ts) { V.draw(ts / 1000); requestAnimationFrame(loop); })(performance.now()); });
  window.vaza = { V, take };
})();
