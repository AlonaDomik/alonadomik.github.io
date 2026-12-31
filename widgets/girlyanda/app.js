/* Гірлянда зграї: приймання подій і збереження стану.
   Події приходять через OBS (obs-browser, vendor-запит emit_event), ті самі, що чує ялинка:
     alona-tree — від дії «Ялинка зграї: події» (чат, стріки, сабки, бітси, фолови, рейд, команда, старт і кінець ефіру)
     alona-goal — від донат-цілі: з неї беремо донати
   Смерть у грі приходить від сторінки лічильника (death-counter.html) каналом BroadcastChannel «alona». */
(function () {
  'use strict';
  // ---------- налаштування (суми ті самі, що в ялинки) ----------
  const DONATE_MIN = 100;      // від цієї суми донат вішається на гірлянду (скляна куля)
  const DONATE_BIG = 500;      // від цієї суми — келих шпріца
  const DONATE_HUGE = 1000;    // від цієї суми — келих ще більший
  const BITS_MIN = 100;        // від цієї кількості бітсів вішається кришталь; менші суми одного глядача додаються
  const ORANGE_EVERY = 30;     // повідомлень за стрім до апельсинової скибочки
  const SNOW_EVERY = 5;        // раз на стільки хвилин з гілок падає порція снігу
  const SNOW_PORTIONS = 4;     // після стількох порцій виїжджає тракторець
  // пороги завірюхи (донат від 500 ₴, будь-який рейд) — на початку link.js, спільні з zaviryuha.html
  const RECONNECT_MIN = 20;    // якщо ефір перервався менш ніж на стільки хвилин, прикраси лишаються

  const q = new URLSearchParams(location.search), DEMO = !!q.get('demo'), KEY = 'alona_girlyanda_v1', now = () => Date.now(), MIN = 60000;
  let st = { started: 0, stopped: 0, last: 0, count: {}, best: 0, bits: {}, don: [], ball: 0, g: null, low: null }, timer = 0;

  const snd = window.Sound(q.get('sound') === '1');   // ?sound=1 вмикає всі звуки
  // новорічний відлік і салют: працює сам за годинником, ?ny=20 — репетиція на 20 секунд
  const NY = window.NewYear({ cv: document.getElementById('salute'), text: true, area: [90, 1830, 180, 480, 200], low: [560, 560, 700], snd, onStart: () => snd.rustle(.6), onGo: () => G.newyear() });
  const G = window.Garland(document.getElementById('cv'), { snd, crowd: Math.max(2, parseInt(q.get('crowd'), 10) || 10), onChange: () => save(),
    ny: NY, onFrame: (t, dt) => { NY.step(t); if (L) L.step(t, dt); }, extraSnow: () => !!L && L.portion(true), busy: () => !!L && L.busy(),
    onBig: it => { if (L && it.v >= window.STORM.donate) L.storm(it.nick, `донат ${money(it.v)}`, it.v / 5000, { e: it.e }); } });
  // сніг унизу й тракторець; ?ground=0 вимикає
  const L = q.get('ground') === '0' ? null : window.Ground(document.getElementById('low'), document.getElementById('fall'), {
    every: (parseFloat(q.get('every')) || SNOW_EVERY) * 60, portions: SNOW_PORTIONS, snd, toys: window.Toys('Montserrat, "Segoe UI", system-ui, sans-serif'), seen: DEMO ? null : window.StormLink.seen, mark: DEMO ? null : window.StormLink.mark, onChange: () => save(), hold: () => NY.busy(), onDrop: () => G.drop(), onWind: v => G.wind(v) });
  function save() { clearTimeout(timer); timer = setTimeout(write, 600); }
  function write() { if (DEMO) return; try { st.g = G.save(); st.low = L && L.save(); localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function wipe() { G.clear(); if (L) L.clear(); st.count = {}; st.bits = {}; st.best = 0; st.ball = 0; save(); }

  // ---------- відновлення: лише в межах того самого ефіру ----------
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (old && old.last && !DEMO) {
      st.don = old.don || [];
      const ended = old.stopped > old.started && now() - old.stopped > RECONNECT_MIN * MIN, stale = now() - old.last > 8 * 60 * MIN;
      if (!ended && !stale) { st = Object.assign(st, old); if (old.g) G.restore(old.g); if (L) L.restore(old.low); }
    }
  } catch (e) {}

  // ---------- події ----------
  const str = v => String(v == null ? '' : v).trim(), num = v => { const n = parseFloat(str(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const money = n => (Math.round(n * 100) / 100).toLocaleString('uk-UA') + ' ₴';
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
  const orange = nick => G.hang({ type: 'orange', nick }, `${ORANGE_EVERY} повідомлень`);

  const on = {
    chat(d) {
      const nick = str(d.n), id = (str(d.id) || nick).toLowerCase(); if (!id) return;
      G.light(id, nick || id, str(d.c), !!d.f); if (d.z) G.shout(id);
      const c = st.count[id] = (st.count[id] || 0) + 1; if (c === ORANGE_EVERY) orange(nick || id);
    },
    orange(d) { orange(str(d.n) || 'Зграя'); },
    // редімка за бали каналу: шарик з аватаркою
    face(d) { const nick = str(d.n), id = (str(d.id) || nick).toLowerCase(); if (id) G.hang({ type: 'face', nick: nick || id, id, a: str(d.a), col: str(d.c) }, 'мій шарик у зграї'); },
    unface(d) { G.unface(str(d.n)); },
    streak(d) { const v = Math.max(1, Math.round(num(d.v))); G.hang({ type: 'cookie', n: v, nick: str(d.n) || 'Зграя' }, `стрік ${v} ${plural(v, 'стрім', 'стріми', 'стрімів')}`); },
    gift(d) { const v = Math.max(1, Math.round(num(d.v))); G.hang({ type: 'gift', n: v, nick: str(d.n) || 'Анонім' }, v === 1 ? 'подарункова сабка' : `подарункові сабки ×${v}`); },
    bits(d) {
      const v = Math.round(num(d.v)), id = str(d.id).toLowerCase(), nick = str(d.n) || 'Анонім'; if (v < 1) return;
      if (id) { G.light(id, nick, str(d.c)); G.spark(id); }
      const key = id || '?', sum = (st.bits[key] || 0) + v; if (sum < BITS_MIN) { st.bits[key] = sum; return; }
      st.bits[key] = 0; const c = sum >= 1000 ? 2 : sum >= 500 ? 1 : 0;
      G.hang({ type: 'crystal', c, k: sum >= 5000 ? 1.3 : [.9, 1.05, 1.18][c], nick }, `${sum.toLocaleString('uk-UA')} ${plural(sum, 'бітс', 'бітси', 'бітсів')}`);
    },
    donate(d) {
      const nick = str(d.n) || 'Анонім', v = num(d.v), why = `донат ${money(v)}`; if (v < DONATE_MIN) return; if (L) L.donate(nick, v);
      if (v >= DONATE_BIG) G.hang({ type: 'glass', nick, v, e: now(), k: v >= DONATE_HUGE ? 1.4 : 1.2 }, why);
      else G.hang({ type: 'ball', c: st.ball++ % 5, nick, k: v >= 300 ? 1.12 : v >= 200 ? 1.05 : .96 }, why);
      if (v > st.best) { st.best = v; G.hang({ type: 'star', nick }, 'найбільший донат'); }
    },
    follow(d) { G.follow(str(d.n) || 'Новий друг'); },
    raid(d) { const nick = str(d.n) || 'Рейд', v = Math.round(num(d.v)); const big = !!L && v >= window.STORM.raid; if (L) L.raid(nick, v); G.raid(nick, v, big); if (big) L.storm(nick, `рейд: ${v}`, v / 100); },
    storm(d) { if (L) L.storm(str(d.n) || 'Зграя', 'кличе зиму', .2); },
    death() { G.death(); },
    shake() { G.shake(); },
    plow() { if (L) L.plow(); },
    party() { G.party(); },
    newyear(d) { NY.trial(num(d.v) || 20); },
    clear() { wipe(); },
    // Новий ефір — чиста гірлянда. Коротке перепідключення прикраси не стирає.
    start() {
      const live = st.started && (st.stopped > st.started ? now() - st.stopped < RECONNECT_MIN * MIN : now() - st.last < RECONNECT_MIN * MIN && now() - st.started < 14 * 60 * MIN);
      if (!live) wipe(); st.started = now(); st.stopped = 0;
    },
    stop() { st.stopped = now(); }
  };
  function take(d) {
    if (!d || typeof d !== 'object' || !Object.prototype.hasOwnProperty.call(on, d.k)) return;
    on[d.k](d); st.last = now(); save();
  }
  const read = e => { try { return typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail; } catch (x) { return null; } };
  addEventListener('alona-tree', e => { const d = read(e); G.ready.then(() => take(d)); });
  addEventListener('alona-goal', e => {
    const p = read(e); if (!p || !p.isDonation || !p.donate) return;
    const id = str(p.donate.id) || [p.donate.name, p.donate.amount, Math.floor(now() / 20000)].join('|');
    if (st.don.includes(id)) return; st.don.push(id); st.don = st.don.slice(-60);
    G.ready.then(() => take({ k: 'donate', n: p.donate.name, v: p.donate.amount }));
  });
  try { const ch = new BroadcastChannel('alona'); ch.onmessage = e => { if (e.data && e.data.k === 'death') G.ready.then(() => take({ k: 'death' })); }; } catch (e) {}
  addEventListener('pagehide', write);

  // ---------- перевірка у звичайному браузері: index.html?demo=1 ----------
  if (DEMO) {
    document.body.style.background = '#1a2236';
    const N = ['Мандаринка', 'Пан_Пряник', 'Кіт_у_шапці', 'Сніговик77', 'Варенич', 'Лапатий', 'Борщик', 'Пухнастик', 'Гілочка', 'Бублик', 'Снігур', 'Пампушка', 'Коржик', 'Зимобор', 'Чайок', 'Совеня', 'Мокка', 'Барбарис', 'Крига', 'Жужа', 'Полярник', 'Дзвоник', 'Сойка', 'Маківка'];
    const show = [{ k: 'streak', n: N[4], v: 25 }, { k: 'donate', n: N[1], v: 150 }, { k: 'follow', n: 'Нова_Лапка' }, { k: 'gift', n: N[2], v: 5 }, { k: 'chat', n: 'Гість_каналу', f: 1 }, { k: 'donate', n: N[3], v: 700 }, { k: 'death' }, { k: 'bits', n: N[6], id: 'b', v: 500 }, { k: 'raid', n: 'Сусідній_канал', v: 42 }, { k: 'orange', n: N[8] }, { k: 'party' }, { k: 'donate', n: N[9], v: 1500 }, { k: 'shake' }, { k: 'plow' }, { k: 'storm', n: 'Зимобор' }];
    G.ready.then(() => {
      N.forEach((n, i) => setTimeout(() => take({ k: 'chat', n }), 500 + i * 250));
      let i = 0; setTimeout(function next() { take(show[i++ % show.length]); setTimeout(next, 7000); }, 7000);
      setInterval(() => take({ k: 'chat', n: N[Math.floor(Math.random() * N.length)] }), 1900);
    });
  }
  window.girlyanda = { G, L, NY, take, state: () => st };
})();
