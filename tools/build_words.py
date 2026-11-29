#!/usr/bin/env python3
"""Baut die eingebaute Wortliste: words/de-ch.txt  ->  words/de-ch.json

Quelldatei (eine Zeile pro Wort, # = Kommentar):
    Wort | Stufe | Muster, Muster | Beispielsatz (optional)
    fahren | 1 | dehnungs-h | Wir fahren mit dem Velo.

Stufe: 1 = 3./4. Klasse, 2 = 5./6. Klasse, 3 = ab 7. Klasse
Die Position eines Musters im Wort wird automatisch gefunden. Wenn die Regel nicht passt,
kann sie angegeben werden: «auslaut@3-4» (Zeichen 3 bis vor 4, ab 0 gezählt).

Aufruf:
    python3 tools/build_words.py           # JSON neu schreiben
    python3 tools/build_words.py --check   # nur prüfen (für den Build); Fehler -> Exit-Code 1
"""
import json, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "words" / "de-ch.txt"
OUT = ROOT / "words" / "de-ch.json"

V = "aeiouäöüy"

# Bezeichnung und Merkhilfe für jedes Muster (für die Anzeige in der App).
TAGS = {
    "ie":              ("ie",                       "Langes i schreibt man meistens ie."),
    "langes-i":        ("langes i ohne e",          "Manche Wörter haben ein langes i ohne e: mir, Tiger, Maschine."),
    "dehnungs-h":      ("Dehnungs-h",               "Vor l, m, n, r steht nach langem Vokal oft ein h. Merken!"),
    "h-silbe":         ("h zwischen Silben",        "Verlängere das Wort: Kuh – Kühe, geht – gehen."),
    "doppelvokal":     ("aa, ee, oo",               "Diese Wörter mit doppeltem Vokal muss man sich merken."),
    "doppelkonsonant": ("doppelter Mitlaut",        "Nach kurzem Vokal wird der Mitlaut oft verdoppelt."),
    "ck-tz":           ("ck und tz",                "Nach kurzem Vokal steht ck statt kk und tz statt zz."),
    "s-ss":            ("s oder ss",                "Verlängere das Wort: Glas – Gläser, Fuss – Füsse."),
    "ae-e":            ("ä oder e",                 "Gibt es ein verwandtes Wort mit a? Dann ä: Hand – Hände."),
    "aeu-eu":          ("äu oder eu",               "Gibt es ein verwandtes Wort mit au? Dann äu: Baum – Bäume."),
    "auslaut":         ("b/p, d/t, g/k am Ende",    "Verlängere das Wort: Hund – Hunde, Berg – Berge."),
    "ig-lich":         ("-ig, -lich, -isch",        "Verlängere das Wort: König – Könige, ruhig – ruhiger."),
    "v-ph":            ("v und ph",                 "v klingt oft wie f, ph wie f. Merken!"),
    "x-chs":           ("x, chs, cks, ks",          "Alle klingen wie ks. Merken!"),
    "sp-st":           ("sp und st",                "Man hört schp und scht, schreibt aber sp und st."),
    "end-ent":         ("end- oder ent-",           "end- kommt von Ende. Sonst schreibt man ent-."),
    "ai":              ("ai statt ei",              "Nur wenige Wörter haben ai. Merken!"),
    "gross-klein":     ("Gross- und Kleinschreibung", "Kann man einen Begleiter (der, die, das, beim …) davorsetzen?"),
    "homophon":        ("gleich klingende Wörter",  "Hör auf den Satz: Welches Wort ist gemeint?"),
    "fremdwort":       ("Fremdwort",                "Fremdwörter werden oft anders geschrieben, als man sie hört."),
    "merkwort":        ("Merkwort",                 "Hier hilft keine Regel. Gut einprägen!"),
}
WHOLE = {"homophon", "fremdwort", "merkwort"}
NEEDS_SENTENCE = {"homophon", "gross-klein"}


def spans_all(pattern, w):
    return [[m.start(), m.end()] for m in re.finditer(pattern, w)]


def find_spans(tag, word):
    """Liefert die Positionen eines Musters im Wort (Liste von [start, ende])."""
    w = word.lower()
    if tag in WHOLE:
        return [[0, len(w)]]
    if tag == "gross-klein":
        return [[0, 1]]
    if tag == "ie":
        return spans_all("ie", w)
    if tag == "langes-i":
        return spans_all("i(?![eh])", w)[:1]
    if tag == "dehnungs-h":
        return spans_all(f"(?<=[{V}])h(?=[lmnr])", w)
    if tag == "h-silbe":
        return spans_all(f"(?<=[{V}])h(?=[{V}]|t|$)", w)
    if tag == "doppelvokal":
        return spans_all("aa|ee|oo", w)
    if tag == "doppelkonsonant":
        return spans_all(r"bb|dd|ff|gg|ll|mm|nn|pp|rr|tt|zz", w)
    if tag == "ck-tz":
        return spans_all("ck|tz", w)
    if tag == "s-ss":
        return spans_all("ss", w) or [[w.rfind("s"), w.rfind("s") + 1]] if "s" in w else []
    if tag == "ae-e":
        return spans_all("ä(?!u)", w) or spans_all("e", w)[:1]
    if tag == "aeu-eu":
        return spans_all("äu|eu", w)
    if tag == "auslaut":
        out = []
        for i, c in enumerate(w):
            if c not in "bdg" or i == 0:
                continue
            prev, nxt = w[i - 1], (w[i + 1] if i + 1 < len(w) else "")
            if prev not in V + "lmnr" or (c == "g" and prev == "n"):
                continue
            if nxt and (nxt in V or nxt == "r"):
                continue
            out.append([i, i + 1])
        return out
    if tag == "ig-lich":
        return spans_all("lich|isch|ig", w)[-1:]
    if tag == "v-ph":
        return spans_all("v|ph", w)[:1]
    if tag == "x-chs":
        return spans_all("chs|cks|x|ks|gs", w)[:1]
    if tag == "sp-st":
        return spans_all("sp|st", w)[:1]
    if tag == "end-ent":
        return spans_all("end|ent", w)[:1]
    if tag == "ai":
        return spans_all("ai", w)
    raise KeyError(tag)


def parse():
    entries, errors = [], []
    seen = {}
    for no, raw in enumerate(SRC.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        where = f"Zeile {no} ({parts[0]})"
        if len(parts) not in (3, 4):
            errors.append(f"{where}: erwartet «Wort | Stufe | Muster | Satz»")
            continue
        word, lvl, tagtxt = parts[:3]
        sentence = parts[3] if len(parts) == 4 else ""
        if "ß" in word or "ß" in sentence:
            errors.append(f"{where}: ß gibt es in der Schweiz nicht – ss verwenden")
        if not re.fullmatch(r"[A-Za-zÄÖÜäöüéèàç-]+", word):
            errors.append(f"{where}: unerwartete Zeichen im Wort")
        if word in seen:
            errors.append(f"{where}: doppelt (schon in Zeile {seen[word]})")
        seen[word] = no
        if lvl not in ("1", "2", "3"):
            errors.append(f"{where}: Stufe muss 1, 2 oder 3 sein")
        tags = []
        for t in [t.strip() for t in tagtxt.split(",") if t.strip()]:
            m = re.fullmatch(r"([a-z-]+)(?:@(\d+)-(\d+))?", t)
            if not m or m.group(1) not in TAGS:
                errors.append(f"{where}: unbekanntes Muster «{t}»")
                continue
            name = m.group(1)
            if m.group(2):
                a, b = int(m.group(2)), int(m.group(3))
                if not (0 <= a < b <= len(word)):
                    errors.append(f"{where}: Position {a}-{b} liegt ausserhalb des Worts")
                    continue
                spans = [[a, b]]
            else:
                spans = find_spans(name, word)
                if not spans:
                    errors.append(f"{where}: Muster «{name}» im Wort nicht gefunden – Position mit @a-b angeben")
                    continue
            existing = next((x for x in tags if x["t"] == name), None)
            if existing:
                existing["at"] += spans
            else:
                tags.append({"t": name, "at": spans})
        if not tags:
            errors.append(f"{where}: kein Muster angegeben")
        names = {t["t"] for t in tags}
        if names & NEEDS_SENTENCE and not sentence:
            errors.append(f"{where}: braucht einen Beispielsatz ({', '.join(sorted(names & NEEDS_SENTENCE))})")
        if sentence:
            if not re.search(rf"(?<![\wÄÖÜäöü]){re.escape(word)}(?![\wÄÖÜäöü])", sentence):
                errors.append(f"{where}: der Satz enthält das Wort nicht genau so")
            elif sentence.startswith(word) and word[0].islower():
                errors.append(f"{where}: kleingeschriebenes Wort am Satzanfang")
            if not re.search(r"[.!?]$", sentence):
                errors.append(f"{where}: Satz endet ohne Satzzeichen")
        entry = {"w": word, "lvl": int(lvl) if lvl.isdigit() else 0, "tags": tags}
        if sentence:
            entry["s"] = sentence
        entries.append(entry)
    return entries, errors


def render(entries):
    head = {
        "version": 1,
        "lang": "de-CH",
        "levels": {"1": "3./4. Klasse", "2": "5./6. Klasse", "3": "ab 7. Klasse"},
        "tags": {k: {"label": a, "hint": b} for k, (a, b) in TAGS.items()},
    }
    lines = ["{", f'"meta": {json.dumps(head, ensure_ascii=False)},', '"words": [']
    lines += [json.dumps(e, ensure_ascii=False, separators=(",", ":")) + ("," if i < len(entries) - 1 else "")
              for i, e in enumerate(entries)]
    lines += ["]", "}", ""]
    return "\n".join(lines)


def main():
    entries, errors = parse()
    if errors:
        print("\n".join(errors), file=sys.stderr)
        print(f"\n{len(errors)} Fehler", file=sys.stderr)
        sys.exit(1)
    out = render(entries)
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != out:
            print("words/de-ch.json ist veraltet: python3 tools/build_words.py ausführen", file=sys.stderr)
            sys.exit(1)
    else:
        OUT.write_text(out, encoding="utf-8")
    lv = Counter(e["lvl"] for e in entries)
    tg = Counter(t["t"] for e in entries for t in e["tags"])
    print(f"{len(entries)} Wörter · Stufe 1: {lv[1]}, 2: {lv[2]}, 3: {lv[3]}")
    print("  " + ", ".join(f"{k} {tg[k]}" for k in TAGS))


if __name__ == "__main__":
    main()
