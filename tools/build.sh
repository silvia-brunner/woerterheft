#!/bin/sh
# Baut die veröffentlichte Seite nach _site/ und setzt die Version ein.
# Aufruf: tools/build.sh [version]   (Standard: kurzer Git-Commit-Hash)
# Wird vom GitHub-Actions-Workflow verwendet; lokal zum Testen von Updates.
set -eu
cd "$(dirname "$0")/.."

VERSION="${1:-$(git rev-parse --short HEAD)}"
DATE="$(date -u +%Y-%m-%d)"

# Wortliste prüfen: Quelle und JSON müssen zusammenpassen
python3 tools/build_words.py --check

rm -rf _site
mkdir -p _site/words
cp -R index.html analyse.js fsrs.js rewards.js speech.js manifest.webmanifest sw.js icons fonts _site/
cp words/*.json _site/words/

for f in _site/index.html _site/sw.js; do
  sed -i.bak -e "s/__VERSION__/$VERSION/g" -e "s/__BUILD_DATE__/$DATE/g" "$f"
  rm "$f.bak"
done

if grep -q "__VERSION__" _site/index.html _site/sw.js; then
  echo "Fehler: Platzhalter nicht ersetzt" >&2
  exit 1
fi
echo "Gebaut: Version $VERSION ($DATE) in _site/"
