/* Tests für backup.js
   Node:    node tests/backup.test.js
   Browser: tests/index.html öffnen (asynchron: TEST_WAIT) */
(function (root) {
  'use strict';
  const node = typeof module === 'object';
  const B = node ? require('../backup.js') : root.Backup;
  const results = [];
  const ok = (name, cond, got) => results.push({ name, ok: !!cond, msg: cond ? '' : 'erhalten ' + JSON.stringify(got) });

  /* Nachgestellter Ordner */
  function fakeDir({ perm = 'granted', answer = 'granted', files = {}, failWrite } = {}) {
    const d = { name: 'Wörterheft', files, asked: 0, perm, fail: failWrite,
      queryPermission: async () => d.perm,
      requestPermission: async () => { d.asked++; return (d.perm = answer); },
      getFileHandle: async n => {
        if (d.perm !== 'granted') { const e = new Error('nein'); e.name = 'NotAllowedError'; throw e; }
        return { createWritable: async () => { let buf = ''; return {
          write: async t => { await 0; if (d.fail) throw new Error('voll'); buf += t; }, close: async () => { d.files[n] = buf; }, abort: async () => {} }; } };
      },
      async *keys() { yield* Object.keys(d.files); },
      removeEntry: async n => { delete d.files[n]; } };
    return d;
  }
  const fakeStore = h => ({ h, async get() { return this.h; }, async set(x) { this.h = x; }, async clear() { this.h = null; } });
  const T = new Date(2026, 11, 13, 17, 30).getTime(), DAY = 86400000;

  async function all() {
    ok('Dateiname', B.fileName(T) === 'woerterheft-2026-12-13.json', B.fileName(T));
    const many = Array.from({ length: 16 }, (_, i) => B.fileName(T - i * DAY));
    ok('die zwei ältesten werden gelöscht', B.toDelete(many).join() === [many[14], many[15]].join(), B.toDelete(many));
    ok('fremde Dateien bleiben', B.toDelete([...many.slice(0, 14), 'Ferien.json', 'woerterheft-alt.json', 'woerterheft-2020-01-01 (1).json']).length === 0);

    const v2 = JSON.stringify({ v: 2, at: T, prio: [{ w: 'Katze' }], own: [{ w: 'Katze' }, { w: 'Badi' }], prog: { Haus: { ok: 1 }, Maus: { ok: 0, bad: 0 } }, rw: { stamps: [1, 2] } });
    const i = B.read(v2)?.info;
    ok('Inhalt einer Sicherung', i && i.at === T && i.words === 2 && i.practised === 1 && i.stamps === 2, i);
    ok('Version 1 lesbar', B.read('{"words":[{"w":"Haus","ok":1}]}')?.info.practised === 1);
    ok('Leerzeichen und BOM stören nicht', !!B.read('﻿ ' + v2 + '\n'));
    for (const [n, t] of [['leer', ''], ['abgeschnitten', v2.slice(0, -5)], ['anderes JSON', '{"a":1}'], ['Liste', '[1]'], ['ohne Fortschritt', '{"v":2}'], ['null', 'null']]) ok(`ungültig: ${n}`, B.read(t) === null, B.read(t));

    ok('Übungstage seit der Sicherung', B.daysSince(['2026-12-10', '2026-12-13', '2026-12-14', '2026-12-15'], T) === 2);
    ok('nie gesichert: alle Tage zählen', B.daysSince(['2026-12-10', '2026-12-13'], 0) === 2);

    // Automatisch
    let d = fakeDir({ files: Object.fromEntries(many.slice(1).map(n => [n, 'alt'])) }), text = 'eins', saved = 0;
    let a = B.createAuto({ getText: () => text, folder: fakeStore(d), now: () => T, onSaved: t => { saved = t; } });
    await a.init();
    ok('Zugriff schon da: keine Frage', a.state() === 'ok' && !a.needsAsk());
    await a.run();
    ok('Sicherung geschrieben', d.files[many[0]] === 'eins' && saved === T, d.files[many[0]]);
    ok('danach 14 Dateien', Object.keys(d.files).length === 14, Object.keys(d.files).length);
    const p = a.run(); text = 'zwei'; a.run(); await p;
    ok('zweite Änderung während des Schreibens geht nicht verloren', d.files[many[0]] === 'zwei', d.files[many[0]]);
    d.fail = true; text = 'drei'; const bad = await a.run();
    ok('Fehler: alte Datei bleibt', bad === false && a.state() === 'error' && d.files[many[0]] === 'zwei');
    d.fail = false;
    ok('nächster Versuch klappt wieder', (await a.run()) === true && a.state() === 'ok' && d.files[many[0]] === 'drei');

    d = fakeDir({ perm: 'prompt' }); a = B.createAuto({ getText: () => 'x', folder: fakeStore(d), now: () => T });
    await a.init();
    ok('nach dem Start: Frage nötig', a.state() === 'ask' && a.needsAsk());
    ok('ohne Zugriff wird nicht geschrieben', (await a.run()) === false && !Object.keys(d.files).length);
    await a.ask(); await a.run();
    ok('nach der Bestätigung wird gesichert', a.state() === 'ok' && Object.keys(d.files).length === 1 && !a.needsAsk());
    await a.ask(); ok('nur einmal gefragt', d.asked === 1, d.asked);
    d.perm = 'prompt'; await a.run();
    ok('Zugriff unterwegs verloren', a.state() === 'ask', a.state());

    d = fakeDir({ perm: 'prompt', answer: 'denied' }); a = B.createAuto({ getText: () => 'x', folder: fakeStore(d) });
    await a.init(); await a.ask(); await a.ask();
    ok('abgelehnt: kein zweites Mal fragen', d.asked === 1 && a.state() === 'ask' && !a.needsAsk(), d.asked);
    await a.ask(true); ok('im Elternbereich nochmals möglich', d.asked === 2);

    const s = fakeStore(null); a = B.createAuto({ getText: () => 'x', folder: s, now: () => T });
    await a.init(); ok('ohne Ordner', a.state() === 'none' && !a.needsAsk());
    d = fakeDir(); await a.choose(d);
    ok('Ordner gewählt: gemerkt und gleich gesichert', s.h === d && a.folder() === 'Wörterheft' && Object.keys(d.files).length === 1);
    await a.forget(); ok('ausgeschaltet', s.h === null && a.state() === 'none' && Object.keys(d.files).length === 1);
  }

  const done = all().catch(e => ok('ohne Absturz', false, String(e))).then(() => {
    const failed = results.filter(r => !r.ok);
    if (node) {
      for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' – ' + r.msg}`);
      console.log(`\n${results.length - failed.length}/${results.length} Tests bestanden`);
      process.exitCode = failed.length ? 1 : 0;
    } else root.TEST_RESULTS = (root.TEST_RESULTS || []).concat(results.map(r => ({ ...r, name: 'Sicherung: ' + r.name })));
  });
  if (!node) root.TEST_WAIT = done;
})(this);
