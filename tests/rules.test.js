/* Tests für rules.js
   Node:    node tests/rules.test.js
   Browser: tests/index.html öffnen */
(function (root) {
  'use strict';
  const node = typeof module === 'object';
  const R = node ? require('../rules.js') : root.Rules;
  let words;
  if (node) words = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../words/de-ch.json'), 'utf8')).words;
  else { const x = new XMLHttpRequest(); x.open('GET', '../words/de-ch.json', false); x.send(); words = JSON.parse(x.responseText).words; }
  const W = new Map(words.map(w => [w.w, w]));
  const results = [];
  const ok = (name, cond, got) => results.push({ name, ok: !!cond, msg: cond ? '' : 'erhalten ' + JSON.stringify(got) });
  const ex = (typed, w) => R.explain(typed, w, W.get(w).tags);
  const has = (typed, w, re, n) => { const g = ex(typed, w); ok(`${typed} → ${w}`, re.test(g.join(' ')) && (!n || g.length === n), g); };
  const none = (typed, w) => { const g = ex(typed, w); ok(`${typed} → ${w}: keine Regel`, g.length === 0, g); };

  // Regel zum Muster
  has('Somer', 'Sommer', /o klingt kurz.*Konsonant.*mm/, 1);
  has('Hende', 'Hände', /Wortstamm: Hand\. Darum im Plural mit ä: Hände/, 1);
  has('zehlen', 'zählen', /Wortstamm: Zahl\. Darum mit ä: zählen/, 1);
  has('Beume', 'Bäume', /Wortstamm: Baum\. Darum im Plural mit äu/, 1);
  has('Fräund', 'Freund', /keinen Wortstamm mit au/, 1);
  has('Kese', 'Käse', /keine Regel.*merken/, 1);
  has('Hunt', 'Hund', /Hund – Hunde/, 1);
  has('Apschied', 'Abschied', /Vorsilbe ab-/, 1);
  has('Abschiet', 'Abschied', /Abschied – Abschiede/, 1);
  has('Kaze', 'Katze', /tz statt zz/, 1);
  has('Glük', 'Glück', /ck statt kk/, 1);
  has('Bine', 'Biene', /langes i.*ie/, 1);
  has('probiren', 'probieren', /-ieren/, 1);
  has('Zeugniss', 'Zeugnis', /-nis/, 1);
  has('ehrlig', 'ehrlich', /-lich/, 1);
  has('fertich', 'fertig', /fertig – fertige/, 1);
  has('ferstehen', 'verstehen', /Vorsilbe ver-/, 1);
  has('entlich', 'endlich', /«Ende»/, 1);
  has('Fux', 'Fuchs', /chs/, 1);
  has('Billet', 'Billett', /mit tt/, 1);
  has('sommer', 'Sommer', /Nomen schreibt man gross/, 1);
  has('SPiel', 'Spiel', /nur am Anfang/, 1);

  // Überzählige Buchstaben: erklärt wird, was zu viel ist
  const nah = ex('nähmlich', 'nämlich');
  ok('nähmlich: Merkhilfe statt ä/e-Regel', nah.length === 1 && /Name.*ohne h/.test(nah[0]), nah);
  has('Tieger', 'Tiger', /ohne e/, 1);
  has('Holtz', 'Holz', /nie tz/, 1);
  has('Banck', 'Bank', /nie ck/, 1);
  has('Hemmd', 'Hemd', /nur ein m/, 1);
  has('Kindd', 'Kind', /nur ein d/, 1);
  has('Zahll', 'Zahl', /nur ein l/, 1);
  has('neuh', 'neu', /ohne h/, 1);
  has('Schokkolade', 'Schokolade', /nur mit einem k.*merken/, 1);
  has('vertig', 'fertig', /steht f/, 1);

  // Gleich klingende Wörter und Merkhilfen
  has('fiel', 'viel', /«viel» gemeint.*von fallen/, 1);
  has('Meer', 'mehr', /«mehr» gemeint.*grosse Wasser/, 1);
  has('Wende', 'Wände', /von wenden.*Wortstamm: Wand/, 2);
  has('Schpielen', 'Spielen', /schp/, 1);
  has('Teutsch', 'Deutsch', /^$/);
  has('Brennessel', 'Brennnessel', /drei n/, 1);
  has('freuntlich', 'freundlich', /Ende einer Silbe.*Freunde/, 1);
  ok('Meer → mehr: nichts zu Gross und Klein', !/Nomen/.test(ex('Meer', 'mehr').join()), ex('Meer', 'mehr'));
  has('das', 'dass', /dieses.*welches/, 1);
  has('man', 'Mann', /«Mann» gemeint/, 1);
  has('lesen', 'Lesen', /Verb zum Nomen/, 1);
  has('vieleicht', 'vielleicht', /viel \+ leicht/, 1);

  // Wo nichts passt, kommt nichts
  none('Wasser', 'nass'); none('Schifffahrt', 'Büchse'); none('', 'Hund'); none('Hund', 'Hund'); none('Sohm', 'Sohn');
  ok('eigenes Wort ohne Muster', R.explain('Zeitunk', 'Zeitung', []).every(x => typeof x === 'string'));

  // Alle Wörter: höchstens zwei Regeln, Schulbegriffe, kein ß, keine Lücken im Text
  const bad = [], texts = new Set();
  for (const w of words) {
    const tries = new Set([w.w.toLowerCase(), w.w[0].toUpperCase() + w.w.slice(1)]);
    for (let i = 0; i < w.w.length; i++) {
      tries.add(w.w.slice(0, i) + w.w.slice(i + 1));
      for (const c of ['h', 'e', w.w[i].toLowerCase(), 't']) { tries.add(w.w.slice(0, i + 1) + c + w.w.slice(i + 1)); tries.add(w.w.slice(0, i) + c + w.w.slice(i + 1)); }
    }
    for (const t of tries) {
      const g = ex(t, w.w);
      if (g.length > 2 || new Set(g).size !== g.length) bad.push(t);
      g.forEach(x => { texts.add(x); if (/undefined|null|ß|laut\b.*Mitlaut|Mitlaut|Selbstlaut/.test(x) || x.length > 170) bad.push(`${t}: ${x}`); });
    }
  }
  ok(`alle Wörter geprüft (${texts.size} Texte)`, texts.size > 300 && !bad.length, bad.slice(0, 5));

  // Die Angaben zu einzelnen Wörtern passen zur Wortliste
  const unknown = ['HELP', 'AE', 'AEU', 'LONG', 'LONG_H', 'LONG_S', 'SYLL', 'FAM_H'].flatMap(k => Object.keys(R[k]).filter(w => !W.has(w)).map(w => `${k}: ${w}`));
  ok('keine Angaben zu unbekannten Wörtern', !unknown.length, unknown);
  const missing = (t, maps, test) => words.filter(w => {
    const x = w.tags.find(y => y.t === t), h = R.HELP[w.w];
    return x && test(w.w.slice(...x.at[0]).toLowerCase()) && !maps.some(m => m[w.w]) && !(h && (h[t] || h['*']));
  }).map(w => w.w);
  const gaps = [...missing('ae-e', [R.AE], s => s === 'ä'), ...missing('aeu-eu', [R.AEU], s => s === 'äu'), ...missing('auslaut', [R.LONG], () => true), ...missing('h-silbe', [R.SYLL, R.LONG_H], () => true)];
  ok('jedes ä, äu, h und jeder Auslaut hat ein Beispielwort', !gaps.length, gaps);

  const failed = results.filter(r => !r.ok);
  if (node) {
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' – ' + r.msg}`);
    console.log(`\n${results.length - failed.length}/${results.length} Tests bestanden`);
    process.exitCode = failed.length ? 1 : 0;
  } else root.TEST_RESULTS = (root.TEST_RESULTS || []).concat(results.map(r => ({ ...r, name: 'Regeln: ' + r.name })));
})(this);
