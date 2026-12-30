# Lizenzen

Arbeitsentscheidung für die Umsetzung. Keine Rechtsberatung. Vor der Store-Einreichung braucht es eine Prüfung durch eine fachkundige Person.

## Stockfish

Stockfish ist GPLv3. Ein Maintainer hat 2026 geschrieben: Stockfish darf als eigenes Programm von Programmen beliebiger Lizenz aufgerufen werden; gelinkt werden darf es nur in GPL-Programme.

Entscheidung: Die Store-App enthält Stockfish nicht. Analyse, Review und starke Online-Bots laufen auf unserem Server. Stockfish wird dort als eigenes Programm gestartet und über UCI angesprochen. Nutzer erhalten die Engine-Binärdatei nicht.

Folge: Offline-Bots sind eine eigene, schwächere Engine. Großmeisterstärke ohne Netz wird in Phase 1 nicht versprochen.

Fairy-Stockfish ist ebenfalls GPLv3 und bleibt auf dem Server, falls Varianten-Analyse ihn braucht.

Würden wir Stockfish in die App legen, müsste die ausgelieferte App unter GPLv3 stehen und der zugehörige Quelltext mitkommen. Das ist mit einem geschlossenen Store-Build und mit einem späteren proprietären Bezahlmodell der schlechtere Weg. GPL-Apps sind im App Store anzutreffen; wir wählen diesen Weg nicht.

## Bibliotheken, die wir nutzen dürfen

| Werk | Lizenz | Nutzung |
| --- | --- | --- |
| chess.js 1.4.0 | BSD-2-Clause, im installierten Paket gelesen | Standardregeln in Phase 1. Namensnennung gehört in die App. |
| React, React Native, Expo, Fastify | MIT, vor Einbindung der konkreten Version erneut prüfen | App und Server |

## Nicht in die App

| Werk | Lizenz | Grund |
| --- | --- | --- |
| chessground | GPL-3.0-or-later | Würde die App unter GPL zwingen |
| chessops | GPL-3.0-or-later | Ebenso |
| Stockfish.js im App-Bundle | GPLv3 | Ebenso, und die Binärdatei ginge an Nutzer |

## Daten

| Daten | Lizenz laut Quelle | Nutzung |
| --- | --- | --- |
| Lichess-Puzzles, Export auf database.lichess.org | CC0 | Training. Quelle nennen, obwohl CC0 das nicht verlangt. |
| lichess-org/chess-openings | CC0 | Eröffnungsnamen |
| Lichess-Partieexport | CC0 laut database.lichess.org | Explorer aus eigenen Daten aufbauen |
| Lichess Opening Explorer API und lila-openingexplorer | Software AGPL-3.0, API mit Anmeldung | Nicht einbinden. Eigener Explorer aus CC0-Daten. |
| Lichess-Broadcasts | CC BY-SA 4.0 | Nicht ungeprüft übernehmen |

Die Puzzle-Datei wurde in Phase 0 nicht heruntergeladen. Die Seitenzahl 6.217.718 und das Datum 24.12.2026 stammen von database.lichess.org, gelesen am 30.12.2026.

## Figuren und Ton

Eigene Zeichnungen und eigene Töne sind der Standard. Cburnett ist mehrfach lizenziert, darunter BSD-3-Clause; nur diese Wahl käme für einen Zusatzsatz in Frage, mit Namensnennung. Merida ist GPLv2+ und bleibt draußen. Sätze mit CC BY-NC-SA bleiben draußen, weil die App Einnahmen haben soll.

## Schriften

Nur Schriften mit einer Lizenz, die Einbettung in Apps erlaubt, vorzugsweise SIL Open Font License. Die konkrete Schrift wird in Phase 1 gewählt und hier nachgetragen.
