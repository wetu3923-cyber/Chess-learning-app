# Variantenmodule

Stand 30.12.2026. chess.js 1.4 spielt Standardschach. Die Dateien unter `src/variants/` ergänzen Regeln, die chess.js nicht abdeckt.

`src/Variants.jsx` wählt die Variante und zeigt ein Brett für die spielbaren Regeln. `src/App.jsx` und `src/main.jsx` binden die Ansicht nicht ein. `npm test` führt `tests/variants.test.mjs` nicht aus; der Lauf ist `node --test tests/variants.test.mjs`.

## Spielbar auf dem Variantenbrett

| Variante | Züge | Sieg |
| --- | --- | --- |
| Chess960 | Startnummer 0–959, Figurenzüge über chess.js, eigene Rochade | Matt, Patt, 50 Züge, totes Material |
| Crazyhouse | chess.js-Züge plus Einsetzen aus der Hand | Matt oder Patt, Einsetzen zählt als Zug |
| 3-Check | chess.js | drittes Schach oder Matt |
| King of the Hill | chess.js | König auf d4, e4, d5 oder e5, sonst Matt |
| Atomic | eigene Zugerzeugung | Königsexplosion, sonst Matt oder Patt |
| Nebel | chess.js-Züge | Matt, Patt, 50 Züge, totes Material |

## Chess960

`chess960BackRank` und `chess960Fen` erzeugen die 960 Startstellungen nach der üblichen Nummerierung. 518 ist die Standardstellung.

Rochade: Königsziel g bzw. c, Turmziel f bzw. d. König und Turm dürfen ziehen, wenn alle Felder zwischen Start und Ziel frei sind, außer den beiden Figuren selbst. Der König darf nicht im Schach stehen und kein angegriffenes Feld betreten oder überqueren.

Lücken: chess.js liefert die Rochade nicht. Die Rechte stehen nicht im FEN, sondern nur im Zustand. Shredder-FEN mit Turmlinien wird nicht gelesen. Der Test prüft die Standardrochade und eine Rochade mit König auf b1 und Turm auf e1.

## Crazyhouse

Geschlagene Figuren kommen in die Hand der schlagenden Seite. Eine umgewandelte Figur kommt als Bauer in die Hand. Einsetzen geht auf ein leeres Feld. Bauern nicht auf die erste oder achte Reihe. Einsetzen, das den eigenen König im Schach lässt, ist verboten.

Lücken: kein Crazyhouse-FEN mit Taschen in der Grundstellung, nur eine eigene Exportzeile. Dreifache Wiederholung wird nicht gewertet.

## 3-Check

Jedes Schach zählt. Das dritte Schach gewinnt sofort, auch ohne Matt. Matt mit weniger als drei Schachs gewinnt ebenfalls.

## King of the Hill

Nach jedem Zug gewinnt die Seite, deren König auf d4, e4, d5 oder e5 steht. Totes Material beendet die Partie nicht, weil zwei Könige den Hügel noch erreichen können.

## Atomic

Ein Schlag sprengt die schlagende Figur, die geschlagene Figur und alle Nicht-Bauern auf den acht Nachbarfeldern. Bauern auf Nachbarfeldern bleiben. Fehlt danach der gegnerische König, ist die Partie gewonnen. Ein Zug, der den eigenen König sprengt oder im Schach lässt, ist illegal. Könige schlagen nicht, weil sie dabei selbst explodieren.

Lücken: Rochade nur in der Standardstellung mit König auf e und Türmen auf a und h. Unzureichendes Material wird nicht erkannt.

## Nebel

Sichtbar sind die eigenen Figuren und die Felder, die diese Figuren betreten oder schlagen können. Gegnerische Figuren außerhalb dieser Felder bleiben verdeckt.

Lücken: Die Engine verbietet Züge in ein Schach, auch wenn der Angreifer unsichtbar ist. Der König wird nicht wie in manchen Nebelregeln geschlagen. Es gibt keine getrennte Sicht für Zuschauer.

## Bughouse

Datenmodell: zwei Crazyhouse-Bretter, Sitze `A-white`, `A-black`, `B-white`, `B-black`. Partner sind A-Weiß mit B-Schwarz und A-Schwarz mit B-Weiß. Eine geschlagene Figur kommt in die Hand des Partners und wechselt die Farbe mit dem Sitz. Matt auf einem Brett entscheidet die Partie.

Lücken: keine gemeinsame Uhr, kein Partnerzugzwang über die Bretter hinweg, keine spielbare Viererspiel-Oberfläche. `Variants.jsx` zeigt nur das Modell.

## 4 Spieler

Datenmodell: 14×14-Brett, Ecken 3×3 fehlen, 160 Felder. Rot unten, Gelb oben, Blau links, Grün rechts. Reihenfolge Rot, Blau, Gelb, Grün.

Züge: Bauern, Springer, Läufer, Türme, Damen und Könige ohne Schachprüfung. Ein Bauer wandelt auf der gegenüberliegenden Grundreihe in eine Dame um. Ein geschlagener König scheidet aus. Die letzte lebende Farbe gewinnt.

Lücken: kein Schach, keine Rochade, kein En passant, keine Punktwertung, keine spielbare Oberfläche. `Variants.jsx` zeigt nur das Modell.
