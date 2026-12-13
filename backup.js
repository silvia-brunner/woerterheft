/* Sicherung als Datei für «Mein Wörterheft» (Issue #38)

   - Automatisch: Die Eltern wählen einmal einen Ordner. Danach schreibt die App nach jeder Runde eine Sicherung,
     eine Datei pro Tag, und behält die letzten KEEP Dateien. Das geht nur, wo der Browser Ordner freigeben kann
     (Chrome auf Android und am Computer). Den Zugriff bestätigt man nach dem Start der App unter Umständen neu.
   - Von Hand: teilen oder herunterladen, und eine Datei wieder laden (index.html).
   Die Datei entsteht nur auf dem Gerät, die App schickt nichts an einen Server.
   Läuft im Browser (window.Backup) und in Node (Tests: node tests/backup.test.js). */
(function (root) {
  'use strict';
  const KEEP = 14;
  const HINT_DAYS = 3;       // so viele Übungstage ohne Sicherung, dann kommt ein Hinweis für die Eltern
  const two = n => String(n).padStart(2, '0');
  const dayOf = ts => { const d = new Date(ts); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const fileName = (ts, ext = 'json') => `woerterheft-${dayOf(ts)}.${ext}`;

  /* Nur Dateien, die die App selbst so benennt. Alles andere im Ordner bleibt unberührt. */
  const isOurs = name => /^woerterheft-\d{4}-\d{2}-\d{2}\.json$/.test(name);
  const toDelete = (names, keep = KEEP) => names.filter(isOurs).sort().reverse().slice(keep);

  /* Text einer Sicherung prüfen. Ergebnis: null oder { data, info } mit dem, was drin ist. */
  function read(text) {
    let d;
    try { d = JSON.parse(String(text).replace(/^﻿/, '').trim()); } catch (e) { return null; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (d.v === 2) {
      if (!isObj(d.prog)) return null;
      const words = new Set([...(Array.isArray(d.prio) ? d.prio : []), ...(Array.isArray(d.own) ? d.own : [])].map(x => x && x.w).filter(Boolean));
      return { data: d, info: {
        at: +d.at || 0, words: words.size, stamps: Array.isArray(d.rw?.stamps) ? d.rw.stamps.length : 0,
        practised: Object.values(d.prog).filter(p => p && (+p.ok || 0) + (+p.bad || 0) > 0).length } };
    }
    if (Array.isArray(d.words)) return { data: d, info: {
      at: 0, words: d.sample ? 0 : d.words.length, stamps: 0, practised: d.words.filter(w => w && (+w.ok || 0) + (+w.bad || 0) > 0).length } };
    return null;
  }

  /* An wie vielen Tagen wurde seit der letzten Sicherung geübt? Der Tag der Sicherung zählt nicht. */
  const daysSince = (days, last) => days.filter(d => !last || d > dayOf(last)).length;

  /* Sicherung in den Ordner schreiben, danach alte löschen. Eine halb geschriebene Datei ersetzt die alte nie:
     Der Browser übernimmt den Inhalt erst mit close(). */
  async function write(dir, text, now) {
    const file = await dir.getFileHandle(fileName(now), { create: true });
    const out = await file.createWritable();
    try { await out.write(text); await out.close(); }
    catch (e) { try { await out.abort(); } catch (x) { /* schon zu */ } throw e; }
    try {
      const names = [];
      for await (const n of dir.keys()) names.push(n);
      for (const n of toDelete(names)) await dir.removeEntry(n);
    } catch (e) { /* Aufräumen ist nicht wichtig, die Sicherung steht */ }
  }

  /* Der gewählte Ordner liegt in IndexedDB, in localStorage lässt er sich nicht speichern */
  function db(mode, f) {
    return new Promise((ok, no) => {
      const q = root.indexedDB.open('woerterheft', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onerror = () => no(q.error);
      q.onsuccess = () => {
        const t = q.result.transaction('kv', mode), r = f(t.objectStore('kv'));
        t.oncomplete = () => { q.result.close(); ok(r.result); };
        t.onerror = t.onabort = () => { q.result.close(); no(t.error); };
      };
    });
  }
  const store = {
    get: () => db('readonly', s => s.get('ordner')),
    set: h => db('readwrite', s => s.put(h, 'ordner')),
    clear: () => db('readwrite', s => s.delete('ordner')),
  };

  /* Automatische Sicherung. state: 'none' kein Ordner · 'ask' Zugriff muss bestätigt werden · 'ok' · 'error'
     getText(): Inhalt · onChange(): Anzeige auffrischen · onSaved(ts) */
  function createAuto({ getText, onChange = () => {}, onSaved = () => {}, folder = store, now = () => Date.now() }) {
    const PERM = { mode: 'readwrite' };
    let dir = null, state = 'none', asked = false, busy = null, again = false;
    const set = s => { state = s; onChange(); };

    async function init() {
      try { dir = (await folder.get()) || null; } catch (e) { dir = null; }
      if (!dir) return set('none');
      try { set((await dir.queryPermission(PERM)) === 'granted' ? 'ok' : 'ask'); } catch (e) { set('ask'); }
    }
    async function choose(d) {
      await folder.set(d); dir = d; asked = false;
      set((await d.queryPermission(PERM)) === 'granted' || (await d.requestPermission(PERM)) === 'granted' ? 'ok' : 'ask');
      return state === 'ok' && run();
    }
    async function forget() { dir = null; await folder.clear(); set('none'); }
    /* Muss direkt auf ein Antippen folgen. Wer ablehnt, wird bis zum nächsten Start nicht mehr gefragt, ausser mit force. */
    async function ask(force) {
      if (!dir || (state === 'ok') || (asked && !force)) return state === 'ok';
      asked = true;
      try { set((await dir.requestPermission(PERM)) === 'granted' ? 'ok' : 'ask'); } catch (e) { set('ask'); }
      return state === 'ok';
    }
    const needsAsk = () => !!dir && state === 'ask' && !asked;
    /* Nie zwei Schreibvorgänge gleichzeitig: Kommt einer dazu, wird am Schluss nochmals geschrieben. */
    function run() {
      if (!dir || (state !== 'ok' && state !== 'error')) return Promise.resolve(false);
      if (busy) { again = true; return busy; }
      busy = (async () => {
        let good = false;
        do {
          again = false;
          try { const t = now(); await write(dir, getText(), t); onSaved(t); good = true; set('ok'); }
          catch (e) { good = false; set(e && e.name === 'NotAllowedError' ? 'ask' : 'error'); }
        } while (again && good);
        return good;
      })().finally(() => { busy = null; });
      return busy;
    }
    return { init, choose, forget, ask, needsAsk, run, state: () => state, folder: () => (dir ? dir.name : '') };
  }

  const api = { fileName, isOurs, toDelete, read, daysSince, write, createAuto, KEEP, HINT_DAYS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Backup = api;
})(typeof self !== 'undefined' ? self : this);
