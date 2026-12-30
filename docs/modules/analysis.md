# Analyse und Coach

Stand: 30.12.2026. Dieses Modul bewertet Stellungen und erklärt Züge in Zugwerk.

## Engine

Die Analyse nutzt die **lokale Engine** aus `src/bots.js` (`chooseMove`, stärkster lokaler Bot Helena, ohne Zufallszug). Das ist **nicht Stockfish**.

Stockfish bleibt außerhalb der App. Die Store-Entscheidung steht in `docs/phase-0/LIZENZEN.md`. Die lokale Engine ist schwächer, sieht weniger voraus und kann taktische Feinheiten übersehen. Die Zahlen sind grobe Bauerneinheiten dieser Engine, keine Stockfish-Centipawns.

Dateien:

- `src/analysis.js` — Bewertung, beste Züge, Partieprüfung, Genauigkeit, Fehlerklassen, Schlüsselmomente, Coach
- `src/Analysis.jsx` — Oberfläche mit Bewertungsbalken, bester Variante als Text, Review einer PGN oder Zugliste
- `tests/analysis.test.mjs` — Matt, grober Fehler, Coach-Text

Die Oberfläche ist ein eigenes Modul. Die bestehende App bindet sie noch nicht ein, weil dieser Schritt nur neue Dateien anlegt.

## Funktionen

1. Eine Stellung bewerten: Material, Felder, Matt, Remis. Matt gilt als gewonnen für die Seite, die matt setzt.
2. Beste Züge nennen: die lokale Engine wählt den ersten Zug, weitere Züge folgen der Ein-Zug-Wertung.
3. Eine Partie durchgehen: Liste von FEN, SAN-Zügen, UCI-Zügen oder PGN.
4. Genauigkeit grob schätzen: Mittel der Klassenpunkte, getrennt nach Weiß und Schwarz.
5. Fehlerklassen: `gut`, `ungenau`, `Fehler`, `grober Fehler`.
6. Schlüsselmomente: Fehler, grobe Fehler, ausgelassenes Matt, erlaubtes Matt, große Bewertungssprünge.

## Coach

Erklärungen auf Deutsch und Englisch.

- Niveau Neu und Grundregeln: Sprachtiefe **einfach**
- Niveau Verein und Turnier: Sprachtiefe **genauer**
- `depth` kann die Sprachtiefe direkt setzen

Der Coach nennt die Klasse, den gespielten Zug und einen besseren Zug der lokalen Engine. Die genauere Stufe nennt den groben Abstand in Bauerneinheiten und wiederholt, dass Stockfish nicht rechnet.

## Oberfläche

`Analysis` nutzt die vorhandenen Klassen `stack`, `card`, `row`, `banner` und `primary`. Der Bewertungsbalken sitzt in einer Karte. Die beste Variante steht als Text. Eine eingegebene PGN oder Zugliste lässt sich prüfen.

## Prüfung

```bash
node --test tests/analysis.test.mjs
```

`npm test` führt diese Datei noch nicht aus, weil `package.json` unverändert bleibt.

## Grenzen

- Kein Stockfish, keine Eröffnungsdatenbank, keine Cloud-Engine.
- Suchtiefe und Stellungswert kommen von der lokalen Engine und einer kurzen Gegenrechnung, nicht von einer tiefen Analyse.
- Genauigkeit und Fehlerklassen sind Schätzungen.
- Lange Partien brauchen spürbar Zeit, weil jeder Halbzug die lokale Engine fragt.
- Ohne Einbindung in `App.jsx` erscheint der Screen in der laufenden App nicht.
