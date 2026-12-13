# Handoff: Mein Wörterheft

Stand: 29.11.2026, `main` bei `5fd8a1d`, online als Version `5fd8a1d`.

## Worum es geht

Eine PWA zum Üben von Diktatwörtern für ein 11-jähriges Kind (5./6. Klasse, Schweiz). Die App liest ein Wort vor, das Kind schreibt es, die App vergleicht. Sie wählt die Wörter adaptiv aus und zeigt den Eltern, wo es hakt.

- **Live:** https://silvia-brunner.github.io/woerterheft/
- **Repo:** https://github.com/silvia-brunner/woerterheft (öffentlich)
- **Lokal:** `/Users/silvia/checkouts/woerterheft`. Der Ordner hiess früher `diktator`.

## Arbeitsweise mit Silvia

- Sie schreibt meist **Deutsch**, Antworten auf Deutsch (Schweizer Schreibweise, **kein ß**). Issues sind auf Englisch geschrieben, PRs und Commits auf Deutsch.
- Ablauf pro Issue: Branch → umsetzen → im Browser testen → **fragen**, dann committen und PR öffnen → auf Wunsch **Auto-fix** einschalten → nach grüner CI **auf Wunsch mergen** → Veröffentlichung prüfen (Version online, Issue geschlossen).
- Committen, PR öffnen und mergen **nur nach ihrer Zustimmung**. Bisher hat sie jeweils «Ja, PR öffnen», «Ja, Auto-fix an» und «Ja, dann mergen» gewählt.
- Git-Identität im Repo: `Silvia` mit ihrer Gmail-Adresse (lokal gesetzt, von ihr so gewünscht). Commits enden mit `Co-Authored-By: Claude …`, PRs mit «🤖 Generated with Claude Code».
- `gh` ist installiert und als `silvia-brunner` angemeldet.

## Aufbau

Kein Build-Schritt, kein Framework. Alles statische Dateien.

| Datei | Inhalt |
|---|---|
| `index.html` | Die ganze App: HTML, CSS und das Haupt-Script in einem `{ … }`-Block (~850 Zeilen) |
| `analyse.js` | Fehleranalyse: Muster in Wörtern erkennen (`tagWord`), Fehler Mustern zuordnen (`analyse`), Statistik (`Stats`) |
| `rules.js` | Regeln nach einem Fehler: `explain(geschrieben, richtig, muster)` gibt 0–2 kurze Erklärungen zum tatsächlichen Fehler |
| `fsrs.js` | Wiederholungsplan nach FSRS-4.5 (Standardparameter, Ziel 90 %, max. 90 Tage, «sitzt» ab S ≥ 21 Tage **und** an 3 verschiedenen Tagen in Folge auf Anhieb richtig) |
| `rewards.js` | Stempel, Sterne und Kronen pro Muster, Sammlung, Wochenziel (Mo–So), Belohnung der Eltern |
| `stamps.js` | Zeichnet die Stempel (SVG): Buchstaben, Rand und Farbe pro Muster. Ein neues Muster braucht hier einen Eintrag in `GLYPH` |
| `doodle.js` | Kritzeleien (Musterecke, Ranke) auf der Startseite und am Ende der Runde, jeden Tag anders, nie beim Schreiben |
| `speech.js` | Sprachausgabe: erkennt verschluckte Ansagen, versucht es neu und meldet, wenn es stumm bleibt. Falsch betonte Wörter: `SAY_AS` in `index.html` |
| `backup.js` | Sicherung als Datei: Inhalt prüfen, nach jeder Runde in einen gewählten Ordner schreiben, alte Dateien löschen |
| `sw.js` | Service Worker: Seite und `*.json` zuerst aus dem Netz (4 s), sonst Cache; Rest aus dem Cache; Update wartet auf `SKIP_WAITING` |
| `words/de-ch.txt` | **Quelle** der eingebauten Wortliste (672 Wörter): `Wort \| Stufe \| Muster \| Satz`, jedes Wort braucht einen Satz |
| `words/de-ch.json` | Daraus erzeugt (`python3 tools/build_words.py`), **nie von Hand bearbeiten** |
| `tools/build_words.py` | Muster-Positionen finden, Liste prüfen, JSON schreiben; `--check` für den Build |
| `tools/build.sh` | Baut `_site/`, bettet die Scripts in `index.html` ein und setzt die Version (Commit-Hash) in `index.html` und `sw.js` ein |
| `tools/make_icons.py` | Erzeugt die PNG-Icons ohne Zusatzbibliotheken |
| `tests/*.test.js` | Tests (Node und Browser), `tests/index.html` führt alle im Browser aus |
| `.github/workflows/tests.yml` | Bei jedem PR: Tests und Build |
| `.github/workflows/pages.yml` | Bei Push auf `main`: Tests → Build → GitHub Pages (Pages ist auf «GitHub Actions» umgestellt) |
| `woerterheft.html` | Die ursprüngliche Einzeldatei vor der PWA. Wird nicht veröffentlicht. Kann wohl weg, Silvia fragen. |

**Neue Scripts** in `index.html` mit `<script src="…">` einbinden; `tools/build.sh` bettet sie beim Veröffentlichen in die Seite ein (sonst mischt der Service Worker nach einem Update neue Seite und alte Scripts). Andere neue Dateien an zwei Stellen eintragen: `tools/build.sh` (`cp`) und `sw.js` (`FILES`). Tests in beide Workflows und `tests/index.html`.

## Datenmodell (localStorage `woerterheft-v2`)

```
{ v:2, prio:[{w,s,note,added,streak,okDay,done,rest}],  // «Meine Wörter»: «Jetzt üben», ausser done (geschafft) oder rest (Vorrat)
  prog:{ Wort:{ok,bad,last,wrongs?,s,d,due,run,day} },  // s/d/due = FSRS, run/day = richtige Tage in Folge
  stats:{ muster:{a,b,n,err,ex} },                  // analyse.js
  rw:{stamps,coll,stars,badges,sure,weeks,days,goal,seenParent,reward},   // stars: 1–3 pro Muster, badges: Kronen, sure: sichere Tage bis zur Krone
  level:1|2|3|null, offTags, offWords, per, ema,
  rate, voice, kbd, guard, open }                   // diese Zeile: pro Gerät, nicht in der Sicherung; open = offene Abschnitte im Elternbereich
```

- `woerterheft-runde` ist die laufende Runde (`ses`), nach jedem Schritt gespeichert. Nur auf diesem Gerät, nicht in der Sicherung.
- `woerterheft-v1` (altes Format) wird beim Laden übernommen (`fromV1`) und bleibt als Rückfall liegen.
- Alter Zähler `lvl` → FSRS über `F.fromLevel` (in `cleanProg`).
- Die Sicherung (Elternbereich → Sicherung) enthält alles ausser den gerätebezogenen Werten, dazu `at` (Zeitpunkt), und liest auch v1. Der gewählte Ordner liegt in IndexedDB (`woerterheft`/`kv`), der Zeitpunkt der letzten Sicherung in `woerterheft-sicherung`. Den Zugriff auf den Ordner bestätigt man höchstens einmal pro Start, bei «Los geht’s».
- **Nichts Verdientes wegnehmen:** «Fortschritt zurücksetzen» löscht `prog`, `stats` und die Prio-Zähler, behält aber `prio` und `rw`.
- Bis #25 gab es zwei Listen (`own` und `prio`, dazu `mode`). `takeOwn` legt `own` beim Laden und aus alten Sicherungen in den Vorrat.

## Ablauf einer Runde (`newSession`)

1. Alle Wörter unter «Jetzt üben» zuerst, auch wenn die Runde dadurch länger wird
2. Fällige Wiederholungen (tiefste Abrufwahrscheinlichkeit zuerst), mit Platz für 2–4 neue
3. Neue Wörter, gewichtet: Wörter aus dem Vorrat ×4, schwache Muster bis ×4, Stufe je nach Trefferquote `ema`
4. Auffüllen mit den unsichersten Wörtern, dann `interleave` (nicht zweimal dasselbe Hauptmuster)

Falsche Wörter kommen am Schluss nochmals, höchstens zweimal (`REPEATS`). Die Zahl der Punkte oben bleibt gleich: halb voll = noch zu verbessern, voll = verbessert (`ses.fixed`). Ist ein Wort auch beim dritten Mal falsch, bleibt der Punkt gelb (`ses.stay`).

Bewertung beim ersten Versuch: falsch → Again, richtig mit «Langsam» oder ≥ 2× nochmals angehört → Hard, sonst Good.

## Testen

- **Node ist lokal nicht installiert.** Die Tests laufen lokal im Browser (`tests/index.html`), unter Node erst in der CI. Stand: 206/206 grün (37 Analyse, 53 Regeln, 31 FSRS, 42 Belohnungen, 13 Sprachausgabe, 30 Sicherung).
- **Lokaler Server:** Das Vorschau-Werkzeug (`preview_start` mit `.claude/launch.json`) sucht seit der Umbenennung noch im alten Ordner `diktator`. Darum diesen Server starten:
  ```bash
  cd /Users/silvia/checkouts/woerterheft && python3 -m http.server 8002
  ```
  Dann `http://localhost:8002/` per URL im Browser-Pane öffnen. In so geöffneten Tabs liess sich **kein Service Worker registrieren**, Offline und Updates daher nur über GitHub Pages oder ein frisches `preview_start` testen.
- Bewährte Testtricks im Browser:
  - `speechSynthesis.speak` überschreiben, um das diktierte Wort mitzulesen
  - Tippen über `keydown`-Events (funktioniert auch mit der eigenen Tastatur)
  - Die eigene Tastatur reagiert auf `pointerdown` (nur «Prüfen» auf `pointerup`). Schnelles Tippen lässt sich mit `PointerEvent` und mehreren `pointerId` nachstellen.
  - Tage simulieren durch Verschieben von `last`/`due`/`okDay` in localStorage
  - Testdaten danach mit `localStorage.clear()` entfernen
- Handygrösse: `resize_window` mit `mobile` (aktiviert `pointer: coarse` und damit die eigene Tastatur).

## Stand der Issues

- Erledigt: #2 Fehleranalyse, #3 FSRS, #4 Liste in der Übung, #5 Prioritätswörter und Elternbereich, #6 Updates, #7 Belohnungen, #9 eigene Tastatur.
- Seither erledigt: #1 und #18–#33 (siehe GitHub). Dazu #25 eine Wortliste, #36 einklappbarer Elternbereich und #38 Sicherung als Datei.

## Noch nicht geprüft / bekannte Grenzen

- **Auf echten Geräten kaum getestet:** eigene Tastatur, Updates auf iOS-Home-Bildschirm, Offline, Teilen-Menü, Übernahme der Daten v1 → v2 auf ihrem Gerät. Das ist der wichtigste offene Punkt.
- iOS-Home-Bildschirm-Apps haben einen eigenen Speicher, und Links öffnen in Safari. Der Prioritäts-Link muss dort im Elternbereich eingefügt werden (ist so gebaut und erklärt).
- Regeln nach einem Fehler (`rules.js`): höchstens zwei, Merkhilfen und verwandte Wörter sind von Hand eingetragen. Neue Wörter in der Liste mit ä, äu, h am Silbenende oder b/d/g am Ende brauchen dort einen Eintrag, sonst schlägt `tests/rules.test.js` fehl.
- Die Muster-Regeln stehen doppelt: in `tools/build_words.py` (Python) und `analyse.js` (`AUTO`, JS). Änderungen an beiden Stellen nachziehen.
- Nicht umgesetzt: QR-Code für die Übertragung (in #5 optional), Ton bei Belohnungen (in #7 optional).
- Keine Synchronisierung zwischen Geräten (bräuchte einen Server), nur Sicherung, Link und Code.

## Mögliche nächste Schritte

1. Silvia beim Test auf dem Handy der Tochter unterstützen und Rückmeldungen als Issues erfassen.
2. `woerterheft.html` entfernen, falls nicht mehr gebraucht (fragen).
3. Ein `CLAUDE.md` mit den Konventionen von oben anlegen, falls gewünscht.
