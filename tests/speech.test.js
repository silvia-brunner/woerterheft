/* Tests für speech.js
   Node:    node tests/speech.test.js
   Browser: tests/index.html öffnen */
(function (root) {
  'use strict';
  const S = typeof module === 'object' ? require('../speech.js') : root.Speech;
  const results = [];
  const ok = (name, cond, info) => results.push({ name, ok: !!cond, msg: cond ? '' : 'nicht erfüllt' + (info !== undefined ? ': ' + JSON.stringify(info) : '') });

  /* Nachgebaute Sprachausgabe mit eigener Uhr. drop: so viele Ansagen gehen verloren (bleiben hängen). */
  function setup({ drop = 0, hidden = false } = {}) {
    let now = 0, jobs = [], nr = 0;
    const log = [], ev = { start: 0, silent: 0 };
    const later = (f, ms) => { jobs.push({ id: ++nr, at: now + ms, f }); return nr; };
    const clear = id => { jobs = jobs.filter(j => j.id !== id); };
    const tick = ms => {
      const end = now + ms;
      for (;;) {
        const j = jobs.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!j) break;
        jobs = jobs.filter(x => x !== j); now = j.at; j.f();
      }
      now = end;
    };
    const synth = {
      speaking: false, pending: false, paused: false, current: null,
      speak(u) { log.push(`${now}:${u.text}`); this.speaking = true; if (drop > 0) { drop--; return; } this.current = this.current || u; later(() => { if (this.current === u && u.onstart) u.onstart(); }, 50); },
      cancel() { log.push(`${now}:cancel`); this.speaking = false; const u = this.current; this.current = null; if (u && u.onerror) u.onerror({ error: 'interrupted' }); },
      resume() { this.paused = false; log.push(`${now}:resume`); },
    };
    const sp = S.create({ synth, make: text => ({ text }), onStart: () => ev.start++, onSilent: () => ev.silent++, isHidden: () => hidden, later, clear });
    return { sp, synth, log, ev, tick };
  }

  let t = setup();
  t.sp.say(['Haus']);
  ok('nichts läuft → sofort sprechen, ohne cancel', t.log.join() === '0:Haus', t.log);
  ok('vor dem Beginn noch nicht gehört', !t.sp.heard());
  t.tick(10000);
  ok('Ansage begonnen → gehört, keine Wiederholung', t.sp.heard() && t.ev.start === 1 && t.ev.silent === 0 && t.log.length === 1, t.log);

  t.sp.say(['Baum']);
  ok('es läuft noch etwas → zuerst nur abbrechen', t.log[t.log.length - 1] === '10000:cancel', t.log);
  t.tick(S.GAP_MS);
  ok('… und nach der Pause sprechen', t.log[t.log.length - 1] === `${10000 + S.GAP_MS}:Baum`, t.log);

  t = setup();
  t.sp.say(['das', '', 'Das ist ein Satz.', 'das']);
  ok('leere Teile fallen weg', t.log.length === 3, t.log);

  t = setup({ drop: 1 });
  t.sp.say(['Haus']); t.tick(20000);
  ok('verschluckte Ansage → zweiter Versuch gelingt', t.log.filter(x => x.endsWith('Haus')).length === 2 && t.ev.start === 1 && t.ev.silent === 0, t.log);

  t = setup({ drop: 99 });
  t.sp.say(['Haus']); t.tick(60000);
  ok('bleibt stumm → nach allen Versuchen genau eine Meldung', t.log.filter(x => x.endsWith('Haus')).length === S.TRIES && t.ev.silent === 1 && !t.sp.heard(), t.log);

  t = setup({ drop: S.TRIES });
  t.sp.say(['Haus']); t.tick(60000); t.sp.say(['Haus']); t.tick(1000);
  ok('nach der Meldung erneut antippen → wieder gehört', t.ev.silent === 1 && t.ev.start === 1 && t.sp.heard(), t.ev);

  t = setup();
  t.sp.say(['eins']); t.tick(10); t.sp.say(['zwei']); t.tick(10); t.sp.say(['drei']); t.tick(60000);
  ok('rasch dreimal antippen → nur die letzte Ansage, keine alten Versuche', t.log.filter(x => /drei$/.test(x)).length === 1 && !t.log.some(x => /zwei$/.test(x)) && t.ev.silent === 0, t.log);

  t = setup({ drop: 99 });
  t.sp.say(['Haus']); t.sp.stop(); t.tick(60000);
  ok('stop() beendet auch die Wiederholungen', t.log.filter(x => x.endsWith('Haus')).length === 1 && t.ev.silent === 0, t.log);

  t = setup({ drop: 99, hidden: true });
  t.sp.say(['Haus']); t.tick(60000);
  ok('App im Hintergrund → keine Meldung', t.ev.silent === 0 && t.log.filter(x => x.endsWith('Haus')).length === 1, t.log);

  t = setup(); t.synth.paused = true;
  t.sp.say(['Haus']); t.tick(1000);
  ok('angehaltene Sprachausgabe wird fortgesetzt', t.log.some(x => x.endsWith('resume')) && t.sp.heard(), t.log);

  const failed = results.filter(r => !r.ok);
  if (typeof module === 'object') {
    for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' – ' + r.msg}`);
    console.log(`\n${results.length - failed.length}/${results.length} Tests bestanden`);
    process.exitCode = failed.length ? 1 : 0;
  } else root.TEST_RESULTS = (root.TEST_RESULTS || []).concat(results.map(r => ({ ...r, name: 'Sprachausgabe: ' + r.name })));
})(this);
