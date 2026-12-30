# Startanleitung für Phase 1

Phase 1 ist eine lokale Schach-App im Browser. Online-Spiel gibt es noch nicht.

## Was du brauchst

- Node.js 22 oder neuer
- Diesen Projektordner

## Einmalig

```bash
npm install
```

## Spielen

```bash
npm run dev
```

Öffne danach `http://127.0.0.1:5173/`.

1. Sprache und Niveau wählen.
2. Bot oder „Zwei am Gerät“ wählen.
3. Figur antippen und Zielfeld antippen, oder die Figur auf das Zielfeld ziehen.

## Prüfung

```bash
npm test
npm run build
```

`npm test` prüft die Unterlagen, die FIDE-Regeln und ob jeder der 20 Bots einen legalen Zug findet.

## Was Phase 1 kann

- Lokale Partie mit allen geprüften FIDE-Enden
- Tippen und Wischen
- Zugbestätigung
- 20 Bots
- FEN laden
- PGN und FEN kopieren
- Archiv im Browser
- Hell und dunkel
- Deutsch

## Weiter

Phase 2 bringt Konten, Online-Spiel und Wertung.
