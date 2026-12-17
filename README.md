# Tischtennistuniermanager

Desktop-Software für das Neujahrsturnier des TTV Grün-Weiß Schultendorf e. V. Die Turnierleitung arbeitet offline auf Windows oder macOS. Die Teilnehmeransicht lässt sich auf einen zweiten Bildschirm oder Beamer verschieben.

![Turnier einrichten](docs/startseite.png)

## Turnier durchführen

1. Namen und TTR-Werte eintragen oder zwei Spalten aus Excel einfügen.
2. Aktive Teilnehmer prüfen, eine Runde auslosen und die Spielpaarungen auf dem Beamer anzeigen.
3. Satzergebnisse eintragen. Im Satzfeld wählt z. B. die Tastenfolge **3**, **1** das Ergebnis **3:1** aus.
4. Die Runde abschließen. Nachmeldungen und Korrekturen sind vor dem Turnierende möglich.
5. Das Turnier abschließen, Platzierungen bei der Siegerehrung schrittweise zeigen und die Ergebnisse als PDF speichern.

Die [Kurzanleitung](docs/Kurzanleitung.pdf) erklärt die Steuerung und den Rechnerwechsel. Die Programmdateien heißen weiterhin **Neujahrsturnier**, damit auch bestehende Installationen ihre Daten finden.

## Speichern und Wiederherstellen

Der laufende Stand liegt in `Turnierdaten/Aktuell.turnier`. Beim Turnierabschluss entsteht eine eigene Sicherung im Archiv. Alte Sicherungen aus Version 1.x lassen sich im Turnierarchiv öffnen. Die Windows-EXE legt die Daten neben dem Programm ab. Unter macOS lässt sich derselbe Ordner über die Einstellungen auswählen.

Vor dem Rechnerwechsel die App schließen und den USB-Stick sicher auswerfen. Nur eine Turnierleitung gleichzeitig mit demselben Datenordner arbeiten lassen. Spielstände, PDF-Ergebnisse und Teilnehmerlisten gehören nicht in die Versionsverwaltung.

## Entwicklung

Benötigt werden Node.js ab 22.12 und npm. Im Projektordner ausführen:

```sh
npm ci
npm test
npm start
```

Die Tests simulieren Turniere, prüfen die Wertung und untersuchen Speicherfehler sowie die Wiederherstellung. Sie verwenden ausschließlich Testdaten. Für die portable Windows-Datei wird zusätzlich Go ab 1.24 benötigt. Die App selbst bringt die Laufzeit mit.

| Befehl | Ergebnis |
| --- | --- |
| `npm run build:win` unter Windows x64 | `dist/Neujahrsturnier-Windows.exe` |
| `npm run build:mac` | `dist/Neujahrsturnier-Mac-Universal.zip` für Intel und Apple Silicon |

Der erste Build lädt Electron herunter und überprüft die SHA-256-Prüfsummen. Der Windows-Build nutzt zusätzlich das Go-Werkzeug rsrc. Die Pakete sind unsigniert. Vor dem Einsatz den Start, den zweiten Bildschirm und den PDF-Export auf beiden Zielsystemen testen.

## Quellcode

- `app/web/` enthält Turnierregeln, Bedienoberfläche und Siegerehrung.
- `app/main.cjs` und `app/preload.cjs` verbinden die Oberfläche mit Electron.
- `app/store.cjs` verwaltet Spielstand und Archiv.
- `src/report.cjs` erzeugt Ergebnislisten. Das PDF-Modul wird vor dem Start und beim Verpacken gebündelt.
- `launcher/` enthält den portablen Windows-Starter.
- `scripts/` enthält Programme für App-Symbole und Pakete. Bei neuen App-Dateien die Liste in `scripts/app-files.json` ergänzen.
- `tests/` enthält Regel- und Speichertests.

Hinweise zu eingebundenen Komponenten stehen unter `app/` und `app/fonts/`. Für die Vereinssoftware oder das Wappen wurde keine zusätzliche Lizenz vergeben.
