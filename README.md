# Pixel-Baukasten

Figuren in 3D bepixeln, eigene Level bauen und sofort losspielen: als Kampfplatz oder als Snake.

## Starten

- **Am Computer:** Projekt herunterladen, Ordner entpacken, `index.html` doppelklicken.
- **Auf einem Webspace:** alle Dateien und Ordner unverändert hochladen. Es gibt keinen Bau-Schritt, keine Datenbank und keine Anmeldung.

Alles läuft lokal, es wird nichts von fremden Servern nachgeladen. Gespeichert wird im Browser des Geräts. Über „Als Datei sichern“ und „Datei laden“ lassen sich Figuren und Spiele aufheben oder mitnehmen.

## Steuerung

| | Computer | Handy |
|---|---|---|
| Laufen / lenken | Pfeiltasten oder WASD | Steuerfeld, bei Snake wischen |
| Springen | Leertaste | Knopf mit Pfeil |
| Zuschlagen | X oder Mausklick | Knopf mit Schwert |
| Ansicht beim Bauen | rechte Maustaste drehen, Mausrad zoomen | zwei Finger |

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/daten.js` | Figuren, Spiele, Speichern und Laden |
| `js/ui.js` | Knöpfe, Regler, Symbole, Hinweise |
| `js/welt.js` | 3D-Darstellung, Böden, Dinge, Vorschaubilder |
| `js/figur.js` | Figuren-Werkstatt |
| `js/level.js` | Level-Bauer |
| `js/kampf.js` | Kampfplatz |
| `js/snake.js` | Snake |
| `js/app.js` | Übersicht, Spielansicht, Seitenwechsel |
| `lib/` | three.js 0.170 (MIT) und Schriften (OFL), mit Lizenzen |
