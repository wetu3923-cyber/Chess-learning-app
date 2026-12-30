# Lernen

Dieses Modul liegt in `src/lessons.js`, `src/training.js` und `src/Learn.jsx`. Es ändert keine bestehenden Dateien. `Learn` ist eine eigene Oberfläche; die Start-App bindet sie noch nicht ein.

## Lektionen

Neun kurze Lektionen, von Anfänger bis Fortgeschrittene. Jede hat Deutsch und Englisch, eine FEN-Stellung und eine Aufgabe mit Lösungszug.

| Stufe | Thema |
| --- | --- |
| Anfänger | Bauernschritt, Springer, Läufer, Turmschach |
| Mittelstufe | kurze Rochade, Springergabel |
| Fortgeschrittene | Opposition, Umwandlung, Grundreihenmatt |

Die Texte sind für Zugwerk geschrieben.

## Training

- **Koordinaten.** Ein Feldname erscheint, die Person tippt das Feld. `checkCoordinate` vergleicht genanntes und getipptes Feld.
- **Visualisierung.** Eine kurze Zugfolge wird gezeigt. Danach kommt eine Frage zur entstandenen Stellung. Das Brett kann verdeckt werden.
- **Endspiel.** Vier Stellungen, jeweils mit genanntem Ziel: Matt mit Dame, Umwandlung am Rand, Matt mit Turm, König und Bauer.
- **Eröffnungs-Explorer.** Eine kleine eigene Sammlung der ersten Züge mit Namen. Keine fremde Datenbank.

## Oberfläche

`Learn.jsx` nutzt die Klassen `stack`, `card`, `row`, `board`, `square` und `primary`. Sprache Deutsch oder Englisch.

## Prüfung

```bash
node --test tests/learn.test.mjs
```

Die Tests prüfen: eine Lektion hat zwei Sprachen, die Koordinatenprüfung erkennt richtig und falsch, der Explorer findet `1. e4`.
