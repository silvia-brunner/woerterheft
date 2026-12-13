/* Tests für analyse.js
   Node:    node tests/analyse.test.js
   Browser: tests/index.html öffnen */
(function (root) {
  'use strict';
  const A = typeof module === 'object' ? require('../analyse.js') : root.Analyse;
  const results = [];
  const eq = (name, got, want) => {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    results.push({ name, ok: g === w, msg: g === w ? '' : `erwartet ${w}, erhalten ${g}` });
  };
  const sorted = x => [...x].sort();
  const run = (typed, correct, tags) => {
    const r = A.analyse(typed, correct, tags);
    return { errors: sorted(r.errors), ok: sorted(r.ok) };
  };

  // Muster wie in words/de-ch.json
  const fahren = [{ t: 'dehnungs-h', at: [[2, 3]] }];
  const faehrt = [{ t: 'ae-e', at: [[1, 2]] }, { t: 'dehnungs-h', at: [[2, 3]] }];
  const vielleicht = [{ t: 'ie', at: [[1, 3]] }, { t: 'doppelkonsonant', at: [[3, 5]] }, { t: 'merkwort', at: [[0, 10]] }];
  const tiger = [{ t: 'langes-i', at: [[1, 2]] }];
  const hund = [{ t: 'auslaut', at: [[3, 4]] }];
  const fahrrad = [{ t: 'dehnungs-h', at: [[2, 3]] }, { t: 'doppelkonsonant', at: [[3, 5]] }, { t: 'auslaut', at: [[6, 7]] }];

  // --- analyse: Beispiele aus dem Issue ---
  eq('richtig: keine Fehler', run('fahren', 'fahren', fahren), { errors: [], ok: ['dehnungs-h'] });
  eq('faren: fehlendes Dehnungs-h', run('faren', 'fahren', fahren), { errors: ['dehnungs-h'], ok: [] });
  eq('Fahren: nur Grossschreibung', run('Fahren', 'fahren', fahren), { errors: ['gross-klein'], ok: ['dehnungs-h'] });
  eq('färt: Dehnungs-h fehlt, ä richtig', run('färt', 'fährt', faehrt), { errors: ['dehnungs-h'], ok: ['ae-e'] });
  eq('fert: ä/e und Dehnungs-h', run('fert', 'fährt', faehrt), { errors: ['ae-e', 'dehnungs-h'], ok: [] });

  // --- zusätzliche und vertauschte Buchstaben ---
  eq('Tieger: zusätzliches e nach langem i', run('Tieger', 'Tiger', tiger), { errors: ['langes-i'], ok: [] });
  eq('Hunt: t statt d am Ende', run('Hunt', 'Hund', hund), { errors: ['auslaut'], ok: [] });
  eq('hund: kleingeschrieben', run('hund', 'Hund', hund), { errors: ['gross-klein'], ok: ['auslaut'] });
  eq('vieleicht: ein l fehlt (Merkwort zählt mit)', run('vieleicht', 'vielleicht', vielleicht),
    { errors: ['doppelkonsonant', 'merkwort'], ok: ['ie'] });
  eq('vileicht: ie und ll', run('vileicht', 'vielleicht', vielleicht),
    { errors: ['doppelkonsonant', 'ie', 'merkwort'], ok: [] });
  eq('Fahrad: ein r fehlt', run('Fahrad', 'Fahrrad', fahrrad), { errors: ['doppelkonsonant'], ok: ['auslaut', 'dehnungs-h'] });
  eq('Farrad: h fehlt', run('Farrad', 'Fahrrad', fahrrad), { errors: ['dehnungs-h'], ok: ['auslaut', 'doppelkonsonant'] });
  eq('Fahrrat: t am Ende', run('Fahrrat', 'Fahrrad', fahrrad), { errors: ['auslaut'], ok: ['dehnungs-h', 'doppelkonsonant'] });
  eq('Fahrradd: zusätzliches d am Ende', run('Fahrradd', 'Fahrrad', fahrrad), { errors: ['auslaut'], ok: ['dehnungs-h', 'doppelkonsonant'] });

  const naemlich = [{ t: 'ae-e', at: [[1, 2]] }, { t: 'ig-lich', at: [[4, 8]] }];
  eq('nähmlich: h zu viel, ä ist richtig', run('nähmlich', 'nämlich', naemlich), { errors: ['other'], ok: ['ae-e', 'ig-lich'] });
  eq('Hemmd: m zu viel, d ist richtig', run('Hemmd', 'Hemd', [{ t: 'auslaut', at: [[3, 4]] }]), { errors: ['other'], ok: ['auslaut'] });
  eq('Glass: ss statt s', run('Glass', 'Glas', [{ t: 's-ss', at: [[3, 4]] }]), { errors: ['s-ss'], ok: [] });

  // --- Fehler ohne Muster ---
  eq('Fehler ausserhalb der Muster = other', run('Hamd', 'Hund', hund), { errors: ['other'], ok: ['auslaut'] });
  eq('Grossbuchstabe mitten im Wort = other', run('fAhren', 'fahren', fahren), { errors: ['other'], ok: ['dehnungs-h'] });
  eq('Merkwort erklärt jeden Fehler', run('Nachbaa', 'Nachbar', [{ t: 'merkwort', at: [[0, 7]] }]), { errors: ['merkwort'], ok: [] });
  eq('Wort ohne Muster', run('Haus', 'Hand', []), { errors: ['other'], ok: [] });

  // --- tagWord: eigene Wörter ---
  const tw = w => A.tagWord(w).map(x => x.t).sort();
  eq('tagWord fahren', tw('fahren'), ['dehnungs-h']);
  eq('tagWord Fahrrad', tw('Fahrrad'), ['auslaut', 'dehnungs-h', 'doppelkonsonant']);
  eq('tagWord vielleicht', tw('vielleicht'), ['doppelkonsonant', 'ie', 'v-ph']);
  eq('tagWord Schnecke', tw('Schnecke'), ['ck-tz']);
  eq('tagWord Bäume', tw('Bäume'), ['aeu-eu']);
  eq('tagWord König', tw('König'), ['ig-lich']);
  eq('tagWord Könige', tw('Könige'), ['ig-lich']);
  eq('tagWord Haus', tw('Haus'), ['s-ss']);
  eq('tagWord Kuh', tw('Kuh'), ['h-silbe']);
  eq('tagWord Zeitung (kein Auslaut bei ng)', tw('Zeitung'), []);
  eq('tagWord Stein', tw('Stein'), ['sp-st']);
  eq('tagWord Position', A.tagWord('fahren')[0].at, [[2, 3]]);

  // --- Statistik ---
  const st = {};
  A.Stats.record(st, { errors: ['dehnungs-h'], ok: [] }, 'faren', 'fahren');
  A.Stats.record(st, { errors: ['dehnungs-h'], ok: ['ie'] }, 'fiel', 'fiehl');
  A.Stats.record(st, { errors: [], ok: ['dehnungs-h', 'ie'] }, 'Zahl', 'Zahl');
  eq('Statistik zählt Versuche', [st['dehnungs-h'].n, st['dehnungs-h'].err, st.ie.n, st.ie.err], [3, 2, 2, 0]);
  eq('Statistik merkt sich Beispiele, neuestes zuerst', st['dehnungs-h'].ex.map(e => e.w), ['fiel', 'faren']);
  eq('Ranking nur mit Fehlern und genug Versuchen', A.Stats.ranking(st).map(r => r.t), ['dehnungs-h']);
  const late = {};
  for (let i = 0; i < 5; i++) A.Stats.record(late, { errors: ['x'], ok: [] }, 'a', 'b');
  const before = A.Stats.rate(late.x);
  for (let i = 0; i < 5; i++) A.Stats.record(late, { errors: [], ok: ['x'] }, 'b', 'b');
  eq('Fortschritt senkt die Fehlerquote deutlich', before > 0.6 && A.Stats.rate(late.x) < 0.45, true);

  const failed = results.filter(r => !r.ok);
  if (typeof module === 'object') {
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' – ' + r.msg}`);
    console.log(`\n${results.length - failed.length}/${results.length} Tests bestanden`);
    process.exitCode = failed.length ? 1 : 0;
  } else root.TEST_RESULTS = results;
})(this);
