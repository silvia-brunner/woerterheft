/* Sprachausgabe für «Mein Wörterheft» (Issue #19)

   Auf Android verschluckt die Sprachausgabe manchmal eine Ansage oder bleibt ganz hängen, vor allem wenn
   speak() direkt auf cancel() folgt. Darum:
   - abgebrochen wird nur, wenn wirklich noch etwas läuft, und danach folgt eine kurze Pause
   - die Ansagen bleiben referenziert (sonst räumt der Browser sie mitten im Sprechen weg)
   - beginnt eine Ansage nicht innert START_MS, wird neu angesetzt, höchstens TRIES-mal
   - bleibt es stumm, meldet onSilent das der App; sobald wieder etwas zu hören ist, kommt onStart
   Läuft im Browser (window.Speech) und in Node (Tests: node tests/speech.test.js). */
(function (root) {
  'use strict';
  const START_MS = 3000;     // so lange darf es dauern, bis eine Ansage beginnt
  const GAP_MS = 150;        // Pause zwischen cancel() und speak()
  const RETRY_MS = 500;      // Pause vor dem nächsten Versuch
  const TRIES = 3;

  /* synth: speechSynthesis · make(text): neue SpeechSynthesisUtterance · isHidden(): App im Hintergrund?
     later/clear: setTimeout/clearTimeout (für Tests austauschbar) */
  function create({ synth, make, onStart, onSilent, isHidden = () => false, later = (f, ms) => setTimeout(f, ms), clear = t => clearTimeout(t) }) {
    let run = 0, timer = null, keep = [], heard = false;

    function stop() {
      run++; clear(timer); timer = null; keep = [];
      const busy = synth.speaking || synth.pending;
      if (busy || synth.paused) synth.cancel();
      return busy;
    }

    function say(texts) {
      const busy = stop(), id = run;
      texts = texts.filter(Boolean);
      heard = false;
      if (!texts.length) return;
      // Läuft nichts, sofort sprechen: iOS verlangt das direkt beim Antippen.
      if (busy) timer = later(() => attempt(id, texts, 1), GAP_MS);
      else attempt(id, texts, 1);
    }

    function attempt(id, texts, n) {
      if (id !== run) return;
      let over = false;                      // dieser Versuch ist entschieden (gehört oder gescheitert)
      const started = () => {
        if (over || id !== run) return;
        over = true; heard = true; clear(timer); timer = null;
        if (onStart) onStart();
      };
      const failed = () => {
        if (over || id !== run) return;
        over = true; clear(timer); timer = null;
        synth.cancel();
        if (isHidden()) return;              // Bildschirm aus oder andere App: nicht weiter versuchen
        if (n < TRIES) timer = later(() => attempt(id, texts, n + 1), RETRY_MS);
        else if (onSilent) onSilent();
      };
      if (synth.paused) synth.resume();
      keep = texts.map(t => {
        const u = make(t);
        u.onstart = u.onend = started;
        u.onerror = failed;
        return u;
      });
      timer = later(failed, START_MS);
      keep.forEach(u => synth.speak(u));
    }

    return { say, stop, heard: () => heard };
  }

  const api = { create, START_MS, GAP_MS, RETRY_MS, TRIES };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Speech = api;
})(this);
