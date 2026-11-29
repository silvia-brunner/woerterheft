/* Tests für rewards.js
   Node:    node tests/rewards.test.js
   Browser: tests/index.html öffnen */
(function (root) {
  'use strict';
  const R = typeof module === 'object' ? require('../rewards.js') : root.Rewards;
  const results = [];
  const ok = (name, cond, info) => results.push({ name, ok: !!cond, msg: cond ? '' : 'nicht erfüllt' + (info !== undefined ? ': ' + JSON.stringify(info) : '') });
  const DAY = 86400000;
  const at = (y, m, d, h = 15) => new Date(y, m - 1, d, h).getTime();   // lokale Zeit
  const rate = s => (s.b + 0.5) / (s.a + s.b + 2);                       // wie analyse.js
  const label = t => 'L:' + t;
  const kinds = a => a.map(s => s.k);

  // Datum und Woche
  ok('Tag in lokaler Zeit', R.dayKey(at(2026, 3, 5, 23)) === '2026-03-05');
  ok('Woche beginnt am Montag (Mi → Mo)', R.weekStart(at(2026, 12, 2)) === '2026-11-30');
  ok('Sonntag gehört zur Woche davor', R.weekStart(at(2026, 12, 6)) === '2026-11-30');
  ok('Montag ist Wochenanfang', R.weekStart(at(2026, 11, 30)) === '2026-11-30');

  // Init repariert Unsinn und behält Gültiges
  const z = R.init({ goal: 9, stamps: [{ k: 'day', at: 5 }, null], reward: { n: '10', text: 'Kino' } });
  ok('Init: ungültiges Ziel → 3', z.goal === 3);
  ok('Init: gültige Stempel bleiben', z.stamps.length === 1 && z.stamps[0].k === 'day');
  ok('Init: Belohnung übernommen', z.reward.n === 10 && z.reward.text === 'Kino');

  // Tagesstempel: höchstens einer pro Tag
  let rw = R.init({ goal: 2 });
  const mon = at(2026, 11, 30);
  ok('erste Runde des Tages → Stempel «Geübt!»', kinds(R.onRoundEnd(rw, { now: mon, stats: {}, rate, label })).join() === 'day');
  ok('zweite Runde am gleichen Tag → kein Stempel', R.onRoundEnd(rw, { now: mon + 3600000, stats: {}, rate, label }).length === 0);

  // Wochenziel: an 2 Tagen; Lücke kostet nichts; nur einmal pro Woche
  const wed = at(2026, 12, 2);
  ok('zweiter Übungstag (mit Lücke) → Tag + Wochenziel', kinds(R.onRoundEnd(rw, { now: wed, stats: {}, rate, label })).join() === 'day,week');
  ok('Fortschritt: Mo und Mi geübt', JSON.stringify(R.weekProgress(rw, wed).days) === JSON.stringify([true, false, true, false, false, false, false]));
  ok('dritter Tag → kein zweiter Wochenstempel', kinds(R.onRoundEnd(rw, { now: at(2026, 12, 3), stats: {}, rate, label })).join() === 'day');
  ok('neue Woche beginnt bei 0', R.weekProgress(rw, at(2026, 12, 7)).done === 0);

  // Wörter: Sammlung, nie doppelt, nie weg
  rw = R.init({});
  ok('Wort sitzt → Stempel und Sammlung', kinds(R.onAnswer(rw, { w: 'Fahrrad', now: 1, mature: true })).join() === 'word' && rw.coll.Fahrrad === 1);
  ok('gleiches Wort nochmals → nichts', R.onAnswer(rw, { w: 'Fahrrad', now: 2, mature: true }).length === 0);
  ok('Wort nicht mehr sicher → bleibt in der Sammlung', R.onAnswer(rw, { w: 'Fahrrad', now: 3, mature: false }).length === 0 && rw.coll.Fahrrad === 1);
  ok('Prioritätswort geschafft → Stempel', kinds(R.onAnswer(rw, { w: 'Strasse', now: 4, mature: false, prioDone: true })).join() === 'prio');

  // Muster: «besser» und Abzeichen
  rw = R.init({});
  const bad = { a: 1, b: 4, n: 5, err: 4 };                 // Fehlerquote ~0.6
  R.onRoundEnd(rw, { now: mon, stats: { 'dehnungs-h': bad }, rate, label });
  ok('schlechte Quote wird gemerkt', rw.worst['dehnungs-h'] > 0.5);
  const good = { a: 9, b: 0.4, n: 14, err: 4 };              // ~0.08
  const e = R.onRoundEnd(rw, { now: mon + DAY, stats: { 'dehnungs-h': good }, rate, label });
  ok('deutlich besser → «Besser!» und Abzeichen', kinds(e).join() === 'day,better,badge' && e[1].d === 'L:dehnungs-h', e);
  ok('Abzeichen nur einmal', R.onRoundEnd(rw, { now: mon + 2 * DAY, stats: { 'dehnungs-h': good }, rate, label }).filter(s => s.k === 'badge').length === 0);
  ok('zu wenige Versuche → kein Abzeichen', R.onRoundEnd(R.init({}), { now: mon, stats: { ie: { a: 5, b: 0, n: 5, err: 0 } }, rate, label }).every(s => s.k !== 'badge'));
  ok('«andere Stellen» gibt kein Abzeichen', R.onRoundEnd(R.init({}), { now: mon, stats: { other: { a: 20, b: 0, n: 20, err: 0 } }, rate, label }).every(s => s.k !== 'badge'));

  // Belohnung der Eltern
  rw = R.init({ reward: { n: 3, text: 'Glace' } });
  ok('Belohnung: noch 3', R.rewardProgress(rw).left === 3);
  for (let i = 0; i < 3; i++) R.onAnswer(rw, { w: 'w' + i, now: i + 1, mature: true });
  ok('Belohnung erreicht', R.rewardProgress(rw).reached);
  R.claimReward(rw);
  ok('eingelöst: Zähler neu, Stempel bleiben', R.rewardProgress(rw).left === 3 && rw.stamps.length === 3);
  ok('ohne Text keine Belohnung', R.rewardProgress(R.init({ reward: { n: 5 } })) === null);

  const failed = results.filter(r => !r.ok);
  if (typeof module === 'object') {
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' – ' + r.msg}`);
    console.log(`\n${results.length - failed.length}/${results.length} Tests bestanden`);
    process.exitCode = failed.length ? 1 : 0;
  } else root.TEST_RESULTS = (root.TEST_RESULTS || []).concat(results.map(r => ({ ...r, name: 'Belohnungen: ' + r.name })));
})(this);
