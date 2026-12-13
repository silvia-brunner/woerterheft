/* Belohnungen für «Mein Wörterheft» (Issue #7)

   Grundsätze (siehe Issue): belohnt wird Können und Fortschritt, nicht die Menge.
   Nichts, was einmal verdient ist, wird wieder weggenommen. Ein ausgelassener Tag kostet nichts.

   Stempel (k = Art):
     day    – an einem Tag geübt (höchstens einer pro Tag). Er zeigt das Muster, das an dem Tag am besten ging
     word   – ein Wort sitzt jetzt (kommt in die Sammlung)
     prio   – ein Prioritätswort der Eltern ist geschafft
     week   – Wochenziel erreicht (höchstens einer pro Woche)
     star   – ein Muster hat einen Stern mehr (zwei oder drei)
     badge  – Krone: ein Muster sitzt zuverlässig, an CROWN_DAYS verschiedenen Tagen
     better – nur noch aus früheren Versionen
   Zu jedem Stempel mit Muster gehören m (Muster) und n (Sterne). Gezeichnet wird in stamps.js.
   Läuft im Browser (window.Rewards) und in Node (Tests: node tests/rewards.test.js). */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const CROWN_N = 8, CROWN_RATE = 0.15, CROWN_DAYS = 3;   // Krone: mindestens 8 Versuche und Fehlerquote unter 15 %, an 3 Tagen
  const THREE_N = 6, THREE_RATE = 0.2;                    // drei Sterne: meistens richtig
  const TWO_N = 4, TWO_RATE = 0.35;                       // zwei Sterne: oft richtig

  const pad = n => String(n).padStart(2, '0');
  /* Datum in lokaler Zeit, JJJJ-MM-TT */
  const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  /* Montag der Woche (Schweiz: Woche beginnt am Montag) */
  const weekStart = ts => { const d = new Date(ts); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d.getTime()); };

  /* Sterne nach dem aktuellen Stand (0 = noch nie geübt) */
  const level = (s, rate) => !s || !s.n ? 0 : s.n >= THREE_N && rate(s) <= THREE_RATE ? 3 : s.n >= TWO_N && rate(s) <= TWO_RATE ? 2 : 1;

  /* stats und rate braucht es nur beim Umstieg: Wer schon geübt hat, bekommt seine Sterne ohne Stempel. */
  function init(rw, stats, rate) {
    rw = rw && typeof rw === 'object' ? rw : {};
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    const badges = obj(rw.badges), stars = obj(rw.stars);
    if (!rw.stars) {
      if (rate) for (const [t, s] of Object.entries(stats || {})) { const n = t === 'other' ? 0 : level(s, rate); if (n) stars[t] = n; }
      for (const t of Object.keys(badges)) stars[t] = 3;
    }
    return {
      stamps: Array.isArray(rw.stamps) ? rw.stamps.filter(s => s && s.k).map(s => ({ k: String(s.k), t: String(s.t || ''), d: String(s.d || ''), at: +s.at || 0, ...(s.m ? { m: String(s.m), n: +s.n || 1 } : {}) })) : [],
      coll: obj(rw.coll), badges, stars, sure: obj(rw.sure), weeks: obj(rw.weeks),
      days: Array.isArray(rw.days) ? rw.days.map(String) : [],
      goal: [1, 2, 3, 4, 5, 6, 7].includes(rw.goal) ? rw.goal : 3,
      seenParent: +rw.seenParent || 0,
      reward: { n: +(rw.reward && rw.reward.n) || 0, text: String((rw.reward && rw.reward.text) || ''), from: +(rw.reward && rw.reward.from) || 0 },
    };
  }

  function stamp(rw, k, t, d, now, m) { const s = { k, t, d: d || '', at: now, ...(m ? { m, n: rw.stars[m] || 1 } : {}) }; rw.stamps.push(s); return s; }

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

  /* Das Muster des Tages: Was ging in dieser Runde am besten? Bei Gleichstand nicht dasselbe wie beim letzten Mal. */
  function bestOf(rw, round, skip) {
    const last = [...rw.stamps].reverse().find(s => s.k === 'day')?.m;
    const all = Object.entries(round).filter(([t]) => t !== 'other');
    const rest = all.filter(([t]) => !skip.includes(t));
    const share = r => r.ok / (r.ok + r.bad);
    return (rest.length ? rest : all).sort(([t, x], [u, y]) => share(y) - share(x) || (t === last) - (u === last) || y.ok - x.ok)[0]?.[0];
  }

  /* Am Ende einer Runde. stats/rate/label kommen aus analyse.js.
     round: erste Versuche dieser Runde pro Muster, { muster: { ok, bad } } */
  function onRoundEnd(rw, { now, stats = {}, rate, label, round = {} }) {
    const out = [], up = [], today = dayKey(now);
    for (const t of Object.keys(round)) {
      const s = stats[t];
      if (t === 'other' || !s) continue;
      const n = level(s, rate), before = rw.stars[t] || 0;
      if (n > before) rw.stars[t] = n;                       // Sterne werden nie weniger
      if (!rw.badges[t] && s.n >= CROWN_N && rate(s) < CROWN_RATE) {
        const days = Array.isArray(rw.sure[t]) ? rw.sure[t] : [];
        if (!days.includes(today)) days.push(today);
        rw.sure[t] = days;
        if (days.length >= CROWN_DAYS) { rw.badges[t] = now; delete rw.sure[t]; up.push(['badge', 'Sitzt!', t]); continue; }
      }
      if (n > before && n > 1) up.push(['star', 'Neuer Stern!', t]);
    }
    if (!rw.days.includes(today)) {
      rw.days.push(today); rw.days = rw.days.slice(-120);
      const best = bestOf(rw, round, up.map(x => x[2]));
      out.push(stamp(rw, 'day', 'Geübt!', best ? label(best) : '', now, best));
    }
    const wp = weekProgress(rw, now);
    if (wp.done >= rw.goal && !rw.weeks[wp.start]) { rw.weeks[wp.start] = now; out.push(stamp(rw, 'week', 'Wochenziel!', `${wp.done} Tage`, now)); }
    for (const [k, t, m] of up) out.push(stamp(rw, k, t, label(m), now, m));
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

  const api = { init, onAnswer, onRoundEnd, weekProgress, rewardProgress, claimReward, dayKey, weekStart, level, CROWN_DAYS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rewards = api;
})(this);
