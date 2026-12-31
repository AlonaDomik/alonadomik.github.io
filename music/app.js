/* Музика зграї: грає замовлені треки з YouTube й показує назву, виконавця, прогрес і чергу.

   Події від Streamer.bot (streamerbot/Music.cs) приходять через OBS як 'alona-music', e.detail:
     {k:'add', r,id,t,a,d,u,w,alt}  новий трек: r — номер замовлення, id — відео, t — назва, a — виконавець, d — секунди,
                                    u — хто замовив, m — найбільша довжина черги, w:1 — за редімку (стає попереду звичайних), alt — запасні відео
     {k:'skip'} {k:'del',r} {k:'pause'} {k:'play'} {k:'vol',v} {k:'clear'}
   Пульт у доку OBS (dock.html) шле ті самі події й кілька своїх через BroadcastChannel 'alona-music'.
   Чергу веде ця сторінка й пам'ятає її після оновлення джерела. */
(function () {
  // Фонова музика між замовленнями: посилання на плейлист YouTube (відкритий або за посиланням). Порожньо — без фону.
  const PLAYLIST = 'https://music.youtube.com/playlist?list=PLYpRWq7o2uSk';   // «Новорічні»

  const q = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1));
  let MAX = 10; const CMD = q.get('cmd') || '!sr', ROWS = 5, KEY = Music.KEY, DEMO = q.has('demo');
  const STUCK = 45000;          // стільки трек може не рухатись (завантаження, реклама), перш ніж вважати його несправним
  const KEEP = 3 * 3600000;     // черга, старша за 3 години, після перезапуску OBS не повертається
  const $ = id => document.getElementById(id), root = $('root'), now = () => Date.now();
  const clean = Music.clean, mmss = Music.mmss;

  let S = { cur: null, pos: 0, q: [], paused: false, vol: Math.min(100, +(q.get('vol') || 50)), duck: false, hidden: false, shuffle: q.get('shuffle') !== '0', open: true, hist: [] };
  let yt = null, ready = false, started = false, moved = now(), lastT = -1, retried = false, strikes = 0, dur = 0, ad = false, fails = [], failN = now(), noticeT = 0;

  /* ---------- пам'ять ---------- */
  function save() { if (DEMO) return; try { localStorage.setItem(KEY, JSON.stringify({ ...S, cur: S.cur && S.cur.bg ? null : S.cur, duck: false, ts: now() })); } catch (e) {} }
  if (!DEMO) try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o && now() - o.ts < KEEP) S = { ...S, cur: o.cur, pos: o.pos || 0, q: o.q || [], paused: !!o.paused, hist: o.hist || [] };
    if (o) S = { ...S, vol: o.vol, shuffle: o.shuffle !== false, hidden: !!o.hidden, open: o.open !== false };
  } catch (e) {}

  /* ---------- фонова музика, коли замовлень немає ---------- */
  const listOf = u => (String(u || '').match(/[?&]list=([\w-]+)/) || [])[1] || String(u || '').trim();
  const LIST = listOf(q.has('list') ? q.get('list') : PLAYLIST); let cuing = false, listBad = false, bgList = [], bg = [], bgAt = 0, bgPos = 0;
  function cueList() { if (LIST && !listBad && !bg.length && ready) { cuing = true; yt.cuePlaylist({ listType: 'playlist', list: LIST }); return true; } return false; }
  // Назви треків плейлиста збирає пульт (dock.html); тут беремо їх зі спільної пам'яті, щоб показати одразу.
  function bgTrack(id) { const n = Music.names()[id] || []; return { bg: 1, id, t: n[0] || '', a: n[1] || '', d: 0 }; }
  function bgNext() { return bg.length ? bgTrack(bg[bgAt % bg.length]) : null; }
  function mix() {                                       // порядок фону: вперемішку або як у плейлисті; поточний трек лишається на місці
    const at = bg[bgAt % bg.length]; bg = bgList.slice();
    if (S.shuffle) for (let i = bg.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bg[i], bg[j]] = [bg[j], bg[i]]; }
    if (at && S.cur) { const i = bg.indexOf(at); if (S.shuffle) { bg.splice(i, 1); bg.unshift(at); bgAt = 0; } else bgAt = Math.max(0, i); } else bgAt = 0;
  }

  /* ---------- відтворення ---------- */
  const loud = () => S.duck ? Math.round(S.vol * .3) : S.vol, setVol = () => { if (ready) yt.setVolume(loud()); };
  function load(from) {
    started = false; lastT = -1; moved = now(); dur = S.cur ? S.cur.d || 0 : 0;
    if (!ready || !S.cur) return;
    cuing = false;
    setVol();
    const o = { videoId: S.cur.id, startSeconds: Math.floor(from || 0) };
    if (S.paused) yt.cueVideoById(o); else yt.loadVideoById(o);
  }
  function next() {
    retried = false; S.pos = 0;
    S.cur = S.q.shift() || bgNext(); if (S.cur && S.cur.bg) { S.pos = bgPos; bgPos = 0; } else if (S.cur) { S.pos = S.cur.pos || 0; delete S.cur.pos; }
    if (S.cur) load(S.pos); else if (!cueList() && ready) yt.stopVideo();
    changed();
  }
  function remember() { const c = S.cur; if (c && c.t) { S.hist.push({ id: c.id, t: c.t, a: c.a, u: c.u || '', d: c.d || Math.round(dur), bg: c.bg ? 1 : 0 }); S.hist = S.hist.slice(-30); } }
  function finished(bad) { if (!bad) remember(); if (S.cur && S.cur.bg) bgAt++; next(); }
  // Поточний трек поступається місцем: замовлення повертається на початок черги й потім дограє, фон запам'ятовує, де зупинився.
  function setAside() { const c = S.cur; if (!c) return; if (c.bg) bgPos = S.pos; else S.q.unshift({ ...c, pos: S.pos }); }
  function playNow(t, pos) { retried = false; S.paused = false; S.cur = t; S.pos = pos || 0; load(S.pos); changed(); }
  function pickBg(id) { const i = bg.indexOf(id); setAside(); if (i >= 0) bgAt = i; bgPos = 0; playNow(bgTrack(id)); }
  function previous() {
    if (S.pos > 5 || !S.hist.length) { S.pos = 0; if (ready && S.cur) { if (started) yt.seekTo(0, true); else load(0); } return; }
    const h = S.hist.pop(), c = S.cur; if (c && !c.bg) S.q.unshift({ ...c, pos: 0 }); bgPos = 0;
    if (h.bg && bg.includes(h.id)) { bgAt = bg.indexOf(h.id); playNow(bgTrack(h.id)); } else playNow({ r: 'h' + now(), id: h.id, t: h.t, a: h.a, u: h.u, d: h.d, w: 0, alt: [] });
  }
  function fail(why) {
    if (!S.cur) return;
    if (S.cur.alt && S.cur.alt.length) {               // є запасне відео з тією ж піснею
      const a = S.cur.alt.shift(); S.cur = { ...S.cur, ...a }; retried = false; load(0); changed(); return;
    }
    if (!S.cur.bg) {
      fails.push({ n: ++failN, u: S.cur.u, t: S.cur.t, why }); fails = fails.slice(-5);
      notice(why === 'embed' ? 'Це відео не грає поза YouTube, беремо наступне' : 'Відео не завантажилось, беремо наступне');
    }
    finished(true);
  }
  let fadeT = 0;
  function fadeThen(fn) {
    clearInterval(fadeT); if (!ready || !started || S.paused) return fn();
    let v = loud(); const step = Math.max(1, v / 10); fadeT = setInterval(() => { v -= step; if (v > 0) yt.setVolume(v); else { clearInterval(fadeT); fn(); } }, 60);
  }
  function onState(e) {
    if (e.data === 1) {
      if (!started) {
        started = true; strikes = 0; if (ad) { ad = false; notice(''); } dur = yt.getDuration() || dur;
        if (S.cur && S.cur.bg) { const d = yt.getVideoData && yt.getVideoData() || {}; if (!S.cur.t || d.title) [S.cur.t, S.cur.a] = Music.split(d.title || 'Музика зграї', d.author || S.cur.a || ''); changed(); }
      }
      if (S.paused) yt.pauseVideo();
      moved = now(); paint();
    }
    if (e.data === 0 && started) { started = false; finished(); }
    if (e.data === 5 && cuing) grabList();
  }
  function onError(e) {
    // 153 — YouTube не прийняв сам плеєр, трек не винен: чергу не чіпаємо
    if (e.data === 153) { notice('YouTube не приймає плеєр (помилка 153)', 60000); return; }
    if (cuing) { cuing = false; listBad = true; notice('Плейлист із фоном не відкрився', 15000); if (S.cur) load(S.pos); else if (S.q.length) next(); return; }
    fail(e.data === 101 || e.data === 150 ? 'embed' : 'gone');
  }
  function grabList() {
    cuing = false;
    bgList = (yt.getPlaylist && yt.getPlaylist() || []).slice(); mix(); dock.list();
    if (S.cur) load(S.pos); else if (S.q.length) next(); else if (bg.length) onAir(live => { if (live && !S.cur) next(); });
  }
  // Поки OBS відкритий без ефіру, фон сам не починається: його вмикає старт ефіру або !грай.
  function onAir(cb) {
    let done = 0; const end = v => { if (!done) { done = 1; cb(v); } };
    try { if (window.obsstudio && obsstudio.getStatus) { obsstudio.getStatus(s => end(!!s.streaming)); setTimeout(() => end(true), 1500); return; } } catch (e) {}
    end(true);
  }
  setInterval(() => {
    if (!ready || !S.cur || S.paused) { moved = now(); return; }
    const t = yt.getCurrentTime ? yt.getCurrentTime() || 0 : 0;
    if (t !== lastT) {
      moved = now(); lastT = t; if (started) S.pos = t;
      else if (t > 0 && yt.getPlayerState() === -1) { ad = true; notice('Реклама YouTube, трек одразу після неї', 3000); }
    }
    else if (now() - moved > STUCK) {
      moved = now();
      if (!retried || strikes >= 2) { retried = true; load(S.pos); if (strikes >= 2) notice('YouTube не відповідає, пробую ще раз', STUCK); }
      else { strikes++; fail('gone'); }
    }
    paint();
  }, 500);

  setInterval(() => { if (S.cur && !S.paused) save(); }, 5000);   // щоб після оновлення джерела грати з того ж місця

  window.onYouTubeIframeAPIReady = () => {
    yt = new YT.Player('yt', {
      width: 480, height: 270, host: 'https://www.youtube.com',
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, playsinline: 1, origin: location.origin },
      events: {
        onReady() {
          ready = true; setVol();
          if (cueList()) return;
          if (S.cur) load(S.pos); else if (S.q.length) next();
        },
        onStateChange: onState, onError,
        onAutoplayBlocked() { notice('Клацни мишкою, щоб увімкнути звук', 60000); addEventListener('click', () => { yt.playVideo(); notice(''); }, { once: true }); }
      }
    });
  };
  if (!DEMO) { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s); }

  addEventListener('click', () => { if (ready && S.cur && !started && !S.paused) yt.playVideo(); });   // звичайний браузер без кліку звук не вмикає

  /* ---------- події ---------- */
  function take(p) {
    if (!p || !p.k) return;
    if (+p.m) MAX = +p.m;
    switch (p.k) {
      case 'add': {
        if (!p.id || (S.cur && S.cur.r === p.r) || S.q.some(x => x.r === p.r)) return;
        const t = { r: p.r, id: p.id, t: clean(p.t), a: clean(p.a), d: +p.d || 0, u: clean(p.u), w: p.w ? 1 : 0, alt: p.alt || [] }; if (p.img) t.img = p.img;
        const at = t.w ? S.q.findIndex(x => !x.w) : -1;
        if (at < 0) S.q.push(t); else S.q.splice(at, 0, t);
        if (!S.cur) next();
        else if (S.cur.bg) { bgPos = S.pos; fadeThen(next); }
        break;
      }
      case 'skip': if (S.cur) { S.paused = false; fadeThen(() => finished()); } break;
      case 'del': S.q = S.q.filter(x => x.r !== p.r); break;
      case 'pause': S.paused = true; if (ready && S.cur) yt.pauseVideo(); break;
      case 'play': S.paused = false; if (!S.cur) { if (bg.length) next(); } else if (ready) { if (started) yt.playVideo(); else load(S.pos); } break;
      case 'vol': S.vol = Math.max(0, Math.min(100, +p.v || 0)); setVol(); break;
      case 'clear': S.q = []; S.cur = null; S.pos = 0; S.paused = false; if (ready) yt.stopVideo(); if (p.bg !== 0 && bg.length) next(); break;
      // далі — лише від пульта (dock.html)
      case 'prev': previous(); break;
      case 'seek': if (ready && S.cur && started) { S.pos = Math.max(0, +p.v || 0); yt.seekTo(S.pos, true); } break;
      case 'now': { const i = S.q.findIndex(x => x.r === p.r); if (i < 0) return; const t = S.q.splice(i, 1)[0]; fadeThen(() => { setAside(); const pos = t.pos; delete t.pos; playNow(t, pos); }); break; }
      case 'move': { const i = S.q.findIndex(x => x.r === p.r), j = i + (p.v < 0 ? -1 : 1); if (i < 0 || j < 0 || j >= S.q.length) return; [S.q[i], S.q[j]] = [S.q[j], S.q[i]]; break; }
      case 'pick': if (!p.id) return; if (bg.includes(p.id)) fadeThen(() => pickBg(p.id)); else fadeThen(() => { setAside(); playNow(own(p)); }); break;
      case 'queue': if (!p.id || S.q.some(x => x.id === p.id)) return; S.q.push(own(p)); if (!S.cur) next(); else if (S.cur.bg) { bgPos = S.pos; fadeThen(next); } break;
      case 'shuffle': S.shuffle = !!p.v; if (bgList.length) { mix(); dock.list(); } break;
      case 'duck': S.duck = !!p.v; setVol(); break;
      case 'hide': S.hidden = !!p.v; break;
      case 'open': S.open = !!p.v; break;
      default: return;
    }
    changed();
  }
  const own = p => ({ r: 's' + now() + Math.floor(Math.random() * 99), id: p.id, t: clean(p.t), a: clean(p.a), d: 0, u: '', w: 0, alt: [] });
  const read = e => { try { return typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail; } catch (x) { return null; } };
  addEventListener('alona-music', e => take(read(e)));

  /* ---------- малювання ---------- */
  function paint() {
    const c = S.cur, d = dur || (c && c.d) || 0;
    $('track').style.setProperty('--p', (c && d ? Math.min(100, S.pos / d * 100) : 0).toFixed(2) + '%');
    $('time').textContent = mmss(c ? S.pos : 0) + ' / ' + mmss(c ? d : 0);
    root.classList.toggle('on', !!c && !S.paused && (started || DEMO));
    root.classList.toggle('paused', !!c && S.paused);
  }
  function fit() { const t = $('title'); for (let s = 4.2; s >= 3; s -= .2) { t.style.fontSize = s + 'rem'; if (t.scrollHeight <= t.clientHeight + 2 && (s <= 3.4 || t.clientHeight < s * 1.14 * 2.5 * parseFloat(getComputedStyle(document.documentElement).fontSize))) break; } }
  let shown = '', rows = new Map(), first = true;
  function drawTrack() {
    const c = S.cur, key = c ? c.id + c.t : S.open ? '-' : '--';
    if (key === shown) return; shown = key;
    $('title').textContent = c ? c.t || 'Музика зграї' : S.open ? 'Яку пісню вмикаємо?' : 'Музика зграї';
    $('artist').textContent = c ? c.a : S.open ? 'Напиши назву в чат' : 'Скоро заграє';
    fit();
    [$('title'), $('artist')].forEach(el => { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); });
    const pic = $('pic'); pic.classList.remove('ok'); pic.onload = () => { if (pic.naturalWidth > 120) pic.classList.add('ok'); };   // 120 px — сіра заглушка YouTube
     pic.onerror = () => pic.classList.remove('ok');
    if (c) pic.src = c.img || 'https://i.ytimg.com/vi/' + encodeURIComponent(c.id) + '/hqdefault.jpg'; else pic.removeAttribute('src');
  }
  function drawWho() {
    const w = $('who'), c = S.cur; root.classList.toggle('warn', !!drawWho.msg);
    if (drawWho.msg) { w.textContent = drawWho.msg; return; }
    if (c && c.u) { const b = document.createElement('b'); b.textContent = c.u; w.replaceChildren('Трек від ', b); }
    else w.textContent = c ? c.bg ? 'Фонова музика' : 'Вибір стрімера' : '';
  }
  function notice(m, ms) { clearTimeout(noticeT); drawWho.msg = m; drawWho(); if (m) noticeT = setTimeout(() => notice(''), ms || 7000); }
  function how(open) { const b = document.createElement('b'); b.textContent = CMD; $('how').replaceChildren(...(open ? [b, ' назва або посилання YouTube'] : ['Нові замовлення зараз не приймаємо'])); }
  function drawQueue() {
    const list = S.q.slice(0, S.q.length > ROWS ? ROWS - 1 : ROWS), seen = new Set();
    list.forEach((t, i) => {
      const id = String(t.r); seen.add(id); let el = rows.get(id);
      if (!el) {
        el = document.createElement('div'); el.className = 'row in' + (t.w ? ' gold' : '') + (first ? '' : ' new');
        const n = document.createElement('u'), p = document.createElement('p'), b = document.createElement('b');
        b.textContent = t.t; p.append(b, t.a ? '  ' + t.a : ''); el.append(n, p); el.style.setProperty('--i', i);
        $('list').append(el); rows.set(id, el); void el.offsetWidth; el.classList.remove('in');
      }
      el.style.setProperty('--i', i); el.firstChild.textContent = i + 1;
    });
    rows.forEach((el, id) => { if (!seen.has(id)) { rows.delete(id); el.classList.add('out'); setTimeout(() => el.remove(), 500); } });
    first = false;
    const rest = S.q.length - list.length, words = ['трек', 'треки', 'треків'], w = rest % 100 > 10 && rest % 100 < 20 ? 2 : rest % 10 === 1 ? 0 : rest % 10 > 1 && rest % 10 < 5 ? 1 : 2;
    $('more').hidden = !rest; $('more').textContent = 'і ще ' + rest + ' ' + words[w];
    $('empty').style.opacity = S.q.length ? 0 : 1;
    $('empty').firstChild.textContent = S.open ? 'Черга вільна' : 'Замовлення закриті';
    how(S.open);
    $('empty').lastChild.textContent = !S.open ? 'Відкриємо трохи згодом' : S.cur && !S.cur.bg ? 'Твій трек буде наступним' : 'Твій трек заграє одразу';
    $('count').textContent = S.q.length + ' / ' + MAX;
  }
  let awayT = 0;
  function changed() {
    root.classList.toggle('idle', !S.cur); drawTrack(); drawWho(); drawQueue(); paint(); save(); link.push(); dock.push();
    clearTimeout(awayT);
    if (S.hidden) root.classList.add('away');
    else if (q.get('hide') !== '1' || S.cur || S.q.length) root.classList.remove('away');
    else awayT = setTimeout(() => root.classList.add('away'), 8000);
  }

  /* ---------- пульт у доку OBS (dock.html): та сама адреса сайту, той самий OBS, тому говорять напряму ---------- */
  const dock = (function () {
    let ch = null; try { ch = new BroadcastChannel(Music.CHANNEL); } catch (e) {}
    const say = o => { try { if (ch) ch.postMessage({ from: 'player', ...o }); } catch (e) {} };
    const slim = x => x && { r: x.r, id: x.id, t: x.t, a: x.a, u: x.u, w: x.w, d: x.d, bg: x.bg };
    function push() {
      say({ s: { cur: slim(S.cur), pos: S.pos, dur: dur || S.cur && S.cur.d || 0, on: started && !S.paused, paused: S.paused, ad, vol: S.vol, duck: S.duck, hidden: S.hidden, shuffle: S.shuffle, open: S.open,
        q: S.q.map(slim), hist: S.hist, max: MAX, next: bg.length ? bg[(bgAt + (S.cur && S.cur.bg ? 1 : 0)) % bg.length] : '', link: link.state(), msg: drawWho.msg || '' } });
    }
    const list = () => say({ list: bgList, bad: listBad });
    if (ch) ch.onmessage = e => { const p = e.data; if (!p || p.to !== 'player') return; if (p.k === 'hello') { list(); push(); } else if (p.k === 'link') link.redo(); else take(p); };
    if (!DEMO || q.has('dock')) setInterval(push, 1000);
    return { push, list };
  })();

  /* ---------- зворотний зв'язок зі Streamer.bot (необов'язковий) ----------
     Сторінка кладе точний стан у пам'ять самого OBS (через його WebSocket), а Streamer.bot його звідти читає.
     Порт і пароль вписують у пульті, вони лишаються в пам'яті цього OBS. Можна й в адресі джерела: #obs=ПАРОЛЬ&port=4455.
     Без зв'язку Streamer.bot рахує чергу за тривалістю треків. */
  const link = (function () {
    let ws = null, st = 'off', t = 0, again = 0;
    const sha = async x => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))));
    function creds() { if (hash.has('obs')) return { pw: hash.get('obs'), port: hash.get('port') || 4455 }; try { return JSON.parse(localStorage.getItem(KEY + '_obs') || 'null'); } catch (e) { return null; } }
    function push() {
      if (st !== 'ok') return; clearTimeout(t);
      t = setTimeout(() => {
        if (st !== 'ok') return; const c = S.cur, item = x => ({ r: x.r, id: x.id, t: x.t, a: x.a, d: x.d || 0, u: x.u || '', w: x.w || 0 });
        ws.send(JSON.stringify({ op: 6, d: { requestType: 'SetPersistentData', requestId: 'm', requestData: { realm: 'OBS_WEBSOCKET_DATA_REALM_PROFILE', slotName: KEY,
          slotValue: { ts: now(), cur: c && !c.bg ? { ...item(c), pos: Math.round(S.pos), d: Math.round(dur) } : null, items: S.q.map(item), paused: S.paused, open: S.open, bg: c && c.bg ? c.t + (c.a ? ' — ' + c.a : '') : '', fails } } } }));
      }, 150);
    }
    function set(v) { if (st !== v) { st = v; dock.push(); } }
    function open() {
      clearTimeout(again); const c = creds(); if (!c || DEMO) return set('off');
      set('wait'); const w = ws = new WebSocket('ws://127.0.0.1:' + (c.port || 4455));
      w.onmessage = async ev => {
        const m = JSON.parse(ev.data);
        if (m.op === 0) {
          const d = { rpcVersion: 1, eventSubscriptions: 0 }, a = m.d.authentication;
          if (a) d.authentication = await sha(await sha((c.pw || '') + a.salt) + a.challenge);
          w.send(JSON.stringify({ op: 1, d }));
        }
        if (m.op === 2 && w === ws) { set('ok'); push(); }
      };
      w.onclose = e => { if (w !== ws) return; set(e.code === 4009 ? 'pw' : 'no'); again = setTimeout(open, e.code === 4009 ? 60000 : 5000); };
    }
    setTimeout(open, 0); setInterval(push, 10000);
    return { push, state: () => st, redo() { if (ws) { const w = ws; ws = null; w.onclose = null; try { w.close(); } catch (e) {} } st = 'off'; open(); } };
  })();

  /* ---------- старт ---------- */
  for (let i = 0; i < 8; i++) { const b = document.createElement('i'), h = [.55, .85, 1, .6, .95, .7, 1, .5][i]; b.style.cssText = `--h:${h};--t:${(.42 + i * 7 % 5 * .11).toFixed(2)}s;--w:-${(i * .37 % 1).toFixed(2)}s`; $('eq').append(b); }
  [[29.7, 18.9], [84.8, 20.4], [77.9, 20.4], [34.3, 21], [89.2, 21.2], [58.3, 23.2], [24.95, 24.4], [62.15, 30], [4.35, 68.6], [16.95, 74.5], [67.85, 74.1], [20.3, 82]].forEach(([x, y], i) => {
    const b = document.createElement('div'); b.className = 'bulb'; b.style.cssText = `left:${x * 1.92}rem;top:${y * .615}rem;animation-delay:-${(i * .83 % 2.4).toFixed(2)}s`; root.append(b);
  });
  ['#63e6ff', '#ff9be0', '#ffd27a'].forEach((c, i) => { root.insertAdjacentHTML('beforeend', `<svg class="note" viewBox="0 0 24 24" style="color:${c};animation-delay:${i * 1.8}s;margin-left:${i * 2.2}rem"><path d="M9 4.5 20 2v3.6L11 7.7V17H9z"/><path d="M18 5h2v9.6h-2z"/><ellipse cx="7.6" cy="17.4" rx="3.4" ry="2.7"/><ellipse cx="16.7" cy="15" rx="3.4" ry="2.7"/></svg>`); });
  window.MusicOverlay = { take, state: () => S };
  changed();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (S.cur || shown) fit(); });

  /* ---------- показ без музики: ?demo=1 ---------- */
  if (DEMO) {
    const D = [['Зимовий вечір удвох', 'Гурт «Сніговій»', 'Zgraya_Fan', 214], ['Снігопад', 'Тепла Кава', 'NightViewer', 183], ['Різдвяний дощ (акустична версія)', 'Три Лапи', 'CozyDog', 201, 1],
      ['Midnight Train to Somewhere Really Far Away', 'The Long Name Orchestra', 'AperolLover', 245], ['Пес і місяць', 'Апероль Бенд', 'StreamGuest', 176], ['Ліхтарі', 'Мій Двір', 'Laky', 222], ['Кава о п’ятій', 'Ранок', 'Panda', 190]];
    const art = i => { const h = i * 67 % 360; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="hsl(${h} 45% 24%)"/><circle cx="300" cy="130" r="46" fill="hsl(${h + 40} 80% 82%)"/><path d="M0 300 130 170 215 255 300 190 480 330V360H0z" fill="hsl(${h + 20} 40% 44%)"/><path d="M0 340 180 250 330 320 480 260V360H0z" fill="hsl(${h + 200} 40% 80%)"/></svg>`); };
    let n = 0; const add = () => { const x = D[n % D.length]; take({ k: 'add', r: 'd' + n, id: 'demo', img: art(n++), t: x[0], a: x[1], u: x[2], d: x[3], w: x[4] }); };
    const many = +(q.get('demo') || 1); for (let i = 0; i < (many > 1 ? many : 4); i++) add(); if (S.cur) S.pos = 74;
    setInterval(() => { if (S.cur && !S.paused) { S.pos += .5; if (S.pos > S.cur.d) finished(); paint(); } }, 500);
    if (many === 1) setInterval(() => { if (S.q.length < 7) add(); }, 9000);
  }
})();
