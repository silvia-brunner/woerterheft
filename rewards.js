/* Belohnungen für «Mein Wörterheft» (Issue #7)

   Grundsätze (siehe Issue): belohnt wird Können und Fortschritt, nicht die Menge.
   Nichts, was einmal verdient ist, wird wieder weggenommen. Ein ausgelassener Tag kostet nichts.

   Stempel (k = Art):
     day    – an einem Tag geübt (höchstens einer pro Tag)
     word   – ein Wort sitzt jetzt (kommt in die Sammlung)
     prio   – ein Prioritätswort der Eltern ist geschafft
     week   – Wochenziel erreicht (höchstens einer pro Woche)
     better – ein Muster, das Mühe gemacht hat, ist deutlich besser geworden
     badge  – Abzeichen: ein Muster sitzt zuverlässig
   Läuft im Browser (window.Rewards) und in Node (Tests: node tests/rewards.test.js). */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const BADGE_N = 8, BADGE_RATE = 0.15;        // Abzeichen: mindestens 8 Versuche, geschätzte Fehlerquote unter 15 %
  const BETTER_FROM = 0.4, BETTER_TO = 0.25;   // «besser»: war mal ≥ 40 %, jetzt ≤ 25 % (mindestens 6 Versuche)

  const pad = n => String(n).padStart(2, '0');
  /* Datum in lokaler Zeit, JJJJ-MM-TT */
  const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  /* Montag der Woche (Schweiz: Woche beginnt am Montag) */
  const weekStart = ts => { const d = new Date(ts); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d.getTime()); };

  function init(rw) {
    rw = rw && typeof rw === 'object' ? rw : {};
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    return {
      stamps: Array.isArray(rw.stamps) ? rw.stamps.filter(s => s && s.k).map(s => ({ k: String(s.k), t: String(s.t || ''), d: String(s.d || ''), at: +s.at || 0 })) : [],
      coll: obj(rw.coll), badges: obj(rw.badges), better: obj(rw.better), worst: obj(rw.worst), weeks: obj(rw.weeks),
      days: Array.isArray(rw.days) ? rw.days.map(String) : [],
      goal: [1, 2, 3, 4, 5, 6, 7].includes(rw.goal) ? rw.goal : 3,
      seenParent: +rw.seenParent || 0,
      reward: { n: +(rw.reward && rw.reward.n) || 0, text: String((rw.reward && rw.reward.text) || ''), from: +(rw.reward && rw.reward.from) || 0 },
    };
  }

  function stamp(rw, k, t, d, now) { const s = { k, t, d: d || '', at: now }; rw.stamps.push(s); return s; }

  /* Nach dem ersten Versuch eines Worts */
  function onAnswer(rw, { w, now, mature, prioDone }) {
    const out = [];
    if (mature && !rw.coll[w]) { rw.coll[w] = now; out.push(stamp(rw, 'word', 'Sitzt!', w, now)); }
    if (prioDone) out.push(stamp(rw, 'prio', 'Geschafft!', w, now));
    return out;
  }

  /* Fortschritt beim Wochenziel: welche Tage dieser Woche (Mo–So) wurde geübt? */
  function weekProgress(rw, now) {
    const ws = weekStart(now), base = new Date(ws + 'T12:00:00').getTime();
    const days = Array.from({ length: 7 }, (_, i) => rw.days.includes(dayKey(base + i * DAY)));
    return { start: ws, days, done: days.filter(Boolean).length, goal: rw.goal, reached: !!rw.weeks[ws] };
  }

  /* Am Ende einer Runde. stats/rate/label kommen aus analyse.js */
  function onRoundEnd(rw, { now, stats, rate, label }) {
    const out = [], today = dayKey(now);
    if (!rw.days.includes(today)) { rw.days.push(today); rw.days = rw.days.slice(-120); out.push(stamp(rw, 'day', 'Geübt!', '', now)); }
    const wp = weekProgress(rw, now);
    if (wp.done >= rw.goal && !rw.weeks[wp.start]) { rw.weeks[wp.start] = now; out.push(stamp(rw, 'week', 'Wochenziel!', `${wp.done} Tage`, now)); }
    for (const [t, s] of Object.entries(stats || {})) {
      if (t === 'other' || !s || s.n < 3) continue;
      const r = rate(s);
      rw.worst[t] = Math.max(rw.worst[t] || 0, r);
      if (!rw.better[t] && s.n >= 6 && rw.worst[t] >= BETTER_FROM && r <= BETTER_TO) { rw.better[t] = now; out.push(stamp(rw, 'better', 'Besser!', label(t), now)); }
      if (!rw.badges[t] && s.n >= BADGE_N && r < BADGE_RATE) { rw.badges[t] = now; out.push(stamp(rw, 'badge', 'Profi!', label(t), now)); }
    }
    return out;
  }

  /* Belohnung der Eltern: «Für n Stempel gibt es …» */
  function rewardProgress(rw) {
    const r = rw.reward;
    if (!r.n || !r.text) return null;
    const have = Math.max(0, rw.stamps.length - r.from);
    return { have: Math.min(have, r.n), need: r.n, left: Math.max(0, r.n - have), reached: have >= r.n, text: r.text };
  }
  function claimReward(rw) { rw.reward.from = rw.stamps.length; }

  const api = { init, onAnswer, onRoundEnd, weekProgress, rewardProgress, claimReward, dayKey, weekStart, BADGE_N, BADGE_RATE };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rewards = api;
})(this);
