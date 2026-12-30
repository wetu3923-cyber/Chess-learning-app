# Startanleitung für Phase 2

Phase 2 ergänzt Konten und Online-Blitz. Das lokale Spiel aus Phase 1 bleibt.

## Zwei Programme

Terminal 1:

```bash
npm run server
```

Terminal 2:

```bash
npm run dev
```

Dann `http://127.0.0.1:5173/` öffnen und „Online“ wählen.

## Prüfen

```bash
npm test
```

Der Online-Test startet den Server selbst, legt zwei Konten an, lässt den Server einen illegalen Zug ablehnen, spielt `e4 e5`, prüft die Uhr und verbindet sich neu.

## Was noch fehlt

Fernschach, Freundeslink, QR-Code, Ranglisten und ein öffentlicher Betrieb fehlen. Siehe `docs/phase-2/OFFEN.md`.
