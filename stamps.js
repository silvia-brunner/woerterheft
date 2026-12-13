/* Zeichnet die Stempel für «Mein Wörterheft» als SVG. Wann es welchen gibt, steht in rewards.js.

   Jedes Rechtschreibmuster hat seine Buchstaben, seinen Rand und seine Farbe (zusammen einmalig).
   Sterne (1–3) zeigen, wie sicher es ist. Mit Krone und goldenem Grund heisst: es sitzt.
   Die Stempel bringen ihr eigenes Papier mit und sehen darum hell und dunkel gleich aus. */
(function (root) {
  'use strict';
  const GLYPH = {
    'ie': 'ie', 'langes-i': 'i', 'dehnungs-h': 'ah', 'h-silbe': 'h', 'doppelvokal': 'ee', 'doppelkonsonant': 'll', 'ck-tz': 'ck',
    's-ss': 'ss', 'ae-e': 'ä', 'aeu-eu': 'äu', 'auslaut': 'd/t', 'ig-lich': '-ig', 'v-ph': 'v', 'x-chs': 'x', 'sp-st': 'st',
    'end-ent': 'ent-', 'ai': 'ai', 'gross-klein': 'Aa', 'homophon': 'Wa(h)l', 'fremdwort': 'Café', 'merkwort': '!',
  };
  const TAGS = Object.keys(GLYPH);
  /* Tinte und Papier */
  const INK = [['#993c1d', '#faece7'], ['#0f6e56', '#e1f5ee'], ['#534ab7', '#eeedfe'], ['#993556', '#fbeaf0'], ['#185fa5', '#e6f1fb'], ['#3b6d11', '#eaf3de'], ['#854f0b', '#fbf1e2']];
  const GOLD = '#fbdc8f';
  /* Ränder: je eine Funktion (Tinte, Papier) → SVG, Mitte bei 0/0, aussen höchstens 62 */
  const FRAMES = [
    (i, p) => `<circle r="53" fill="${p}" stroke="${i}" stroke-width="16" stroke-linecap="round" stroke-dasharray="0 16.65"/><circle r="50" fill="${p}"/>`,                       // Bögen
    (i, p) => `${[0, 30, 60].map(a => `<rect x="-43" y="-43" width="86" height="86" fill="${i}" transform="rotate(${a})"/>`).join('')}<circle r="47" fill="${p}"/>`,               // Zacken
    (i, p) => `<circle r="59" fill="${p}" stroke="${i}" stroke-width="3"/><circle r="51.5" fill="none" stroke="${i}" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="0 13.48"/>`, // Perlen
    (i, p) => `<circle r="53" fill="${p}" stroke="${i}" stroke-width="13" stroke-dasharray="5 6.1"/>`,                                                                             // Strahlen
    (i, p) => `<circle r="44" fill="${i}" stroke="${i}" stroke-width="35" stroke-linecap="round" stroke-dasharray="0 34.56"/><circle r="47" fill="${p}"/>`,                         // Blume
    (i, p) => `<rect x="-51" y="-51" width="102" height="102" fill="${p}" stroke="${i}" stroke-width="13" stroke-linecap="round" stroke-dasharray="0 17"/><rect x="-49" y="-49" width="98" height="98" fill="${p}"/>`, // Briefmarke
  ];
  const STAR = 'M0-9 2.3-3 8.6-2.8 3.6 1.2 5.3 7.3 0 3.7-5.3 7.3-3.6 1.2-8.6-2.8-2.3-3z';
  const CROWN = '<path d="M-25-44-30-70-13-57 0-74 13-57 30-70 25-44z" fill="#ef9f27" stroke="#854f0b" stroke-width="2" stroke-linejoin="round"/><g fill="#d4537e" stroke="#854f0b"><circle cx="-12" cy="-50" r="3"/><circle cy="-50" r="3"/><circle cx="12" cy="-50" r="3"/></g>';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* Schriftgrösse, bei der der Text sicher in die Breite passt */
  const fit = (t, width, max) => Math.min(max, Math.round(width / (t.length * 0.6) * 10) / 10);
  const text = (t, y, size, ink) => `<text y="${y}" text-anchor="middle" fill="${ink}" font-size="${size}" font-weight="600" font-family="Fredoka,system-ui,sans-serif">${esc(t)}</text>`;
  const wrap = (inner, label, w = 132, scale = 0.76) => `<svg viewBox="${-w / 2} -76 ${w} 140" width="${Math.round(w * scale)}" height="${Math.round(140 * scale)}" role="img" aria-label="${esc(label)}">${inner}</svg>`;
  const look = tag => { const i = TAGS.indexOf(tag); return { frame: i % FRAMES.length, ink: i % INK.length }; };

  /* Muster: stars 1–3, crown = sitzt */
  function pattern(tag, stars, crown, label) {
    if (!GLYPH[tag]) return '';
    const l = look(tag), [ink, light] = INK[l.ink], g = GLYPH[tag], n = crown ? 3 : Math.max(1, Math.min(3, stars || 1));
    const at = n === 1 ? [[0, 28]] : n === 2 ? [[-11, 27], [11, 27]] : [[-21, 23], [0, 29], [21, 23]];
    const size = fit(g, 78, 40);
    return wrap(FRAMES[l.frame](ink, crown ? GOLD : light) + `<circle r="42.5" fill="none" stroke="${ink}" stroke-width="1.5"/>` + text(g, size > 30 ? 9 : 5, size, ink)
      + at.map(([x, y]) => `<path d="${STAR}" transform="translate(${x} ${y})" fill="#ef9f27" stroke="#854f0b"/>`).join('') + (crown ? CROWN : ''),
      `${label}: ${crown ? 'sitzt, mit Krone' : `${n} von 3 Sternen`}`);
  }
  /* Wort: breite Marke, das Wort gross in der Mitte. prio = eines aus «Meine Wörter» */
  function word(w, prio) {
    const [ink, light] = prio ? ['#a32d2d', '#fcebeb'] : ['#0f6e56', '#e1f5ee'];
    return wrap(`<rect x="-85" y="-51" width="170" height="102" fill="${light}" stroke="${ink}" stroke-width="13" stroke-linecap="round" stroke-dasharray="0 17"/><rect x="-83" y="-49" width="166" height="98" fill="${light}"/><rect x="-76" y="-42" width="152" height="84" rx="6" fill="none" stroke="${ink}" stroke-width="1.5"/>`
      + text(w, 4, fit(w, 140, 32), ink) + `<path d="M-9 24-2 31 11 17" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`, `${w}: ${prio ? 'geschafft' : 'sitzt'}`, 198, 0.67);
  }
  /* Wochenziel: die Anzahl Tage */
  function week(days) {
    const n = parseInt(days, 10) || 1, ink = '#534ab7', light = '#eeedfe';
    return wrap(FRAMES[4](ink, light) + `<circle r="42.5" fill="none" stroke="${ink}" stroke-width="1.5"/>` + text(String(n), 8, 42, ink) + text(n === 1 ? 'Tag' : 'Tage', 27, 16, ink), `Wochenziel: ${n} ${n === 1 ? 'Tag' : 'Tage'}`);
  }

  const api = { pattern, word, week, look, TAGS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Stamps = api;
})(typeof self !== 'undefined' ? self : this);
