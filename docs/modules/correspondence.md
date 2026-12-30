# Modul Fernschach

Stand: 30.12.2026. Dieses Modul liegt neben der bestehenden App. `src/App.jsx` und `server/index.js` sind unverändert. Der Bildschirm ist deshalb in der laufenden Oberfläche noch nicht erreichbar, und es gibt noch keine HTTP-Routen.

## Dateien

| Datei | Aufgabe |
| --- | --- |
| `server/correspondence.js` | Partien, Urlaub, bedingte Züge, Einladung, QR |
| `src/Correspondence.jsx` | Brett, Urlaub, Linien, Link und QR |
| `tests/correspondence.test.mjs` | Prüfung mit `node:test` |
| `docs/modules/correspondence.md` | Diese Beschreibung |

## Server

```js
import { DatabaseSync } from "node:sqlite";
import { createCorrespondence } from "./correspondence.js";

const db = new DatabaseSync("data/correspondence.sqlite");
const correspondence = createCorrespondence(db, { origin: "http://127.0.0.1:5173" });
```

`createCorrespondence(db)` legt eigene Tabellen `correspondence_games` und `correspondence_conditionals` an. Die bestehenden Tabellen in `server/db.js` bleiben unberührt.

| Methode | Wirkung |
| --- | --- |
| `createGame({ userId, daysPerMove })` | Neue Fernpartie. Ohne `userId` entsteht ein Gast als Weiß. |
| `openGame({ token, gameId, userId })` | Partie öffnen. Ein Token in der Einladung reicht, ein Konto ist nicht nötig. Der erste Gast besetzt Schwarz. |
| `move({ gameId, userId oder token, from, to, promotion })` | Zug. Danach laufen passende bedingte Linien. |
| `setVacation({ gameId, userId oder token, on })` | Urlaub nur für diese Partie. |
| `setConditionals({ gameId, userId oder token, lines })` | Linien der eigenen Farbe ersetzen. |
| `applyConditionals({ gameId })` | Gespeicherte Linien auf den letzten Gegnerzug anwenden. |
| `inviteLink({ gameId, origin })` | URL mit Token, QR-SVG und Kurzcode. |
| `getGame(gameId)` | Öffentlicher Stand, inklusive abgelaufener Bedenkzeit. |

Vorgabe sind drei Tage je Zug. Die Uhr steht, solange die Person am Zug in genau dieser Partie Urlaub hat. Eine zweite Partie derselben Person läuft weiter.

Eine bedingte Linie ist ein erwarteter Gegnerzug und die eigene Antwort, beide in UCI, zum Beispiel `{ expect: "g1f3", reply: "b8c6" }`. Mehrere Linien sind erlaubt. Passt der Gegnerzug und ist die Antwort legal, spielt der Server sie sofort. Eine illegale Antwort wird verworfen.

Wer den Einladungslink hat, darf die Partie ohne Konto öffnen und als Gast ziehen. Das Token steht in `/?invite=…`.

## QR

`inviteLink` und die Oberfläche erzeugen einen QR-Code als SVG. Der Encoder steckt im Modul, ohne fremde QR-Bibliothek. Gelesen wurde er mit OpenCV an drei Server-Beispielen und zwei Oberflächen-Beispielen, darunter ein Einladungslink. Wenn die Kodierung scheitert, liefert das Modul den Link, einen Kurzcode und eine SVG-Ersatzdarstellung mit dem Linktext.

## Oberfläche

`Correspondence` nutzt die Klassen `stack`, `card`, `row`, `board`, `square` und `primary`. Ohne Eintrag in `App.jsx` erscheint der Bildschirm nicht in der Navigation. Die Komponente speichert Partien lokal im Browser, bis der Server eingehängt ist. Zwei Geräte teilen diese lokalen Partien nicht.

## Tests

```bash
node --test tests/correspondence.test.mjs
```

`npm test` startet die neuen Tests noch nicht, weil `package.json` unverändert bleibt.

Geprüft wurden: Gast öffnet per Token, legaler und illegaler Zug, Urlaub nur für eine Partie, zwei bedingte Linien, illegale bedingte Antwort, Einladungslink mit Token, QR-Finder-Muster.

## Was fehlt

- Einhängen in `server/index.js` und `src/App.jsx`
- HTTP- und WebSocket-Routen
- Aufnahme in `npm test`
- Gemeinsamer Spielstand zwischen zwei Geräten, solange nur der lokale Bildschirm läuft
- Wertung, Remisangebot, Aufgabe und Umwandlungsauswahl außer Dame in diesem Bildschirm
