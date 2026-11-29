/* Tests für fsrs.js
   Node:    node tests/fsrs.test.js
   Browser: tests/index.html öffnen */
(function (root) {
  'use strict';
  const F = typeof module === 'object' ? require('../fsrs.js') : root.FSRS;
  const results = [];
  const ok = (name, cond, info) => results.push({ name, ok: !!cond, msg: cond ? '' : 'nicht erfüllt' + (info !== undefined ? ': ' + JSON.stringify(info) : '') });
  const DAY = F.DAY, t0 = Date.UTC(2026, 0, 1);
  const days = c => Math.round((c.due - c.last) / DAY);

  // Formeln
  ok('R(S, S) = 90 %', Math.abs(F.retrievability(10, 10) - 0.9) < 1e-9);
  ok('Abstand bei Ziel 90 % = Stabilität', F.interval(10) === 10);
  ok('Abstand höchstens 90 Tage', F.interval(5000) === F.MAX_DAYS && F.MAX_DAYS === 90);
  ok('Abstand mindestens 1 Tag', F.interval(0.1) === 1);

  // Neue Wörter
  const g = F.review(null, F.GOOD, t0), a = F.review(null, F.AGAIN, t0), h = F.review(null, F.HARD, t0);
  ok('neu richtig: Stabilität 3.7 Tage', Math.abs(g.s - 3.7145) < 1e-4, g);
  ok('neu falsch: morgen wieder', days(a) === 1, a);
  ok('neu: falsch < mit Mühe < richtig', a.s < h.s && h.s < g.s);
  ok('neu falsch ist schwieriger als neu richtig', a.d > g.d);

  // Abstände wachsen bei richtigen Antworten (jeweils pünktlich wiederholt)
  let c = g, prev = days(g), grow = true, seq = [prev];
  for (let i = 0; i < 5; i++) { c = F.review(c, F.GOOD, c.due); const d = days(c); seq.push(d); if (d < prev || (d === prev && d !== F.MAX_DAYS)) grow = false; prev = d; }
  ok('richtig, richtig, …: Abstände wachsen bis zur Obergrenze', grow && seq[seq.length - 1] === F.MAX_DAYS, seq);
  ok('nach 6× richtig: «sitzt»', F.isMature(c), c);

  // Ein Fehler verkürzt den Abstand deutlich
  const f = F.review(c, F.AGAIN, c.due);
  ok('Fehler: Stabilität sinkt', f.s < c.s / 2, [c.s, f.s]);
  ok('Fehler: morgen wieder', days(f) === 1);
  ok('Fehler: Wort wird schwieriger', f.d > c.d);
  ok('nach Fehler wieder richtig: Abstand wächst wieder', days(F.review(f, F.GOOD, f.due)) > 1);

  // «mit Mühe» liegt zwischen falsch und richtig
  const base = F.review(F.review(null, F.GOOD, t0), F.GOOD, t0 + 4 * DAY);
  const rg = F.review(base, F.GOOD, base.due), rh = F.review(base, F.HARD, base.due);
  ok('mit Mühe: kleinerer Abstand als richtig', days(rh) < days(rg), [days(rh), days(rg)]);

  // Zu früh wiederholt (gleicher Tag) bringt kaum etwas
  const same = F.review(g, F.GOOD, t0 + 60000);
  ok('gleicher Tag nochmal richtig: Stabilität fast gleich', same.s < g.s * 1.05, [g.s, same.s]);

  // Abrufwahrscheinlichkeit und Fälligkeit
  ok('Abrufwahrscheinlichkeit sinkt mit der Zeit', F.recall(g, t0 + DAY) > F.recall(g, t0 + 10 * DAY));
  ok('nicht fällig vor dem Termin, fällig danach', !F.isDue(g, g.due - 1) && F.isDue(g, g.due));
  ok('Punkte für die Anzeige', F.pips(null) === 0 && F.pips({ s: 5 }) === 2 && F.pips({ s: 30 }) === 4);

  // Übernahme aus dem alten Zähler
  ok('alt: nie geübt → kein Zustand', F.fromLevel({ lvl: 0, ok: 0, bad: 0, last: 0 }) === null);
  const m4 = F.fromLevel({ lvl: 4, ok: 4, bad: 0, last: t0 });
  ok('alt: 4× richtig → sitzt', F.isMature(m4), m4);
  const m0 = F.fromLevel({ lvl: 0, ok: 1, bad: 2, last: t0 });
  ok('alt: zuletzt falsch → bald fällig', days(m0) === 1 && !F.isMature(m0), m0);

  const failed = results.filter(r => !r.ok);
  if (typeof module === 'object') {
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' – ' + r.msg}`);
    console.log(`\n${results.length - failed.length}/${results.length} Tests bestanden`);
    process.exitCode = failed.length ? 1 : 0;
  } else root.TEST_RESULTS = (root.TEST_RESULTS || []).concat(results.map(r => ({ ...r, name: 'FSRS: ' + r.name })));
})(this);
