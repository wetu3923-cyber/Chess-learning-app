# Konzept Zugwerk

## Entscheidung

Das Produkt heißt **Zugwerk**. Kurzname in den Stores: Zugwerk. Satz: „Jeder Zug zählt.“

Begründung: Der Name ist deutsch und englisch lesbar, gehört keinem bestehenden Schachportal aus der Recherche, und beschreibt das Spiel über den Zug, nicht über eine fremde Marke.

Nichts an Brettfarben, Figurensatz, Tönen oder Texten wird von chess.com übernommen. Der Standardfigurensatz wird selbst gezeichnet. Ein optionaler Satz darf Cburnett sein, aber nur unter der BSD-3-Clause-Wahl und mit Namensnennung, siehe `LIZENZEN.md`.

## Ziel

Eine App für iOS und Android, die eine vollständige Partie lokal und später online trägt: Regeln, Uhr, Training, Analyse, Turniere und Community. Der Server prüft jeden Online-Zug und führt die Uhr.

Zielgruppe: Menschen, die mit einer Hand spielen, auf Deutsch oder Englisch, vom ersten Zug bis zum Vereinsspieler. Kinder bekommen ein eigenes Profil in derselben App.

## Was chess.com bereits hat

Geprüft am Feature-Leitfaden, aktualisiert 29.10.2026, und an den Hilfeseiten zu Urlaub und bedingten Zügen. Die App selbst wurde nicht bedient.

chess.com hat unter anderem: Live-Partien, Daily Chess mit Urlaub und bedingten Zügen, Bots, Varianten inklusive Nebel des Krieges, Puzzles, Puzzle Rush, Puzzle Battles, Lektionen, Game Review, Coach-Erklärungen, Eröffnungs-Explorer, Ligen, Arena und Schweizer Turniere, Clubs, Foren, Chat, Erfolge, Vision Training.

Urlaub und bedingte Züge sind deshalb Pflichtumfang, keine eigenen Erfindungen.

## Zwölf eigene Funktionen

Jede Zeile nennt, woran der Unterschied festgemacht ist.

| ID | Funktion | Unterschied |
| --- | --- | --- |
| E01 | Urlaub für eine einzelne Fernpartie | Die chess.com-Hilfe vom 12.10.2026 sagt: Urlaub pausiert alle Daily-Partien, einzelne Partien gehen nicht. |
| E02 | Familienprofil in derselben App | chess.com verweist für Kinder auf die getrennte App ChessKid. Zugwerk hält das Kinderprofil in derselben App, ohne öffentlichen Chat. |
| E03 | Gastpartie per Link ohne Konto | Im Feature-Leitfaden nicht genannt. |
| E04 | Fehlerplan mit drei Aufgaben aus genau dieser Partie | Der Leitfaden nennt Review und das Nachspielen von Fehlern, keinen Dreierplan. |
| E05 | Risikohinweis vor der Zugbestätigung | Zugbestätigung und ein Hinweis auf eine hängende Figur stehen nicht im Leitfaden. |
| E06 | Stil-Zwilling | Nach einer Niederlage eine Partie gegen einen Bot, der den Stil dieses Gegners aus dieser Partie nachspielt. Im Leitfaden nicht genannt. |
| E07 | Zeitmuster nach der Partie | Insights ist Statistik. Ein Vorschlag für die nächste Bedenkzeit direkt nach der Partie steht nicht im Leitfaden. |
| E08 | Wöchentliche Schwächenkarte im freien Tarif | Insights ist laut Leitfaden nicht im freien Tarif. |
| E09 | Lokales Partiearchiv ohne Konto | Das chess.com-Archiv setzt ein Konto voraus. |
| E10 | Coach in zwei Sprachtiefen | Der Leitfaden beschreibt eine Coach-Erklärung, keine Stufe nach der Niveauabfrage. |
| E11 | Plan-Satz vor dem Zug | Im Training schreibt die spielende Person einen Satz zum Plan. Der Coach vergleicht Plan und Zug. Im Leitfaden nicht genannt. |
| E12 | Einhand-Brett | Uhr und Aktionen liegen im unteren Daumenbereich, die Zugliste ist ein Wischblatt. Die chess.com-App wurde dafür nicht bedient. |

## Produktregeln

- Kein Pay-to-win. Geld ändert weder Wertung noch Bedenkzeit noch erlaubte Züge.
- Online gilt nur, was der Server annimmt.
- Offline-Partien gegen Bots und zu zweit am Gerät brauchen kein Konto.
- Deutsch und Englisch von Anfang an.
- Helles und dunkles Erscheinungsbild, große Schrift, Farbschwäche-Paletten, Screenreader-Namen für jedes Feld.

## Reihenfolge

Phase 1 baut Brett, Regeln, lokales Spiel und Bots. Online, Wertung, Training, Turniere und Stores folgen in den späteren Phasen. Die Checkliste führt den Status.
