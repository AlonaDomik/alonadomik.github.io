/* Лише завірюха: для сцени з ялинкою та інших сцен без гірлянди. Без порцій снігу й звичайних виїздів тракторця.
   Поки мете, сторінка каже ялинці, який вітер і чи Апероль зараз за кермом (BroadcastChannel «alona»). */
(function () {
  'use strict';
  const q = new URLSearchParams(location.search), DEMO = !!q.get('demo'), KEY = 'alona_zaviryuha_v1', MIN = 60000, now = () => Date.now(), link = window.StormLink;
  const snd = window.Sound(q.get('sound') === '1'); let don = [], timer = 0, sent = 0;
  // салют о 00:00 на весь кадр; цифри й привітання показує сама ялинка
  const NY = window.NewYear({ cv: document.getElementById('salute'), area: [90, 1830, 170, 540, 200], snd });
  const L = window.Ground(document.getElementById('low'), document.getElementById('fall'), {
    every: Infinity, snd, hold: () => NY.busy(), titleY: parseInt(q.get('title'), 10) || 190, seen: DEMO ? null : link.seen, mark: DEMO ? null : link.mark, onChange: () => { clearTimeout(timer); timer = setTimeout(write, 400); },
    onWind(v) { const t = performance.now(); if (t - sent > 110) { sent = t; link.send({ k: 'gale', v, drive: L.busy() }); } }
  });
  function write() { if (DEMO) return; try { localStorage.setItem(KEY, JSON.stringify({ don, low: L.save() })); } catch (e) {} }
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && !DEMO) { don = o.don || []; L.restore(o.low); } } catch (e) {}

  const str = v => String(v == null ? '' : v).trim(), num = v => { const n = parseFloat(str(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }, money = n => (Math.round(n * 100) / 100).toLocaleString('uk-UA') + ' ₴';
  const on = {
    // 2,5 с паузи: спершу Апероль біля ялинки береться вішати келих, а тоді здіймається вітер
    donate(d) { const v = num(d.v); if (v >= window.STORM.donate) L.storm(str(d.n) || 'Анонім', `донат ${money(v)}`, v / 5000, { wait: 2500, keep: 60 * MIN }); },
    raid(d) { const v = Math.round(num(d.v)); if (v >= window.STORM.raid) L.storm(str(d.n) || 'Рейд', `рейд: ${v}`, v / 100); },
    storm(d) { L.storm(str(d.n) || 'Зграя', 'кличе зиму', .2); },
    newyear(d) { NY.trial(num(d.v) || 20); },
    clear() { L.clear(); write(); }
  };
  function take(d) { if (d && typeof d === 'object' && Object.prototype.hasOwnProperty.call(on, d.k)) on[d.k](d); }
  const read = e => { try { return typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail; } catch (x) { return null; } };
  addEventListener('alona-tree', e => take(read(e)));
  addEventListener('alona-goal', e => {
    const p = read(e); if (!p || !p.isDonation || !p.donate) return; const id = str(p.donate.id) || [p.donate.name, p.donate.amount, Math.floor(now() / 20000)].join('|');
    if (don.includes(id)) return; don = don.concat(id).slice(-60); take({ k: 'donate', n: p.donate.name, v: p.donate.amount }); write();
  });
  addEventListener('pagehide', write);

  let last = 0; const frame = ts => { requestAnimationFrame(frame); const t = ts / 1000; NY.step(t); L.step(t, Math.min(.05, Math.max(0, t - last))); last = t; };
  Promise.all([L.ready, document.fonts ? Promise.race([document.fonts.load('900 60px Montserrat', 'Зграя'), new Promise(r => setTimeout(r, 1500))]).catch(() => 0) : 0]).then(() => requestAnimationFrame(frame));
  if (DEMO) { document.body.style.background = '#1a2236'; setTimeout(function next() { L.storm('Пан_Пряник', 'донат 700 ₴', .15); setTimeout(next, 42000); }, 1200); }
  window.zaviryuha = { L, NY, take };
})();
