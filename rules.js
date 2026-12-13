/* Regeln nach einem Fehler für «Mein Wörterheft» (Issue #24)

   explain(typed, correct, tags) liefert höchstens zwei kurze Erklärungen, die zum tatsächlichen Fehler passen.
   Reihenfolge: gleich klingendes Wort → Merkhilfe für dieses Wort → Regel zum Muster → überzählige oder
   verwechselte Buchstaben → «muss man sich merken». Passt nichts, kommt nichts.
   Begriffe wie in der Schule: Vokal, Konsonant, Nomen.
   Braucht analyse.js. Läuft im Browser (window.Rules) und in Node (Tests: node tests/rules.test.js). */
(function (root) {
  'use strict';
  const A = typeof module === 'object' && module.exports ? require('./analyse.js') : root.Analyse;
  const MAX = 2;
  const V = 'aeiouäöüy';
  const table = s => Object.fromEntries(s.trim().split(/\s*,\s*/).map(x => x.split(/\s*:\s*/)));

  /* ---------- Angaben zu einzelnen Wörtern ---------- */

  /* Merkhilfen: «*» gilt für jeden Fehler in diesem Wort, sonst nur für das genannte Muster */
  const HELP = {
    'nämlich': { '*': '«nämlich» kommt von «Name»: mit ä und ohne h.' },
    'vielleicht': { '*': 'In «vielleicht» stecken zwei Wörter: viel + leicht.' },
    'Fahrrad': { 'doppelkonsonant': 'Zwei Wörter: fahr + Rad. Darum stehen zwei r.', 'dehnungs-h': '«Fahrrad» kommt von «fahren», darum mit h.' },
    'Schifffahrt': { '*': 'Zwei Wörter: Schiff + Fahrt. Darum stehen drei f.' },
    'Brennnessel': { '*': 'Zwei Wörter: brenn + Nessel. Darum stehen drei n.' },
    'Pinnwand': { 'doppelkonsonant': 'Zwei Wörter: Pinn + Wand.' },
    'Mittwoch': { '*': 'Der Mittwoch ist die Mitte der Woche: Mitt + woch.' },
    'Mittag': { 'doppelkonsonant': 'Der Mittag ist die Mitte des Tages, darum mit tt.' },
    'Mittagessen': { 'doppelkonsonant': 'Der Mittag ist die Mitte des Tages, darum mit tt.' },
    'Mitternacht': { 'doppelkonsonant': 'Mitternacht ist die Mitte der Nacht, darum mit tt.' },
    'herrlich': { 'doppelkonsonant': 'In «herrlich» steckt «Herr», darum mit rr.' },
    'fällt': { 'doppelkonsonant': '«fällt» kommt von «fallen», darum mit ll.' },
    'bisschen': { '*': 'Ein bisschen ist ein kleiner Biss: biss + chen.' },
    'zuerst': { '*': 'Zwei Wörter: zu + erst.' },
    'irgendwie': { '*': 'Zwei Wörter: irgend + wie.' },
    'Geburtstag': { 'merkwort': 'Zwei Wörter mit einem s dazwischen: Geburt + s + Tag.' },
    'Weihnachten': { '*': 'In «Weihnachten» stecken «weihen» und «Nacht».' },
    'Nachbar': { '*': '«Nachbar» endet auf -bar, ohne h.' },
    'eigentlich': { '*': 'Sprich langsam: eigen-t-lich. Es hat nichts mit «Ende» zu tun, darum mit t.' },
    'wesentlich': { 'end-ent': 'Sprich langsam: wesen-t-lich. Es hat nichts mit «Ende» zu tun, darum mit t.' },
    'Rhythmus': { '*': 'Merk dir die drei Teile: Rh-yth-mus. Zweimal h, einmal y.' },
    'Reparatur': { '*': 'Sprich in Silben: Re-pa-ra-tur.' },
    'Portemonnaie': { '*': 'Das Wort kommt aus dem Französischen: porte (trage) + monnaie (Münzen).' },
    'dass': { '*': 'Probe: Kannst du «dieses» oder «welches» sagen? Dann «das». Wenn nicht: «dass».' },
    'das': { '*': 'Probe: Kannst du «dieses» oder «welches» sagen? Dann «das». Wenn nicht: «dass».' },
    'man': { '*': '«man» heisst: irgendjemand, alle Leute. Darum klein und mit einem n.' },
    'seid': { '*': '«seid» mit d gehört zu «sein»: ihr seid. «seit» mit t gehört zur Zeit.' },
    'seit': { '*': '«seit» mit t gehört zur Zeit: seit gestern. «seid» mit d gehört zu «sein»: ihr seid.' },
    'wieder': { 'homophon': '«wieder» mit ie heisst: noch einmal.' },
    'wider': { '*': '«wider» ohne e heisst: gegen.' },
    'Stadt': { '*': '«Stadt» mit dt ist ein grosser Ort. «statt» mit tt heisst: anstelle von.' },
    'statt': { '*': '«statt» mit tt heisst: anstelle von. «Stadt» mit dt ist ein grosser Ort.' },
    'Tod': { '*': 'Das Nomen «der Tod» hat ein d. Das Adjektiv «tot» hat am Ende ein t.' },
    'tot': { '*': 'Das Adjektiv «tot» hat am Ende ein t. Das Nomen «der Tod» hat ein d.' },
    'Ente': { '*': 'Die Ente hat nichts mit dem «Ende» zu tun, darum mit t.' },
    'Eltern': { '*': 'Merken: «Eltern» schreibt man mit E, obwohl sie älter sind als du.' },
    'Bus': { 's-ss': '«Bus» ist die Kurzform von «Omnibus», darum nur ein s.' },
    'links': { 'x-chs': '«links» kommt von «linke Seite», darum mit ks.' },
    'unterwegs': { 'x-chs': 'In «unterwegs» steckt der «Weg», darum mit gs.' },
    'Klecks': { 'x-chs': 'Zu «Klecks» passt «kleckern», darum mit ck.' },
    'Keks': { 'x-chs': '«Keks» muss man sich merken: mit ks.' },
    'Flugzeug': { 'auslaut': 'Verlängere beide Teile: Flug – Flüge, Zeug – Zeuge.' },
    'Vieh': { 'h-silbe': 'Das h in «Vieh» hört man nicht. Das muss man sich merken.' },
    'Stroh': { 'h-silbe': 'Das h in «Stroh» hört man nicht. Das muss man sich merken.' },
    'Mädchen': { 'auslaut': 'Das d in «Mädchen» hört man wie t. Das muss man sich merken.' },
    'paar': { 'gross-klein': '«ein paar» klein heisst: einige. «ein Paar» gross heisst: zwei, die zusammengehören.' },
    'Paar': { 'gross-klein': '«ein Paar» gross heisst: zwei, die zusammengehören. «ein paar» klein heisst: einige.' },
    'morgen': { 'gross-klein': '«morgen» klein heisst: am nächsten Tag. «der Morgen» gross ist die Tageszeit.' },
    'Morgen': { 'gross-klein': '«der Morgen» gross ist die Tageszeit. «morgen» klein heisst: am nächsten Tag.' },
    'abends': { 'gross-klein': 'Tageszeiten mit s am Ende schreibt man klein: abends, morgens.' },
    'montags': { 'gross-klein': 'Wochentage mit s am Ende schreibt man klein: montags, freitags.' },
    'leid': { 'gross-klein': 'In «es tut mir leid» schreibt man «leid» klein.' },
    'Neues': { 'gross-klein': 'Nach «etwas», «nichts» und «viel» schreibt man gross: etwas Neues.' },
    'Beste': { 'gross-klein': 'Mit «das» davor wird es hier zum Nomen: das Beste.' },
    'Gute': { 'gross-klein': 'Nach «alles» wird es zum Nomen: alles Gute.' },
    'Deutsch': { 'gross-klein': 'Die Namen von Sprachen und Schulfächern schreibt man gross.' },
    'Französisch': { 'gross-klein': 'Die Namen von Sprachen und Schulfächern schreibt man gross.' },
  };
  for (const w of ['Lesen', 'Schwimmen', 'Laufen', 'Spielen'])
    HELP[w] = { 'gross-klein': `Nach «beim», «zum» und «nach dem» wird das Verb zum Nomen: das ${w}. Darum gross.` };
  HELP.Essen = { 'gross-klein': '«Essen» ist hier ein Nomen: das Essen. Darum gross.' };
  HELP.essen = { 'gross-klein': '«essen» ist hier ein Verb: wir essen. Darum klein.' };

  /* ä: verwandtes Wort mit a · «-» heisst: es gibt keines, das hilft */
  const AE = table(`zählen:Zahl, wählen:Wahl, nähren:Nahrung, nähen:Naht, Gepäck:packen, Hände:Hand, Äpfel:Apfel, Bäcker:backen,
    Fähre:fahren, Männer:Mann, Länder:Land, Kälte:kalt, älter:alt, Ärmel:Arm, gefährlich:Gefahr, Gelände:Land, Getränk:Trank,
    erklären:klar, Stängel:Stange, Gäste:Gast, Wände:Wand, Fälle:Fall, fällt:fallen, hält:halten, täglich:Tag, Gedächtnis:dachte,
    Verständnis:Verstand, Geschäft:schaffen, Rätsel:raten, ändern:anders, Bänke:Bank, hässlich:Hass, ängstlich:Angst,
    lächerlich:lachen, ungefähr:-, Ärger:-, Träne:-, Käse:-, Mädchen:-, Säge:-, Märchen:-, Lärm:-, Käfig:-, Bär:-, Mähne:-, spät:-, Lärche:-, vorwärts:-`);
  const E = table('Wende:wenden, Felle:Fell');
  const AEU = table(`Bäume:Baum, Häuser:Haus, Mäuse:Maus, träumen:Traum, läuten:laut, Gebäude:bauen, Geräusch:rauschen,
    Sträucher:Strauch, Häute:Haut, äusserst:aussen, Säule:-`);
  /* Verlängern: b, d, g am Ende */
  const LONG = table(`Dieb:Diebe, Sieg:Siege, Lied:Lieder, Unterschied:Unterschiede, Abschied:Abschiede, Fahrrad:Fahrräder, Handschuh:Hände,
    Erdbeere:Erde, Mittag:Mittage, Pinnwand:Wände, Erlebnis:erleben, Erlaubnis:erlauben, Feld:Felder, Held:Helden, täglich:Tage,
    Freund:Freunde, freundlich:Freunde, Hund:Hunde, Berg:Berge, Korb:Körbe, Kind:Kinder, Wald:Wälder, Geld:Gelder, Bild:Bilder, Rad:Räder,
    Land:Länder, Hand:Hände, Mund:Münder, Abend:Abende, abends:Abende, Tag:Tage, Zug:Züge, Weg:Wege, Burg:Burgen, Zwerg:Zwerge,
    gelb:gelbe, halb:halbe, Kalb:Kälber, Staub:staubig, Urlaub:Urlaube, lieb:liebe, Grab:Gräber, klug:kluge, Pferd:Pferde, Jagd:jagen,
    Mond:Monde, Hemd:Hemden, genug:genügen, Werkzeug:Werkzeuge, Schild:Schilder, blind:blinde, fremd:fremde, Gesundheit:gesunde,
    möglich:mögen, Laib:Laibe, Kamerad:Kameraden, Ausflug:Ausflüge, Geburtstag:Geburtstage,
    Laub:-, Obst:-, Herbst:-, Standard:-`);
  /* Verlängern: h am Silbenende */
  const LONG_H = table(`Kuh:Kühe, Schuh:Schuhe, Reh:Rehe, froh:frohe, früh:früher, Frühling:früher, Frühstück:früher, geht:gehen, sieht:sehen,
    Floh:Flöhe, Handschuh:Schuhe, Draht:drehen, Naht:nähen, fröhlich:frohe`);
  const SYLL = table(`gehen:ge-hen, sehen:se-hen, ziehen:zie-hen, Ruhe:Ru-he, nähen:nä-hen, drehen:dre-hen, Höhe:Hö-he, Zehe:Ze-he, Mühe:Mü-he,
    blühen:blü-hen, glühen:glü-hen, ruhig:ru-hig, Truhe:Tru-he, verstehen:ver-ste-hen`);
  /* s am Ende verlängern */
  const LONG_S = table(`Glas:Gläser, Gras:Gräser, Haus:Häuser, Maus:Mäuse, Preis:Preise, Kreis:Kreise, Eis:eisig, los:lose,
    Fluss:Flüsse, Kuss:Küsse, Schloss:Schlösser, Nuss:Nüsse, nass:nasse, Fuss:Füsse, gross:grosse, heiss:heisse, weiss:weisse, Gruss:Grüsse,
    Spass:Spässe, süss:süsse, Schluss:Schlüsse, Prozess:Prozesse, Genuss:Genüsse, Fleiss:fleissig`);
  /* Dehnungs-h: verwandtes Wort, das auch ein h hat */
  const FAM_H = table(`Wohnung:wohnen, Lehrer:lehren, Lehrerin:lehren, zählen:Zahl, wählen:Wahl, Gefühl:fühlen, gefährlich:Gefahr, belohnen:Lohn,
    Erfahrung:erfahren, Ausnahme:nehmen, Verkehr:verkehren, ehrlich:Ehre, wahrscheinlich:wahr, Fähre:fahren`);

  /* Gleich klingende Wörter und was sie bedeuten */
  const SAME = `viel=eine grosse Menge/fiel=von fallen; Lied=etwas zum Singen/Lid=am Auge; mehr=eine grössere Menge/Meer=das grosse Wasser;
    ihm=ihm, dem Buben/im=in dem; ihn=ihn, den Buben/in=in etwas drin; Wahl=von wählen/Wal=das Tier im Meer; Ehre=Ansehen, von ehren/Ähre=am Getreide;
    Boot=ein kleines Schiff/bot=von bieten; Staat=ein Land/statt=anstelle von; Mann=ein erwachsener Mensch/man=irgendjemand; Wände=Plural von Wand/Wende=von wenden;
    Felle=Plural von Fell/Fälle=Plural von Fall; fällt=von fallen/Feld=der Acker; hält=von halten/Held=eine mutige Person; heute=dieser Tag/Häute=Plural von Haut;
    Rad=es dreht sich/Rat=ein guter Tipp; Saite=an der Gitarre/Seite=im Buch; Laib=ein ganzes Brot/Leib=der Körper; Waise=ein Kind ohne Eltern/Weise=die Art, wie man etwas macht;
    malen=mit Farben/mahlen=in der Mühle; war=von sein/wahr=nicht gelogen; Miene=der Gesichtsausdruck/Mine=im Bleistift; Lerche=ein Vogel/Lärche=ein Baum;
    Lehre=die Ausbildung/Leere=wo nichts ist; Stil=die Art, wie man etwas macht/Stiel=am Apfel oder Besen;
    Bote=er bringt etwas/Boote=kleine Schiffe; Mal=einmal, das nächste Mal/Mahl=das Essen; Ende=der Schluss/Ente=das Tier`
    .split(/\s*;\s*/).map(p => p.split('/').map(x => { const i = x.indexOf('='); return { w: x.slice(0, i).trim(), m: x.slice(i + 1).trim() }; }));

  function sameSound(typed, correct) {
    const t = typed.toLowerCase(), c = correct.toLowerCase();
    if (t === c) return null;
    for (const g of SAME) {
      const x = g.find(y => y.w.toLowerCase() === t), y = g.find(z => z.w === correct);
      if (x && y) return `Hier ist «${y.w}» gemeint: ${y.m}. «${x.w}» klingt ähnlich, heisst aber: ${x.m}.`;
    }
    return null;
  }

  /* ---------- Regeln zu den Mustern ---------- */
  const merken = (w, was) => `Bei «${w}» hilft keine Regel: ${was} muss man sich merken.`;
  const fromSpan = (w, x) => (x ? w.slice(x[0], x[1]).toLowerCase() : '');   // x = betroffene Stelle [von, bis]

  const PLURAL = new Set('Hände Äpfel Männer Länder Gäste Wände Fälle Bänke Bäume Häuser Mäuse Sträucher Häute'.split(' '));
  const stem = (w, base, c) => `Geh zum Wortstamm: ${base}. Darum ${PLURAL.has(w) ? 'im Plural ' : ''}mit ${c}: ${w}.`;

  const RULE = {
    'ie': w => /ieren$/.test(w) && !/(verl|fr)ieren$/.test(w) ? 'Verben auf -ieren schreibt man mit ie: probieren, telefonieren.' : 'Ein langes i schreibt man meistens ie: Biene, spielen.',
    'langes-i': w => /^[mdw]ir$/.test(w) ? 'Merken: mir, dir und wir schreibt man nur mit i.' : `Das i klingt hier lang, trotzdem schreibt man «${w}» ohne e. Das ist eine Ausnahme zum Merken.`,
    'dehnungs-h': w => FAM_H[w] ? `«${w}» ist verwandt mit «${FAM_H[w]}», darum mit h.` : 'Nach einem langen Vokal steht vor l, m, n und r oft ein h. Man hört es nicht, man muss es sich merken.',
    'h-silbe': w => SYLL[w] ? `Sprich in Silben: ${SYLL[w]}. Dann hörst du das h.` : LONG_H[w] ? `Such ein verwandtes Wort, in dem man das h hört: ${w} – ${LONG_H[w]}.`
      : 'Verlängere das Wort, dann hörst du das h: Kuh – Kühe, geht – gehen.',
    'doppelvokal': w => `Nur wenige Wörter haben aa, ee oder oo. «${w}» gehört dazu: merken!`,
    'doppelkonsonant': (w, x, c) => {
      const d = fromSpan(w, x), before = x && w[x[0] - 1];
      if (c.learn || !before || !V.includes(before.toLowerCase())) return `«${w}» schreibt man mit ${d}. Das muss man sich merken.`;
      return `Das ${before.toLowerCase()} klingt kurz. Nach einem kurzen Vokal wird der Konsonant oft verdoppelt: ${d}.`;
    },
    'ck-tz': (w, x) => /tz/i.test(fromSpan(w, x)) ? 'Nach einem kurzen Vokal schreibt man tz statt zz: Katze, Platz.' : 'Nach einem kurzen Vokal schreibt man ck statt kk: Jacke, Glück.',
    's-ss': (w, x) => {
      const ss = fromSpan(w, x) === 'ss';
      if (/nis$/.test(w)) return 'Wörter auf -nis haben am Ende nur ein s. Erst im Plural kommt ss: Zeugnis – Zeugnisse.';
      if (LONG_S[w]) return `Verlängere das Wort: ${w} – ${LONG_S[w]}. ${ss ? 'Das s klingt scharf, darum ss.' : 'Das s klingt weich, darum nur ein s.'}`;
      return ss ? 'Ein scharfes s zwischen zwei Vokalen schreibt man ss: Wasser, Strasse.' : 'Verlängere das Wort: Glas – Gläser. Klingt das s weich, schreibt man nur ein s.';
    },
    'ae-e': w => AE[w] === '-' ? merken(w, 'das ä') : AE[w] ? stem(w, AE[w], 'ä')
      : E[w] ? `«${w}» kommt von «${E[w]}», darum mit e.` : 'Geh zum Wortstamm. Hat er ein a, schreibt man ä: Hand – Hände.',
    'aeu-eu': (w, x) => AEU[w] === '-' ? merken(w, 'das äu') : AEU[w] ? stem(w, AEU[w], 'äu')
      : fromSpan(w, x) === 'eu' ? `Zu «${w}» gibt es keinen Wortstamm mit au, darum mit eu.` : 'Geh zum Wortstamm. Hat er ein au, schreibt man äu: Baum – Bäume.',
    'auslaut': (w, x) => /^ab/i.test(w) && x && x[0] === 1 && w !== 'Abend' ? 'Die Vorsilbe ab- schreibt man mit b.' : LONG[w] === '-' ? merken(w, `das ${fromSpan(w, x)}`) : `Am Ende ${x && x[1] < w.length ? 'einer Silbe ' : ''}klingen b, d und g wie p, t und k. Ein verwandtes Wort hilft: ${LONG[w] ? `${w} – ${LONG[w]}` : 'Hund – Hunde, Berg – Berge'}.`,
    'ig-lich': (w, x) => {
      const e = fromSpan(w, x);
      if (e === 'lich') return 'Die Endung -lich schreibt man immer mit ch.';
      if (e === 'isch') return 'Die Endung -isch schreibt man mit sch.';
      if (/^(Honig|Essig)$/.test(w)) return merken(w, 'das g am Ende');
      return `Verlängere das Wort: ${/ig$/.test(w) ? `${w} – ${w}e` : 'ruhig – ruhige'}. Du hörst ein g, darum -ig.`;
    },
    'v-ph': (w, x) => fromSpan(w, x) === 'ph' ? 'In manchen Fremdwörtern schreibt man ph, obwohl man f hört: merken!'
      : /^ver./i.test(w) && !/^Verb$/.test(w) ? 'Die Vorsilbe ver- schreibt man immer mit v.' : /^vor./i.test(w) ? 'Die Vorsilbe vor- schreibt man immer mit v.'
      : `Nur wenige Wörter schreibt man mit v. «${w}» gehört dazu: merken!`,
    'x-chs': (w, x) => fromSpan(w, x) === 'chs' ? 'Man hört ks, schreibt aber chs: Fuchs, sechs, wachsen. Merken!' : fromSpan(w, x) === 'x' ? 'Man hört ks, schreibt aber x: Hexe, Taxi. Merken!' : merken(w, 'diese Stelle'),
    'sp-st': () => 'Man hört schp und scht, schreibt aber sp und st.',
    'end-ent': (w, x) => w === 'Ende' ? '«Ende» schreibt man mit d, und alles, was damit zu tun hat, auch: endlich, Endspiel.' : fromSpan(w, x) === 'end' ? `In «${w}» steckt das «Ende», darum mit d.` : 'Mit d schreibt man nur, was mit «Ende» zu tun hat. Hier ist es ent mit t.',
    'ai': w => `Nur wenige Wörter schreibt man mit ai. «${w}» gehört dazu: merken!`,
    'gross-klein': w => w[0] !== w[0].toLowerCase() ? 'Nomen schreibt man gross. Probe: Passt der, die oder das davor?' : `Gross schreibt man nur Nomen. «${w}» ist hier kein Nomen, darum klein.`,
  };
  /* Reihenfolge, falls mehrere Muster betroffen sind (das Hilfreichste zuerst) */
  const ORDER = ['gross-klein', 'end-ent', 'ae-e', 'aeu-eu', 'auslaut', 'ig-lich', 'h-silbe', 'ck-tz', 's-ss', 'doppelkonsonant', 'ie', 'langes-i', 'dehnungs-h', 'doppelvokal', 'sp-st', 'v-ph', 'x-chs', 'ai'];

  /* ---------- Zu viele oder verwechselte Buchstaben, die zu keinem Muster gehören ---------- */
  function other(correct, r, learn) {
    const out = [], w = correct.toLowerCase();
    const isV = c => !!c && V.includes(c);
    for (const { c, at, known } of r.extra) {
      if (known) continue;                                     // das erklärt schon die Regel zum Muster
      const prev = w[at - 1], next = w[at];
      if ((c === 't' && next === 'z' || c === 'c' && next === 'k') && prev && !isV(prev)) out.push('Nach l, m, n und r steht nie tz und nie ck: Holz, Bank.');
      else if ((c === 't' && next === 'z') || (c === 'c' && next === 'k')) out.push(`Hier steht nur ein ${next}. tz und ck stehen nur nach einem kurzen Vokal.`);
      else if (c === 'h' && isV(prev)) out.push(`«${correct}» schreibt man ohne h. Nicht jeder lange Vokal braucht ein h.`);
      else if (c === 'e' && prev === 'i') out.push('Hier steht nur i. Ein kurzes i schreibt man ohne e.');
      else if (c.length === 1 && !isV(c) && (c === prev || c === next)) {
        const before = c === prev ? w[at - 2] : prev, after = c === prev ? next : w[at + 1];
        out.push(before && !isV(before) ? `Nach einem anderen Konsonanten wird nicht verdoppelt, darum nur ein ${c}.`
          : after && !isV(after) ? `Hier folgt schon ein anderer Konsonant, darum nur ein ${c}.`
          : learn ? `«${correct}» schreibt man nur mit einem ${c}. Das muss man sich merken.`
          : `Hier steht nur ein ${c}. Verdoppelt wird nur nach einem kurzen Vokal.`);
      } else if (c.length === 1 && isV(c) && (c === prev || c === next)) out.push(`Hier steht nur ein ${c}. Nur wenige Wörter haben aa, ee oder oo.`);
    }
    for (const { c, r: right, at, known } of r.subs) {
      if (known) continue;
      if (c === 'ä' && right === 'e') out.push('Mit ä schreibt man meistens nur, wenn der Wortstamm ein a hat. Hier steht e.');
      else if (c === 'v' && right === 'f') out.push('Hier steht f. Mit v schreibt man nur wenige Wörter.');
      else if (at + right.length === w.length && ['dt', 'bp', 'gk'].includes(c + right)) out.push(`Am Ende steht hier ${right}, nicht ${c}. Oft hilft Verlängern: alt – alte, Hund – Hunde.`);
    }
    return out;
  }

  /* Wie viel stimmt überein? Bei einem ganz anderen Wort hilft keine Regel. */
  const sound = s => s.toLowerCase().replace(/chs|cks|ks|gs/g, 'x').replace(/ph|v/g, 'f').replace(/y/g, 'i').replace(/ä/g, 'e');
  function similar(a, b) {
    a = [...sound(a)]; b = [...sound(b)];
    return A.align(a, b)[0].filter(x => x >= 0).length / Math.max(a.length, b.length) > 0.5;
  }

  function explain(typed, correct, tags) {
    if (!typed || typed === correct) return [];
    const same = sameSound(typed, correct);
    if (!same && !similar(typed, correct)) return [];
    tags = tags || [];
    const r = A.analyse(typed, correct, tags), err = new Set(r.errors), help = HELP[correct] || {};
    const has = t => tags.some(x => x.t === t);
    const caseOnly = typed.toLowerCase() === correct.toLowerCase();
    const out = [];
    const add = x => { if (x && out.length < MAX && !out.includes(x)) out.push(x); };

    if (!caseOnly) {
      if (help['*']) add(help['*']);
      else add(same);
    }
    /* «Kindd», «Fahrradd»: Das d stimmt, es ist nur doppelt. Dafür passt die Regel zum Verdoppeln. */
    const doubled = r.extra.filter(g => /^[bdg]$/.test(g.c) && g.c === correct[g.at - 1]?.toLowerCase());
    const onlyDoubled = doubled.length > 0 && !r.subs.some(g => g.known);
    if (onlyDoubled) doubled.forEach(g => { g.known = false; });
    const learn = has('fremdwort') || has('merkwort');
    for (const t of ORDER) {
      if (!err.has(t)) continue;
      if (help['*'] && !caseOnly && t !== 'gross-klein') continue;   // die Merkhilfe erklärt das Wort schon
      if (same && (!['ae-e', 'aeu-eu', 'auslaut'].includes(t) || AE[correct] === '-')) continue;   // die Bedeutung erklärt den Fehler schon
      if (t === 'auslaut' && onlyDoubled) continue;
      add(help[t] || RULE[t](correct, r.hits[t], { learn }));
    }
    if (!(help['*'] && !caseOnly)) other(correct, r, learn).forEach(add);
    if (caseOnly && !err.has('gross-klein')) add('Grossbuchstaben stehen nur am Anfang eines Worts.');
    if (!out.length && !caseOnly) {
      if (help.merkwort && err.has('merkwort')) add(help.merkwort);
      else if (err.has('fremdwort')) add('Das ist ein Fremdwort. Man schreibt es anders, als man es hört: gut einprägen!');
      else if (err.has('merkwort')) add('Hier hilft keine Regel. Dieses Wort muss man sich merken.');
    }
    return out;
  }

  const api = { explain, HELP, AE, AEU, LONG, LONG_H, LONG_S, SYLL, FAM_H, SAME };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rules = api;
})(this);
