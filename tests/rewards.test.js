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

  // Sterne
  const S = (a, b, n) => ({ a, b, n, err: 0 });
  ok('Sterne: nie geübt 0, geübt 1', R.level(undefined, rate) === 0 && R.level(S(0, 3, 3), rate) === 1);
  ok('Sterne: zwei erst ab 4 Versuchen', R.level(S(3, 0, 3), rate) === 1 && R.level(S(4, 0, 4), rate) === 2);
  ok('Sterne: drei ab 6 Versuchen, meistens richtig', R.level(S(6, 0, 6), rate) === 3 && R.level(S(5, 2, 9), rate) === 2);
  const end = (rw, now, stats, round) => R.onRoundEnd(rw, { now, stats, rate, label, round });
  rw = R.init({});
  let e = end(rw, mon, { ie: S(1, 2, 3) }, { ie: { ok: 1, bad: 2 } });
  ok('Tagesstempel zeigt das geübte Muster', kinds(e).join() === 'day' && e[0].m === 'ie' && e[0].n === 1 && e[0].d === 'L:ie', e);
  e = end(rw, mon + 1, { ie: S(4, 1, 6) }, { ie: { ok: 4, bad: 0 } });
  ok('mehr Sterne → Stempel mit Sternen', kinds(e).join() === 'star' && e[0].n === 2, e);
  e = end(rw, mon + 2, { ie: S(1, 5, 12) }, { ie: { ok: 0, bad: 4 } });
  ok('Rückschritt: kein Stern wird weggenommen', e.length === 0 && rw.stars.ie === 2);
  ok('nur Muster aus dieser Runde zählen', end(rw, mon + 3, { ie: S(9, 0, 20) }, {}).length === 0 && rw.stars.ie === 2);
  ok('direkt zu drei Sternen gibt einen Stempel', kinds(end(R.init({ days: [R.dayKey(mon)] }), mon, { ie: S(7, 0, 7) }, { ie: { ok: 7, bad: 0 } })).join() === 'star');

  // Muster des Tages
  const pick = (round, stamps = []) => end(R.init({ stamps }), mon, Object.fromEntries(Object.keys(round).map(t => [t, S(1, 1, 2)])), round)[0].m;
  ok('bestes Muster der Runde', pick({ ie: { ok: 1, bad: 1 }, 'ae-e': { ok: 2, bad: 0 } }) === 'ae-e');
  ok('Gleichstand: nicht dasselbe wie letztes Mal', pick({ ie: { ok: 3, bad: 0 }, 'ae-e': { ok: 1, bad: 0 } }, [{ k: 'day', m: 'ie', n: 1, at: 1 }]) === 'ae-e');
  ok('«andere Stellen» wird nie gezeigt', pick({ other: { ok: 5, bad: 0 }, ie: { ok: 0, bad: 1 } }) === 'ie');
  ok('ohne Muster: einfacher Stempel', pick({}) === undefined);
  e = end(R.init({}), mon, { ie: S(6, 0, 6), 'ae-e': S(1, 1, 2) }, { ie: { ok: 2, bad: 0 }, 'ae-e': { ok: 1, bad: 1 } });
  ok('Tagesstempel doppelt den neuen Stern nicht', kinds(e).join() === 'day,star' && e[0].m === 'ae-e' && e[1].m === 'ie', e);

  // Krone
  rw = R.init({ stars: { ie: 3 } });
  const safe = { ie: S(9, 0.4, 14) }, ro = { ie: { ok: 1, bad: 0 } }, crowns = a => a.filter(s => s.k === 'badge').length;
  ok('sicher an einem Tag: noch keine Krone', crowns(end(rw, mon, safe, ro)) === 0 && crowns(end(rw, mon + 9, safe, ro)) === 0);
  ok('am zweiten Tag auch nicht', crowns(end(rw, mon + DAY, safe, ro)) === 0);
  e = end(rw, mon + 4 * DAY, safe, ro);
  ok('am dritten Tag (mit Lücke) die Krone', crowns(e) === 1 && e.find(s => s.k === 'badge').m === 'ie' && !!rw.badges.ie, e);
  ok('Krone nur einmal', crowns(end(rw, mon + 5 * DAY, safe, ro)) === 0);

  // Umstieg von früheren Versionen
  rw = R.init({ badges: { 'ck-tz': 5 }, better: { ie: 4 }, stamps: [{ k: 'badge', t: 'Profi!', d: 'ck und tz', at: 5 }] }, { ie: S(4, 1, 6), 'ae-e': S(0, 2, 2), other: S(9, 0, 9) }, rate);
  ok('Umstieg: Sterne ohne neue Stempel', rw.stars.ie === 2 && rw.stars['ae-e'] === 1 && !rw.stars.other && rw.stamps.length === 1, rw.stars);
  ok('Umstieg: Abzeichen wird zur Krone', rw.stars['ck-tz'] === 3 && rw.badges['ck-tz'] === 5);
  ok('Umstieg nur einmal', R.init({ stars: {} }, { ie: S(9, 0, 9) }, rate).stars.ie === undefined);
  const again = R.init(JSON.parse(JSON.stringify(end(rw = R.init({}), mon, { ie: S(1, 0, 1) }, ro) && rw)));
  ok('Muster und Sterne überstehen Speichern', again.stamps[0].m === 'ie' && again.stamps[0].n === 1 && again.stars.ie === 1, again.stamps);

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
