# Wettbewerb

Modul für Ranglisten, Wochenliga und Turnierpaarungen. Die Paarungen sind reine Funktionen in `server/compete.js`. Der bestehende Server und die App bleiben unverändert, deshalb hängt die Oberfläche `src/Compete.jsx` noch nicht in der Navigation.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `server/compete.js` | Rangliste, Liga, Arena, Schweizer System, K.-o., optionales SQLite |
| `src/Compete.jsx` | Rangliste, Liga-Tabelle, Turnierliste |
| `tests/compete.test.mjs` | Tests der reinen Funktionen und von `node:sqlite` |
| `docs/modules/compete.md` | Diese Beschreibung |

## Rangliste

`rankPlayers(entries)` sortiert absteigend nach `rating`, bei Gleichstand nach `games`, dann nach Name und `id`. Jede Zeile erhält `rank` ab 1.

`rankingFromExistingDb(db, pool)` liest die vorhandenen Tabellen `ratings` und `users`, ohne das Schema in `server/db.js` zu ändern. `openCompeteDb` legt eigene Tabellen an, falls das Modul allein mit `node:sqlite` läuft.

## Wochenliga

Spieler einer Stufe sitzen in Gruppen. `leagueTable` sortiert nach Punkten, Siegen und Wertung. `applyWeeklyLeague` wertet die Woche:

- Die oberen Plätze jeder Gruppe steigen eine Stufe auf, außer in der höchsten Stufe.
- Die unteren Plätze steigen ab, außer in der untersten vorhandenen Stufe.
- Danach werden die Stufen neu nach Wertung in Gruppen geteilt.
- Punkte der neuen Woche starten bei 0.

Vorgabe: Gruppengröße 8, zwei Aufsteiger, zwei Absteiger.

## Paarungen

Alle drei Paarungsfunktionen ändern die Eingabe nicht.

**Arena.** `pairArena(players)` paart nur, wer fertig ist. `status: "playing"` oder `"active"` bleibt in der laufenden Partie. Freie Spieler werden nach Punktzahl und Wertung sortiert. Eine Wiederholung gegen denselben Gegner wird vermieden, solange ein anderer Gegner frei ist. Bei ungerader Zahl wartet eine Person.

**Schweizer System.** `pairSwiss(players)` paart eine Runde. In der ersten Runde gilt die Setzliste: obere Hälfte gegen untere Hälfte. Später sucht die Paarung eine vollständige Zuordnung, bevorzugt gleiche Punktzahl und vermeidet Rematches. Ein Freilos geht an die niedrigste Person ohne bisheriges Freilos.

**K.-o.** `pairKnockout(players)` setzt nach Wertung und füllt auf die nächste Zweierpotenz auf. Die stärksten Gesetzten erhalten Freilose. `pairKnockoutNext(matches)` paart die Sieger der Nachbarrunden.

Farben: Wer weniger Weißpartien oder zuletzt Schwarz hatte, erhält Weiß, sonst die höhere Wertung.

## Oberfläche

`Compete` zeigt drei Karten: Rangliste, Liga-Tabelle, Turnierliste. Klassen: `stack`, `card`, `row`, `primary`.

Ohne `connected` und ohne übergebene Daten zeigt die Ansicht **Beispieldaten** und kennzeichnet das mit dem Hinweis „Beispieldaten. Es ist keine echte Datenbank angebunden.“ Die Beispieldaten sind Mara, Jonas, Lea, Omar, Sofia, die Gruppe „Wochenliga Gold 1“ und drei Turniere. Das sind keine Konten aus der laufenden Datenbank.

## Tests

```bash
node --test tests/compete.test.mjs
```

`npm test` startet diese Datei noch nicht, weil `package.json` unverändert bleibt.

## Was noch fehlt

- Einbindung in `server/index.js` und `src/App.jsx`
- echte Ranglisten aus den gewerteten Online-Partien in der laufenden App
- Anmeldung, laufende Paarung und Ergebnisübernahme im Turnierbildschirm
