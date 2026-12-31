/* Спільне для оверлея (app.js) і пульта (dock.html). */
window.Music = {
  KEY: 'alona_music', CHANNEL: 'alona-music',
  clean: t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim(),
  // «Виконавець - Назва (Official Video) | щось» → ['Назва', 'Виконавець']. Так само ділить Streamer.bot (Music.cs).
  split(raw, channel) {
    const t = this.clean(raw).replace(/[([][^)\]]*(official|video|audio|lyric|visuali[sz]er|офіційн|кліп|прем.?єра|\bHD\b|\b4K\b|\bMV\b)[^)\]]*[)\]]/gi, '').replace(/\s*[|].*$/, '').trim() || this.clean(raw);
    const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/), ch = String(channel || '');
    return / - Topic$/.test(ch) || !m ? [t, this.clean(ch).replace(/ - Topic$|VEVO$/, '')] : [m[2], m[1]];
  },
  // Назви треків, які вже відомі: { id: [назва, виконавець] }
  names() { try { return JSON.parse(localStorage.getItem(this.KEY + '_names') || '{}'); } catch (e) { return {}; } },
  mmss(s) { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; }
};
