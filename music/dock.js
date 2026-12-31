/* Пульт музики для доку OBS. Говорить з оверлеєм (app.js) через BroadcastChannel, тому має бути в тому самому OBS. */
(function () {
  const $ = id => document.getElementById(id), { KEY } = Music;
  const ch = new BroadcastChannel(Music.CHANNEL), send = (k, o) => ch.postMessage({ to: 'player', k, ...o });
  const I = {
    play: '<path d="M7 4.5v15L19.5 12z"/>', pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>', add: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>',
    up: '<path d="m12 7 7 7-1.6 1.6L12 10.2l-5.4 5.4L5 14z"/>', down: '<path d="m12 17-7-7 1.6-1.6 5.4 5.4 5.4-5.4L19 10z"/>', del: '<path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4L12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z"/>',
    loud: '<path d="M4 9h4l5-4.5v15L8 15H4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M17.8 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    quiet: '<path d="M4 9h4l5-4.5v15L8 15H4z"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
  };
  const svg = n => '<svg viewBox="0 0 24 24">' + I[n] + '</svg>';
  let S = null, seen = 0, list = [], bad = false, tab = 'q', names = Music.names(), drag = '', link = null, drawn = '';

  /* ---------- назви треків: офіційний oEmbed YouTube, по 4 одночасно, далі з пам'яті ---------- */
  let queue = [], busy = 0, saveT = 0;
  async function ask(id) {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
    if (!r.ok) throw r.status; const j = await r.json(); return Music.split(j.title, j.author_name);
  }
  function pump() {
    while (busy < 4 && queue.length) {
      const id = queue.shift(); busy++;
      ask(id).then(n => { names[id] = n; clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY + '_names', JSON.stringify(names)); } catch (e) {} rows(true); }, 400); }, () => {}).finally(() => { busy--; pump(); });
    }
  }
  const need = ids => { ids.forEach(id => { if (id && !names[id] && !queue.includes(id)) queue.push(id); }); pump(); };
  const nameOf = id => names[id] || ['…', ''];

  /* ---------- список ---------- */
  const TIP = { play: 'Грати зараз', add: 'Поставити в чергу', up: 'Вище', down: 'Нижче', del: 'Прибрати' };
  function row(o) {
    const li = document.createElement('li'); if (o.cur) li.className = 'cur';
    const n = document.createElement('i'); n.textContent = o.n || ''; if (o.gold) { n.className = 'gold'; n.title = 'Замовлено редімкою'; }
    const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'); b.className = s.className = 'cut'; b.textContent = o.t; b.title = o.t; s.textContent = o.s || ''; d.append(b, s);
    const box = document.createElement('span');
    (o.do || []).forEach(([icon, fn, off]) => { const x = document.createElement('button'); x.innerHTML = svg(icon); x.title = TIP[icon]; x.setAttribute('aria-label', TIP[icon] + ': ' + o.t); x.disabled = !!off; x.onclick = fn; box.append(x); });
    li.append(n, d, box); return li;
  }
  const say = (...x) => { const p = document.createElement('p'); p.append(...x); return p; };
  const track = (id, t, a) => ({ id, t, a });
  function rows(force) {
    if (!S) return; const f = Music.clean($('fi').value).toLowerCase(), mine = [S.cur && S.cur.id, S.q.map(x => x.r + x.t), S.hist.length, S.next, list.length, tab, f, link && link.id + link.t, Object.keys(names).length].join('|');
    if (!force && mine === drawn) return; drawn = mine;
    const out = [], hit = (...x) => !f || link || x.join(' ').toLowerCase().includes(f), top = $('rows').scrollTop;
    if (link) out.push(link.t ? row({ n: '', t: link.t, s: link.a, do: [['play', () => { send('pick', link); clearFind(); }], ['add', () => { send('queue', link); clearFind(); go('q'); }]] }) : say(link.bad ? 'Відео за цим посиланням не знайшлося.' : 'Дивлюся, що це за відео…'));
    else if (tab === 'q') {
      S.q.forEach((x, i) => { if (hit(x.t, x.a, x.u)) out.push(row({ n: i + 1, gold: x.w, t: x.t, s: [x.a, x.u].filter(Boolean).join(' · '), do: [['play', () => send('now', { r: x.r })], ['up', () => send('move', { r: x.r, v: -1 }), !i], ['down', () => send('move', { r: x.r, v: 1 }), i === S.q.length - 1], ['del', () => send('del', { r: x.r })]] })); });
      if (!S.q.length) { const b = document.createElement('b'); b.textContent = S.next ? nameOf(S.next).filter(Boolean).reverse().join(' — ') : ''; out.push(S.next ? say('Замовлень немає. Далі з плейлиста: ', b) : say('Замовлень немає.')); }
    } else if (tab === 'p') {
      list.forEach((id, i) => { const [t, a] = nameOf(id); if (hit(t, a)) out.push(row({ n: i + 1, cur: S.cur && S.cur.id === id, t, s: a, do: [['play', () => send('pick', track(id, t === '…' ? '' : t, a))], ['add', () => send('queue', track(id, t === '…' ? '' : t, a)), S.q.some(x => x.id === id)]] })); });
      if (!list.length) out.push(say(bad ? 'Плейлист не відкрився. Перевір, чи доступ до нього «За посиланням» або «Відкритий».' : 'Плейлист ще завантажується.'));
    } else {
      S.hist.slice().reverse().forEach(x => { if (hit(x.t, x.a, x.u)) out.push(row({ t: x.t, s: [x.a, x.bg ? 'фон' : x.u].filter(Boolean).join(' · '), do: [['play', () => send('pick', track(x.id, x.t, x.a))], ['add', () => send('queue', track(x.id, x.t, x.a))]] })); });
      if (!S.hist.length) out.push(say('Тут з’являться треки, які вже грали.'));
    }
    if (!out.length) out.push(say('Нічого не знайшлося.'));
    $('rows').replaceChildren(...out); $('rows').scrollTop = top;
  }
  function go(t) { tab = t; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t)); $('rows').scrollTop = 0; rows(true); if (t === 'p') { const c = $('rows').querySelector('.cur'); if (c) c.scrollIntoView({ block: 'center' }); } }
  function clearFind() { $('fi').value = ''; link = null; rows(true); }

  /* ---------- стан від оверлея ---------- */
  const press = (id, on) => $(id).setAttribute('aria-pressed', !!on);
  const range = (el, v, max) => { el.value = v; el.style.setProperty('--p', (max ? Math.min(100, v / max * 100) : 0) + '%'); };
  function draw() {
    const c = S.cur;
    $('t').textContent = c ? c.t || nameOf(c.id)[0] : 'Нічого не грає'; $('t').title = $('t').textContent;
    $('a').textContent = c ? c.a || nameOf(c.id)[1] : '';
    $('w').className = 'cut' + (S.msg ? ' warn' : ''); $('w').textContent = S.msg || (!c ? 'Натисни ▶, щоб увімкнути плейлист' : c.bg ? 'Фонова музика' : c.u ? 'Трек від ' + c.u : 'Вибір стрімера');
    const src = c ? 'https://i.ytimg.com/vi/' + encodeURIComponent(c.id) + '/mqdefault.jpg' : ''; if ($('art').dataset.s !== src) { $('art').dataset.s = src; if (src) $('art').src = src; else $('art').removeAttribute('src'); }
    if (drag !== 'sk') { range($('sk'), S.dur ? S.pos / S.dur * 1000 : 0, 1000); $('pos').textContent = Music.mmss(S.pos); } $('dur').textContent = Music.mmss(S.dur); $('sk').disabled = !c || !S.dur;
    const icon = c && !S.paused ? 'pause' : 'play'; if ($('play').dataset.i !== icon) { $('play').dataset.i = icon; $('play').innerHTML = svg(icon); }
    $('skip').disabled = !c; $('prev').disabled = !c && !S.hist.length; $('stop').disabled = !c && !S.q.length;
    if (drag !== 'vl') { range($('vl'), S.vol, 100); $('vn').textContent = S.vol; } const m = S.vol ? 'loud' : 'quiet'; if ($('mute').dataset.i !== m) { $('mute').dataset.i = m; $('mute').innerHTML = svg(m); }
    press('duck', S.duck); press('shuffle', S.shuffle); press('hide', S.hidden); press('open', S.open);
    $('open').textContent = S.open ? 'Замовлення відкриті' : 'Замовлення закриті'; $('open').disabled = S.link !== 'ok' && S.open;
    $('open').title = S.link === 'ok' ? 'Закриті: бот відмовляє й повертає бали' : 'Працює, коли пульт з’єднано зі Streamer.bot (внизу)';
    document.querySelector('[data-tab=q]').textContent = 'Черга' + (S.q.length ? ' ' + S.q.length : ''); document.querySelector('[data-tab=p]').textContent = 'Плейлист' + (list.length ? ' ' + list.length : '');
    const L = { ok: 'Бот бачить точну чергу', wait: 'З’єднуюся з OBS…', no: 'OBS не відповідає на цьому порту', pw: 'Пароль не підійшов', off: 'Бот рахує чергу приблизно' }[S.link] || '';
    $('lk').textContent = L; $('dot').className = S.link === 'ok' ? 'ok' : S.link === 'no' || S.link === 'pw' ? 'no' : ''; $('cfg').textContent = S.link === 'ok' ? 'Змінити' : 'Підключити';
    rows();
  }
  $('art').onerror = () => $('art').removeAttribute('src');
  ch.onmessage = e => {
    const p = e.data; if (!p || p.from !== 'player') return;
    if (p.list) { list = p.list; bad = p.bad; need(list); rows(true); }
    if (p.s) { S = p.s; seen = Date.now(); $('lost').hidden = true; if (S.cur && S.cur.t) names[S.cur.id] = names[S.cur.id] || [S.cur.t, S.cur.a]; draw(); }
  };
  setInterval(() => { if (Date.now() - seen > 4000) { $('lost').hidden = false; send('hello'); } }, 1500);
  setTimeout(() => send('hello'), 50);

  /* ---------- кнопки ---------- */
  $('play').onclick = () => send(S && S.cur && !S.paused ? 'pause' : 'play');
  $('skip').onclick = () => send('skip'); $('prev').onclick = () => send('prev');
  let sureT = 0; const stopIcon = $('stop').innerHTML, calm = () => { $('stop').classList.remove('sure'); $('stop').innerHTML = stopIcon; };
  $('stop').onclick = () => {
    clearTimeout(sureT);
    if (S.q.length && !$('stop').classList.contains('sure')) { $('stop').classList.add('sure'); $('stop').textContent = 'Точно?'; sureT = setTimeout(calm, 3000); return; }   // у черзі є замовлення глядачів
    calm(); send('clear', { bg: 0 });
  };
  $('sk').oninput = () => { drag = 'sk'; range($('sk'), $('sk').value, 1000); $('pos').textContent = Music.mmss($('sk').value / 1000 * S.dur); };
  $('sk').onchange = () => { send('seek', { v: $('sk').value / 1000 * S.dur }); setTimeout(() => { drag = ''; }, 300); };
  let last = 50, volT = 0; const setVol = v => { range($('vl'), v, 100); $('vn').textContent = v; send('vol', { v }); };
  $('vl').oninput = () => { drag = 'vl'; const v = +$('vl').value; range($('vl'), v, 100); $('vn').textContent = v; clearTimeout(volT); volT = setTimeout(() => send('vol', { v }), 60); };
  $('vl').onchange = () => { send('vol', { v: +$('vl').value }); setTimeout(() => { drag = ''; }, 300); };
  $('mute').onclick = () => { if (S.vol) { last = S.vol; setVol(0); } else setVol(last || 50); };
  [['duck', 'duck'], ['shuffle', 'shuffle'], ['hide', 'hidden'], ['open', 'open']].forEach(([id, key]) => { $(id).onclick = () => send(id, { v: !S[key] }); });
  document.querySelectorAll('#tabs button').forEach(b => { b.onclick = () => go(b.dataset.tab); });

  $('fi').oninput = () => {
    const m = $('fi').value.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/);
    if (!m) { link = null; if ($('fi').value.trim() && tab === 'q' && !S.q.length) go('p'); else rows(true); return; }
    const L = link = { id: m[1], t: '', a: '' }; rows(true);
    ask(L.id).then(n => { [L.t, L.a] = names[L.id] = n; }, () => { L.bad = true; }).then(() => { if (link === L) rows(true); });
  };

  $('cfg').onclick = () => {
    const f = $('form'); f.hidden = !f.hidden; if (f.hidden) return;
    let c = {}; try { c = JSON.parse(localStorage.getItem(KEY + '_obs') || '{}'); } catch (e) {} $('port').value = c.port || 4455; $('pw').value = ''; $('pw').focus();
  };
  $('form').onsubmit = e => { e.preventDefault(); try { localStorage.setItem(KEY + '_obs', JSON.stringify({ port: +$('port').value || 4455, pw: $('pw').value })); } catch (x) {} $('pw').value = ''; $('form').hidden = true; send('link'); };
  go('q');
})();
