# Tischtennistuniermanager

Mit dem Tischtennistuniermanager organisierst du das Neujahrsturnier des TTV Grün-Weiß Schultendorf e. V. offline. Du leitest das Turnier am Rechner und zeigst Paarungen, Rangliste und Siegerehrung auf einem zweiten Bildschirm oder Beamer.

## Herunterladen und starten

| Dein Gerät | Download für Version 2.1.0 | So startest du |
| --- | --- | --- |
| Windows 11 · 64 Bit | [Windows-App herunterladen](https://github.com/Kaffeebude-Code/Tischtennistuniermanager/releases/download/v2.1.0/Neujahrsturnier-Windows.exe) | EXE in einen beschreibbaren Ordner oder auf den USB-Stick kopieren und doppelklicken. |
| Mac ab macOS 13 · Apple Silicon und Intel | [Mac-App herunterladen](https://github.com/Kaffeebude-Code/Tischtennistuniermanager/releases/download/v2.1.0/Neujahrsturnier-Mac-Universal.zip) | ZIP im Finder entpacken und **Neujahrsturnier.app** öffnen. |

[Kurzanleitung mit Bildern (PDF)](docs/Kurzanleitung.pdf) · [Alle Versionen und Hinweise](https://github.com/Kaffeebude-Code/Tischtennistuniermanager/releases)

Die App heißt auf dem Rechner **Neujahrsturnier**. Du brauchst keine zusätzliche Software. Die Programme sind unsigniert. Teste deshalb vor dem Spieltag, ob die App auf deinem Gerät startet.

## Dein erstes Turnier

1. **Meldeliste ausfüllen.** Namen und TTR-Werte eingeben oder beide Spalten direkt aus Excel einfügen.
2. **Turnier starten.** Aktive Spieler prüfen und die erste Runde auslosen. Für den Beamer die **Teilnehmeransicht** öffnen.
3. **Ergebnisse eintragen.** Für ein 3:1 im Satzfeld einfach nacheinander `3` und `1` drücken. Sobald alle Spiele gewertet sind, die Runde abschließen.
4. **Siegerehrung starten.** Nach der letzten Runde die Ergebnisse prüfen und **Turnier abschließen** wählen. Dann mit der Leertaste die Plätze aufdecken und den Endstand als PDF speichern.

> Die App merkt sich den laufenden Spielstand. Erst beim Turnierabschluss legt sie eine Sicherung im Archiv an. Danach kannst du die Wertung nicht mehr ändern.

<details>
<summary><strong>Startseite ansehen</strong></summary>

![Turnierregeln und Meldeliste auf der Startseite](docs/startseite.png)

</details>

<details>
<summary><strong>USB-Stick, Rechnerwechsel und ältere Sicherungen</strong></summary>

Unter Windows liegt der Ordner `Turnierdaten` normalerweise neben der EXE. Den genauen Speicherort findest du unter **Einstellungen**.

1. Beende die App, bevor du den Stick sicher auswirfst.
2. Öffne am anderen Rechner **Einstellungen → USB-Stick oder Ordner wählen** und wähle denselben Datenordner.
3. Prüfe den angezeigten Turniernamen und die letzte Eingabe. Verwende den Ordner immer nur an einem Rechner gleichzeitig.

Ältere Sicherungen, auch aus Version 1.x, öffnest du über **Turnierarchiv → Sicherung öffnen**. Wenn du eine Sicherung lädst, ersetzt sie das laufende Turnier.

</details>

## Autoren

- [Kaffeebude-Code](https://github.com/Kaffeebude-Code) – Projektleitung und fachliche Vorgaben
- **ChatGPT (OpenAI)** – Mitautor für Programmierung, Tests und Dokumentation

Der Programmcode wurde mit künstlicher Intelligenz nach den Vorgaben der Projektleitung generiert.

---

<details>
<summary><strong>Für die Entwicklung · Einrichtung, Tests und Programmpakete</strong></summary>

### Lokal entwickeln

Für die Entwicklung brauchst du Node.js ab 22.12 und npm. Führe im Projektordner diese Befehle aus:

```sh
npm ci
npm test
npm start
```

Die Tests simulieren Turniere, prüfen die Wertung und untersuchen Speicherfehler sowie die Wiederherstellung. Sie verwenden ausschließlich Testdaten. Spielstände, PDF-Ergebnisse und echte Teilnehmerlisten gehören nicht in die Versionsverwaltung.

### Programmpakete erstellen

| Befehl | Ergebnis |
| --- | --- |
| `npm run build:win` unter Windows x64 mit Go ab 1.24 | `dist/Neujahrsturnier-Windows.exe` |
| `npm run build:mac` | `dist/Neujahrsturnier-Mac-Universal.zip` für Intel und Apple Silicon |

Der erste Build lädt Electron herunter und überprüft die SHA-256-Prüfsummen. Der Windows-Build nutzt zusätzlich das Go-Werkzeug rsrc. Vor einer Veröffentlichung den Start, den zweiten Bildschirm und den PDF-Export auf beiden Zielsystemen testen.

### Quellcode

| Pfad | Inhalt |
| --- | --- |
| `app/web/` | Turnierregeln, Bedienoberfläche und Siegerehrung |
| `app/main.cjs` und `app/preload.cjs` | Anbindung an Electron |
| `app/store.cjs` | Spielstand und Archiv |
| `src/report.cjs` | PDF-Export, der vor dem Start und beim Verpacken gebündelt wird |
| `launcher/` | Portabler Windows-Starter |
| `scripts/` | App-Symbole und Pakete. Neue App-Dateien in `scripts/app-files.json` ergänzen. |
| `tests/` | Regel- und Speichertests |

Hinweise zu eingebundenen Komponenten stehen unter `app/` und `app/fonts/`. Für die Vereinssoftware oder das Wappen wurde keine zusätzliche Lizenz vergeben.

</details>
