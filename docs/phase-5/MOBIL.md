# Mobile Hülle

Die Android-App ist eine Capacitor-Hülle um die Web-App. Paketname: `app.zugwerk.chess`.

Auf diesem Rechner liegt das Android SDK unter `C:\Android\sdk`. Der Debug-Build:

```bash
npm run build
npx cap sync android
cd android
gradlew.bat assembleDebug
```

Die APK liegt danach unter `android/app/build/outputs/apk/debug/app-debug.apk`.

Lokales Spiel gegen Bots, zu zweit am Gerät und das Archiv laufen ohne Netz. Für Online, Turniere und Stockfish in den Einstellungen die Serveradresse eintragen, zum Beispiel `http://192.168.1.10:8787`. Der Server muss von dem Handy aus erreichbar sein.

Ein iOS-Build braucht weiter einen Mac mit Xcode. Stockfish bleibt auf dem Server und wird nicht in die APK gelegt.

Das Debug-Paket ist mit dem Android-Debug-Schlüssel signiert. Für den Store braucht es einen eigenen Schlüssel und einen Release-Build.
