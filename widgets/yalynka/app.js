/* Ялинка зграї: приймання подій зі Streamer.bot і збереження стану.
   Події приходять через OBS (obs-browser, vendor-запит emit_event):
     alona-tree — від дії «Ялинка зграї» (чат, стріки, сабки, бітси, команда, старт і кінець ефіру)
     alona-goal — від донат-цілі: з неї беремо донати, окремо нічого налаштовувати не треба */
(function () {
  'use strict';
  // ---------- налаштування ----------
  const DONATE_MIN = 100;      // від цієї суми донат вішається на ялинку (скляна куля)
  const DONATE_BIG = 500;      // від цієї суми — великий келих шпріца
  const DONATE_HUGE = 1000;    // від цієї суми — келих ще більший
  const BITS_MIN = 100;        // від цієї кількості бітсів вішається кришталь; менші суми одного глядача додаються
  const ORANGE_EVERY = 30;     // повідомлень за стрім до апельсинової скибочки
  const RECONNECT_MIN = 20;    // якщо ефір перервався менш ніж на стільки хвилин, прикраси лишаються

  const q = new URLSearchParams(location.search), KEY = 'alona_yalynka_v1', now = () => Date.now(), MIN = 60000;
  let st = { started: 0, stopped: 0, last: 0, count: {}, best: 0, bits: {}, don: [], ball: 1, tree: null }, timer = 0;

  // новорічний відлік і салют (novyrik.js лежить поруч із гірляндою): працює сам за годинником, ?ny=20 — репетиція на 20 секунд
  const NY = window.NewYear({ area: [140, 1000, -225, 130, 122], snd: window.Sound(q.get('sound') !== '0'), onStart: () => tree.nystart(), onGo: y => tree.newyear(y) });
  const tree = window.Tree(document.getElementById('cv'), {
    sound: q.get('sound') !== '0', crowd: Math.max(2, parseInt(q.get('crowd'), 10) || 10), ny: NY, onChange: () => save()
  });
  function save() { clearTimeout(timer); timer = setTimeout(write, 600); }
  function write() { if (q.get('demo')) return; try { st.tree = tree.save(); localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function wipe() { tree.clear(); st.count = {}; st.bits = {}; st.best = 0; st.ball = 1; save(); }

  // ---------- відновлення: лише в межах того самого ефіру ----------
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (old && old.last && !q.get('demo')) {
      st.don = old.don || [];
      const ended = old.stopped > old.started && now() - old.stopped > RECONNECT_MIN * MIN, stale = now() - old.last > 8 * 60 * MIN;
      if (!ended && !stale) { st = Object.assign(st, old); if (old.tree) tree.restore(old.tree); }
    }
  } catch (e) {}

  // ---------- події ----------
  const str = v => String(v == null ? '' : v).trim(), num = v => { const n = parseFloat(str(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const money = n => (Math.round(n * 100) / 100).toLocaleString('uk-UA') + ' ₴';
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

  const on = {
    chat(d) {
      const nick = str(d.n), id = (str(d.id) || nick).toLowerCase(); if (!id) return;
      tree.light(id, nick || id, str(d.c)); if (d.z) tree.shout(id);
      const c = st.count[id] = (st.count[id] || 0) + 1;
      if (c === ORANGE_EVERY) tree.hang({ type: 'orange', nick }, [nick, `${ORANGE_EVERY} повідомлень за стрім`, 'Вішаю апельсинку!']);
      save();
    },
    orange(d) { const nick = str(d.n) || 'Зграя'; tree.hang({ type: 'orange', nick }, [nick, `${ORANGE_EVERY} повідомлень за стрім`, 'Вішаю апельсинку!']); },
    // редімка за бали каналу: шарик з аватаркою
    face(d) { const nick = str(d.n), id = (str(d.id) || nick).toLowerCase(); if (id) tree.hang({ type: 'face', nick: nick || id, id, a: str(d.a), col: str(d.c) }, [nick || id, 'шарик за бали каналу', 'Вішаю твій шарик!']); },
    unface(d) { tree.unface(str(d.n)); },
    streak(d) { const nick = str(d.n) || 'Зграя', v = Math.round(num(d.v)); tree.hang({ type: 'cookie', n: v || 1, nick }, [nick, `стрік: ${v} ${plural(v, 'стрім', 'стріми', 'стрімів')}`, 'Вішаю пряник-лапку!']); },
    gift(d) {
      const nick = str(d.n) || 'Анонім', v = Math.max(1, Math.round(num(d.v)));
      tree.hang({ type: 'gift', n: v, nick }, [nick, v === 1 ? 'подарункова сабка' : `подарункові сабки ×${v}`, v >= 5 ? 'Ого, ще й під ялинку!' : 'Вішаю подаруночок!']);
    },
    bits(d) {
      const v = Math.round(num(d.v)), id = str(d.id).toLowerCase(), nick = str(d.n) || 'Анонім'; if (v < 1) return;
      if (id) { tree.light(id, nick, str(d.c)); tree.spark(id); }
      const key = id || '?', sum = (st.bits[key] || 0) + v; if (sum < BITS_MIN) { st.bits[key] = sum; return; }
      st.bits[key] = 0; const c = sum >= 1000 ? 2 : sum >= 500 ? 1 : 0, k = sum >= 5000 ? 1.6 : [.95, 1.18, 1.42][c];
      tree.hang({ type: 'crystal', c, k, nick }, [nick, `${sum.toLocaleString('uk-UA')} ${plural(sum, 'бітс', 'бітси', 'бітсів')}`, 'Вішаю кришталь!']);
    },
    donate(d) {
      const nick = str(d.n) || 'Анонім', v = num(d.v); if (v < DONATE_MIN) return;
      if (v >= DONATE_BIG) tree.hang({ type: 'glass', nick, k: v >= DONATE_HUGE ? 1.45 : 1.25 }, [nick, `донат ${money(v)}`, 'Вішаю келих шпріца!']);
      else tree.hang({ type: 'ball', c: st.ball++ % 5, nick, k: v >= 300 ? 1.12 : v >= 200 ? 1.05 : .96 }, [nick, `донат ${money(v)}`, 'Вішаю скляну кулю!']);
      if (v > st.best) { st.best = v; tree.hang({ type: 'star', nick }, [nick, 'найбільший донат стріму', 'Тобі зірка!']); }
    },
    party() { tree.party(['Засвітилась!', 'зграя розбудила ялинку', 'Гав! Яка краса!']); },
    newyear(d) { NY.trial(num(d.v) || 20); },
    clear() { wipe(); },
    // Новий ефір — чиста ялинка. Коротке перепідключення прикраси не стирає.
    start() {
      const live = st.started && (st.stopped > st.started ? now() - st.stopped < RECONNECT_MIN * MIN : now() - st.last < RECONNECT_MIN * MIN && now() - st.started < 14 * 60 * MIN);
      if (!live) wipe(); st.started = now(); st.stopped = 0; save();
    },
    stop() { st.stopped = now(); save(); }
  };
  function take(d) {
    if (!d || typeof d !== 'object' || !Object.prototype.hasOwnProperty.call(on, d.k)) return;
    on[d.k](d); st.last = now();
    save();
  }
  const read = e => { try { return typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail; } catch (x) { return null; } };
  addEventListener('alona-tree', e => tree.ready.then(() => take(read(e))));
  addEventListener('alona-goal', e => {
    const p = read(e); if (!p || !p.isDonation || !p.donate) return;
    const id = str(p.donate.id) || [p.donate.name, p.donate.amount, Math.floor(now() / 20000)].join('|');
    if (st.don.includes(id)) return; st.don.push(id); st.don = st.don.slice(-60);
    tree.ready.then(() => take({ k: 'donate', n: p.donate.name, v: p.donate.amount }));
  });
  try { const ch = new BroadcastChannel('alona'); ch.onmessage = e => { if (e.data && e.data.k === 'gale') tree.gale(e.data.v, e.data.drive); }; } catch (e) {}
  addEventListener('pagehide', write);

  // ---------- перевірка у звичайному браузері: index.html?demo=1 ----------
  if (q.get('demo')) {
    document.body.style.background = '#2a1040';
    const N = ['Мандаринка', 'Пан_Пряник', 'Кіт_у_шапці', 'Сніговик77', 'Варенич', 'Лапатий', 'Борщик', 'Пухнастик', 'Гілочка', 'Бублик', 'Снігур', 'Пампушка'];
    tree.ready.then(() => {
      N.forEach((n, i) => setTimeout(() => take({ k: 'chat', n }), 600 + i * 450));
      setTimeout(() => { take({ k: 'streak', n: N[1], v: 25 }); take({ k: 'gift', n: N[2], v: 5 }); take({ k: 'donate', n: N[3], v: 150 }); take({ k: 'donate', n: N[4], v: 700 }); }, 1500);
      setInterval(() => take({ k: 'chat', n: N[Math.floor(Math.random() * N.length)] }), 1800);
      setTimeout(() => N.slice(0, 10).forEach((n, i) => setTimeout(() => take({ k: 'chat', n, z: 1 }), i * 500)), 45000);
    });
  }
  window.yalynka = { tree, NY, take, state: () => st };
})();
