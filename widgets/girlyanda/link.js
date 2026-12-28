/* Спільне для сторінок гірлянди (index.html) і завірюхи (zaviryuha.html).
   Пороги завірюхи та пам'ять про вже показані: одна подія показується один раз, у тій сцені, яка була на екрані першою. */
window.STORM = { donate: 500, raid: 1 };   // донат від цієї суми, ₴; рейд від стількох глядачів
window.StormLink = (function () {
  const KEY = 'alona_storm_shown', same = (a, b) => a.n === b.n && a.s === b.s && Math.abs(a.e - b.e) < 4000; let mine = [], live = true, ch = null;
  try { ch = new BroadcastChannel('alona'); } catch (e) {}
  // OBS каже, чи джерело справді в ефірі. Показ лише в попередньому перегляді студії за показ не рахується.
  addEventListener('obsSourceActiveChanged', e => { if (e.detail && typeof e.detail.active === 'boolean') live = e.detail.active; });
  const stored = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  return {
    seen(h) { const k = { n: h.nick, s: h.sub, e: h.e }; return mine.concat(stored()).some(o => same(o, k)); },
    mark(list) { if (!live) return; const add = list.map(h => ({ n: h.nick, s: h.sub, e: h.e })); mine = mine.concat(add).slice(-20); try { localStorage.setItem(KEY, JSON.stringify(stored().concat(add).slice(-20))); } catch (e) {} },
    send(d) { try { if (ch) ch.postMessage(d); } catch (e) {} }
  };
})();
