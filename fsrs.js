/* Wiederholungsplan nach FSRS-4.5 (Free Spaced Repetition Scheduler) für «Mein Wörterheft» (Issue #3)

   FSRS schätzt für jedes Wort zwei Werte:
   - Stabilität S (Tage): nach S Tagen liegt die Wahrscheinlichkeit, das Wort noch richtig zu schreiben, bei 90 %
   - Schwierigkeit D (1–10): wie schwer sich das Wort merken lässt
   Daraus folgt, wann das Wort wieder drankommen soll. Formeln und Standardparameter nach
   https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm (FSRS-4.5).

   Bewertung eines Diktats: 1 = falsch, 2 = richtig mit Mühe (langsam angehört / oft wiederholt), 3 = richtig.
   Läuft im Browser (window.FSRS) und in Node (Tests: node tests/fsrs.test.js). */
(function (root) {
  'use strict';
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const DECAY = -0.5, FACTOR = 19 / 81;      // so dass R(S, S) = 0.9
  const DAY = 86400000;
  const RETENTION = 0.9;                     // Ziel: 90 % der fälligen Wörter sitzen noch
  const MAX_DAYS = 90;                      // auch sichere Wörter kommen spätestens nach 3 Monaten wieder
  const MATURE = 21;                         // «sitzt» ab 21 Tagen Stabilität …
  const RUN_DAYS = 3;                        // … und an 3 verschiedenen Tagen in Folge auf Anhieb richtig (#20)
  const AGAIN = 1, HARD = 2, GOOD = 3;

  const clampD = d => Math.min(10, Math.max(1, d));
  const initS = g => W[g - 1];
  const initD = g => clampD(W[4] - (g - 3) * W[5]);

  /* Wahrscheinlichkeit, ein Wort nach t Tagen noch richtig zu schreiben */
  const retrievability = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);

  /* Abstand in Tagen bis zur nächsten Wiederholung */
  function interval(s, r = RETENTION) {
    const days = s / FACTOR * (Math.pow(r, 1 / DECAY) - 1);
    return Math.min(MAX_DAYS, Math.max(1, Math.round(days)));
  }

  function nextD(d, g) {
    const d1 = d - W[6] * (g - 3);
    return clampD(W[7] * W[4] + (1 - W[7]) * d1);       // leichte Rückkehr zum Mittelwert
  }
  function recallS(d, s, r, g) {
    const hard = g === HARD ? W[15] : 1;
    return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard);
  }
  function forgetS(d, s, r) {
    return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
  }

  /* Neuer Zustand eines Worts nach einer Bewertung.
     card: {s, d, last, due} oder null (neu) · now: Zeit in ms */
  function review(card, g, now) {
    let s, d;
    if (!card || !card.s) { s = initS(g); d = initD(g); }
    else {
      const t = Math.max(0, (now - card.last) / DAY);
      const r = retrievability(t, card.s);
      d = nextD(card.d, g);
      s = g === AGAIN ? forgetS(card.d, card.s, r) : recallS(card.d, card.s, r, g);
    }
    s = Math.max(0.1, s);
    // Falsch geschriebene Wörter kommen schon am nächsten Tag wieder dran
    const days = g === AGAIN ? 1 : interval(s);
    return { s: +s.toFixed(4), d: +d.toFixed(4), last: now, due: now + days * DAY };
  }

  /* Wahrscheinlichkeit, das Wort jetzt noch richtig zu schreiben (1 = sicher) */
  function recall(card, now) {
    if (!card || !card.s) return 0;
    return retrievability(Math.max(0, (now - card.last) / DAY), card.s);
  }
  const isDue = (card, now) => !!card && !!card.s && card.due <= now;
  const isStable = card => !!card && card.s >= MATURE;
  /* «Sitzt»: Die Stabilität allein genügt nicht, sonst reichen zwei richtige Antworten mit einer Woche Abstand. */
  const isMature = card => isStable(card) && (card.run || 0) >= RUN_DAYS;

  /* Zählt in card.run, an wie vielen verschiedenen Übungstagen in Folge das Wort auf Anhieb richtig war.
     day = Datum (JJJJ-MM-TT), card.day = letzter gezählter Tag. Ein Fehler beginnt von vorne. */
  function countDay(card, ok, day) {
    if (!ok) { card.run = 0; card.day = ''; }
    else if (card.day !== day) { card.run = (card.run || 0) + 1; card.day = day; }
    return card;
  }
  /* Daten von früher ohne Zähler: Was schon in der Sammlung ist, sitzt weiterhin. Alles andere beginnt bei 0. */
  function initRun(card, collected) {
    if (card.run == null) card.run = collected && isStable(card) ? RUN_DAYS : 0;
    return card;
  }
  /* 0–4 Punkte für die Anzeige (1, 4, 10 Tage Stabilität; der vierte, wenn das Wort sitzt) */
  const pips = card => !card || !card.s ? 0 : [1, 4, 10].filter(x => card.s >= x).length + (isMature(card) ? 1 : 0);

  /* Übernahme aus dem alten Zähler (lvl 0–4 = richtig in Folge) */
  function fromLevel(p) {
    if (!p || !(p.ok + p.bad > 0)) return null;
    const s = [0.4, 2, 5, 10, 21][Math.min(4, Math.max(0, p.lvl | 0))];
    const d = p.lvl > 0 ? 5 : 7;
    const last = p.last || 0;
    return { s, d, last, due: last + interval(s) * DAY };
  }

  const api = { review, recall, isDue, isStable, isMature, countDay, initRun, RUN_DAYS, pips, interval, MAX_DAYS, retrievability, fromLevel, AGAIN, HARD, GOOD, DAY, MATURE, RETENTION };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FSRS = api;
})(this);
