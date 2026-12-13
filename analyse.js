/* Fehleranalyse für «Mein Wörterheft» (Issue #2)

   - tagWord(word):  erkennt Rechtschreibmuster in einem Wort, das nicht in der eingebauten
                     Liste steht (eigene Wörter). Gleiche Regeln wie tools/build_words.py,
                     aber nur für Muster, die sich sicher automatisch erkennen lassen.
   - analyse(typed, correct, tags):  ordnet einen Schreibfehler den Mustern zu.
       Ergebnis: { errors: [...Muster mit Fehler], ok: [...Muster richtig geschrieben] }
       Ein Fehler, der zu keinem Muster passt, heisst «other».
       Für die Regeln (rules.js) dazu: extra = zu viel geschriebene Buchstaben, subs = verwechselte,
       known = ein Muster erklärt den Fehler schon, hits = betroffene Stelle pro Muster.
   - Stats:  Statistik pro Muster (neuere Versuche zählen mehr).

   Läuft im Browser (window.Analyse) und in Node (für die Tests: node tests/analyse.test.js). */
(function (root) {
  'use strict';
  const V = 'aeiouäöüy';
  const WHOLE = new Set(['homophon', 'fremdwort', 'merkwort']);

  function all(re, w) {
    const out = [];
    for (const m of w.matchAll(new RegExp(re, 'g'))) out.push([m.index, m.index + m[0].length]);
    return out;
  }

  /* Automatisch erkennbare Muster mit ihren Positionen (Wort in Kleinbuchstaben). */
  const AUTO = {
    'ie': w => all('ie', w),
    'dehnungs-h': w => all(`(?<=[${V}])h(?=[lmnr])`, w),
    'h-silbe': w => all(`(?<=[${V}])h(?=[${V}]|t|$)`, w),
    'doppelvokal': w => all('aa|ee|oo', w),
    'doppelkonsonant': w => all('bb|dd|ff|gg|ll|mm|nn|pp|rr|tt|zz', w),
    'ck-tz': w => all('ck|tz', w),
    's-ss': w => { const ss = all('ss', w); if (ss.length) return ss; return /[aeiouäöü]s$/.test(w) ? [[w.length - 1, w.length]] : []; },
    'ae-e': w => all('ä(?!u)', w),
    'aeu-eu': w => all('äu|eu', w),
    'auslaut': w => {
      const out = [];
      for (let i = 1; i < w.length; i++) {
        const c = w[i], prev = w[i - 1], nxt = w[i + 1] || '';
        // ng ist kein Auslaut; -ig gehört zum Muster «ig-lich»
        if (!'bdg'.includes(c) || !(V + 'lmnr').includes(prev) || (c === 'g' && (prev === 'n' || prev === 'i'))) continue;
        if (nxt && (V.includes(nxt) || nxt === 'r')) continue;
        out.push([i, i + 1]);
      }
      return out;
    },
    'ig-lich': w => { const m = w.match(/(ig|lich|isch)(e|en|er|es|em|s)?$/); return m ? [[m.index, m.index + m[1].length]] : []; },
    'v-ph': w => all('v|ph', w).slice(0, 1),
    'x-chs': w => all('chs|cks|x', w).slice(0, 1),
    'sp-st': w => /^s[pt]/.test(w) ? [[0, 2]] : [],
    'ai': w => all('ai', w),
  };

  function tagWord(word) {
    const w = word.toLowerCase(), tags = [];
    for (const [t, f] of Object.entries(AUTO)) {
      const at = f(w);
      if (at.length) tags.push({ t, at });
    }
    return tags;
  }

  /* Längste gemeinsame Teilfolge: welche Buchstaben stimmen überein? */
  function align(a, b) {
    const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
      d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
    const ma = new Array(n).fill(-1), mb = new Array(m).fill(-1);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { ma[i] = j; mb[j] = i; i++; j++; }
      else if (d[i + 1][j] >= d[i][j + 1]) i++;
      else j++;
    }
    return [ma, mb];
  }

  /* Ordnet einen Schreibfehler den Mustern des richtigen Worts zu.
     Verglichen wird ohne Gross-/Kleinschreibung; Fehler bei der Grossschreibung
     am Wortanfang zählen zu «gross-klein», auch wenn das Wort dieses Muster nicht trägt. */
  function analyse(typed, correct, tags) {
    tags = (tags || []).map(x => ({ t: x.t, at: WHOLE.has(x.t) ? [[0, correct.length]] : x.at }));
    const names = [...new Set(tags.map(x => x.t))];
    if (typed === correct) return { errors: [], ok: names, extra: [], subs: [], hits: {} };

    const a = [...typed], b = [...correct];
    const [ma, mb] = align(a.map(c => c.toLowerCase()), b.map(c => c.toLowerCase()));
    const bad = new Set();       // Positionen im richtigen Wort, die fehlen oder falsch sind
    const extra = [];            // zu viel geschrieben: {c: Buchstaben, at: Lücke im richtigen Wort}
    const subs = [];             // verwechselt: {c: geschrieben, r: richtig, at}
    let caseStart = false, caseElse = false;

    b.forEach((c, j) => {
      if (mb[j] < 0) bad.add(j);
      else if (a[mb[j]] !== c) { if (j === 0) caseStart = true; else caseElse = true; }
    });
    // Zu viel geschriebene Buchstaben. Steht ihnen im richtigen Wort etwas gegenüber, ist es eine
    // Verwechslung (Hunt statt Hund) – das erfassen schon die fehlenden Buchstaben. Sonst ist es ein
    // Einschub (Tieger statt Tiger): Er zählt zu den Mustern direkt daneben.
    for (let i = 0; i < a.length; i++) {
      if (ma[i] >= 0) continue;
      let k = i;
      while (k < a.length && ma[k] < 0) k++;
      const lo = i > 0 ? ma[i - 1] + 1 : 0, hi = k < a.length ? ma[k] : b.length;
      const c = a.slice(i, k).join('').toLowerCase();
      if (hi === lo) extra.push({ c, at: lo });
      else subs.push({ c, r: b.slice(lo, hi).join('').toLowerCase(), at: lo });
      i = k;
    }

    const errors = new Set();
    /* Ein überzähliger Buchstabe zählt nur zu einem Muster daneben, das damit zu tun hat:
       Bei «nähmlich» ist das h zu viel, nicht das ä falsch. */
    const low = b.map(c => c.toLowerCase());
    const belongs = (t, { c, at }, s, e) => {
      if (WHOLE.has(t)) return true;
      if (c === 'h') return ['dehnungs-h', 'h-silbe', 'v-ph'].includes(t);
      if (c === 'e' && low[at - 1] === 'i') return ['ie', 'langes-i'].includes(t);
      if (!V.includes(c) && (c === low[at - 1] || c === low[at])) return ['doppelkonsonant', 's-ss', 'ck-tz', 'auslaut', 'x-chs', 'v-ph'].includes(t) && low.slice(s, e).includes(c);
      return true;
    };
    const near = (x, g) => x.at.some(([s, e]) => g.at >= s && g.at <= e && belongs(x.t, g, s, e));
    const hits = {}, spell = tags.filter(x => x.t !== 'gross-klein');   // «gross-klein» zählt nur über caseStart
    for (const x of spell) {
      const at = x.at.find(([s, e]) => [...bad].some(j => j >= s && j < e)) || x.at.find(([s, e]) => extra.some(g => near({ t: x.t, at: [[s, e]] }, g)));
      if (at) { errors.add(x.t); hits[x.t] = at; }
    }
    for (const g of extra) g.known = spell.some(x => !WHOLE.has(x.t) && near(x, g));
    for (const g of subs) g.known = spell.some(x => !WHOLE.has(x.t) && x.at.some(([s, e]) => g.at < e && g.at + g.r.length > s));
    if (caseStart) errors.add('gross-klein');

    // Fehler, die kein Muster erklärt (bei Merk-/Fremdwörtern erklärt das ganze Wort jeden Fehler)
    let other = caseElse && !spell.some(x => WHOLE.has(x.t));
    for (const j of bad) if (!spell.some(x => x.at.some(([p, q]) => j >= p && j < q))) other = true;
    for (const g of extra) if (!spell.some(x => near(x, g))) other = true;
    if (other) errors.add('other');

    return { errors: [...errors], ok: names.filter(t => !errors.has(t)), extra, subs, hits };
  }

  /* Statistik pro Muster: a = richtig, b = falsch, beide mit Abklingen (neuere Versuche zählen mehr). */
  const DECAY = 0.9, EXAMPLES = 3;
  const Stats = {
    record(stats, result, typed, correct) {
      const touch = t => (stats[t] = stats[t] || { a: 0, b: 0, n: 0, err: 0, ex: [] });
      for (const t of result.ok) { const s = touch(t); s.a = s.a * DECAY + 1; s.b *= DECAY; s.n++; }
      for (const t of result.errors) {
        const s = touch(t); s.b = s.b * DECAY + 1; s.a *= DECAY; s.n++; s.err++;
        s.ex = [{ w: typed, c: correct }, ...s.ex.filter(e => e.w !== typed || e.c !== correct)].slice(0, EXAMPLES);
      }
      return stats;
    },
    /* Geschätzte Fehlerquote (0–1); mit leichtem Vorwissen, damit 1 von 1 nicht gleich 100 % ist. */
    rate(s) { return (s.b + 0.5) / (s.a + s.b + 2); },
    /* Muster, sortiert nach Fehlerquote; erst ab einigen Versuchen aussagekräftig. */
    ranking(stats, minN = 3) {
      return Object.entries(stats)
        .filter(([, s]) => s.n >= minN && s.err > 0)
        .map(([t, s]) => ({ t, rate: Stats.rate(s), n: s.n, err: s.err, ex: s.ex }))
        .sort((x, y) => y.rate - x.rate);
    },
  };

  const api = { tagWord, analyse, align, Stats, AUTO_TAGS: Object.keys(AUTO) };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Analyse = api;
})(this);
