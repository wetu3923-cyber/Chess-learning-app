# Puzzle-Modul

Stand: 30.12.2026. Das Modul liegt neben der bestehenden App. `App.jsx` bindet es nicht ein, weil in diesem Schritt nur neue Dateien entstehen.

## Dateien

| Datei | Aufgabe |
| --- | --- |
| `data/puzzles.json` | Sammlung mit FEN, UCI-Zügen, Thema und Niveau |
| `src/puzzles.js` | Filter, Tagespuzzle, Lösungsprüfung, Zeitwertung |
| `src/Puzzles.jsx` | Oberfläche mit Brett, Filtern, Tagespuzzle und Zeitmodus |
| `tests/puzzles.test.mjs` | Lösung, Fehlzug und stabiles Tagespuzzle |

## Quelle

Die Lichess-Puzzledatenbank ist CC0. Der Export `lichess_db_puzzle.csv.zst` war am 30.12.2026 rund 311 MB groß und damit für diese kleine Sammlung zu groß. Die Aufgaben hier sind eine eigene Sammlung von Zugwerk. Es wurden keine Aufgaben von chess.com übernommen.

Falls später Lichess-Zeilen geladen werden: Die FEN ist die Stellung vor dem gegnerischen Zug, der erste UCI-Zug ist der Gegnerzug, die Lösung beginnt beim zweiten Zug. `normalizePuzzle` setzt `format: "lichess"` dafür um.

## Bedienung

`Puzzles` zeigt Themenfilter, Niveau, Tagespuzzle, Zeitmodus mit Punktestand und die Schaltfläche „Lösung prüfen“. Das Brett nutzt `Piece` aus `src/pieces.jsx` und `squareName` aus `src/rules.js`. Die Klassen `stack`, `card`, `row`, `board`, `square`, `primary` und `banner` kommen aus dem vorhandenen Stylesheet.

Das Tagespuzzle hängt nur am Datum `YYYY-MM-DD`. Dasselbe Datum liefert dieselbe Aufgabe.

Im Zeitmodus startet die Uhr bei 90 Sekunden. Eine gelöste Aufgabe bringt 10 Punkte, dazu einen Restzeitbonus und die laufende Serie.

## Prüfung

```bash
node --test tests/puzzles.test.mjs
```

`npm test` führt diese Datei nicht aus, weil `package.json` unverändert bleibt.
