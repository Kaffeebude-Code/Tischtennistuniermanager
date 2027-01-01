# Tischtennistuniermanager

Mit dem Tischtennistuniermanager organisierst du das Neujahrsturnier des TTV Grün-Weiß Schultendorf e. V. offline. Du leitest das Turnier am Rechner und zeigst Paarungen, Rangliste und Siegerehrung auf einem zweiten Bildschirm oder Beamer.

## Version 2.1.3 testen

Die Pakete für Windows 11 (x64) und macOS ab 13 (Intel und Apple Silicon) stehen nach erfolgreichem [Build auf GitHub Actions](https://github.com/Kaffeebude-Code/Tischtennistuniermanager/actions?query=branch%3Afix%2F2.1.3) im jeweiligen Lauf unter **Artifacts**. Zum Download bei GitHub anmelden und die äußere ZIP-Datei entpacken.

- **Windows-Direkt (empfohlen)** – Die enthaltene ZIP-Datei mit „Alle extrahieren“ in einen neuen, beschreibbaren Ordner auf dem PC entpacken. Dort `Neujahrsturnier.exe` starten. Die DLLs und Unterordner müssen neben der EXE bleiben. Diese Variante startet ohne zusätzlichen Entpackvorgang und hilft bei der Meldung „flate: corrupt input“.
- **Windows als Einzeldatei** – Alternativ `Neujahrsturnier-Windows.exe` in einem beschreibbaren Ordner starten. Sie entpackt die Programmdateien bei jedem Start temporär.
- **Mac:** `Neujahrsturnier-Mac-Universal.zip` im Finder entpacken und `Neujahrsturnier.app` öffnen.

Beende vor einem Wechsel die laufende App und sichere den kompletten Ordner **Turnierdaten**. Verwende für einen Probelauf eine separate Kopie. Bestehende Spielstände bleiben lesbar. Das [Release 2.1.2](https://github.com/Kaffeebude-Code/Tischtennistuniermanager/releases/tag/2.1.2) bleibt verfügbar.

### Was sich in 2.1.3 ändert

- **Ohne Zusatzeinzel** sind mindestens vier Aktive erforderlich. Bei sechs oder sieben Aktiven gibt es eine Viererbegegnung und zwei bzw. drei Freilose. Die App fragt vor mehreren Freilosen nach. Du kannst abbrechen und die Teilnahme anpassen. Ein Freilos lässt sich festlegen. Bei der Verlosung der übrigen haben Spieler mit den wenigsten Pausen Vorrang. Alle Freilose zählen als Pause mit der eingestellten Punktzahl. Die Spieler bleiben für die nächste Runde aktiv.
- Nach einem **Speicherfehler** bleibt die Eingabe in derselben Runde und im selben Satzfeld. Die abgewiesene Eingabe muss wiederholt werden.
- Beim Einfügen einer **zweispaltigen Meldeliste** aus Excel bleiben leere TTR-Felder leer. Die App fordert den fehlenden Wert vor dem Start an.
- **Sonderwertungen** lassen sich bis zum Turnierabschluss auch in früheren Runden über „Zurück zu Satzergebnissen“ aufheben. Fehlende Satzergebnisse ergänzt du vor der Übernahme.
- Die interne Wiederherstellung aus **Aktuell.turnier** bleibt aktiv. Bei einer fehlenden oder unlesbaren Hauptdatei ohne gültigen internen Stand lässt sich eine vorhandene **Vorher.turnier** im Turnierarchiv bewusst auswählen. Prüfe Datum, Turniernamen und Teilnehmerzahl. Die alte Datei kann zu einem anderen Turnier gehören.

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

## Nutzung von KI

Der Programmcode wurde mit künstlicher Intelligenz erzeugt.
Grundidee stammt von brifa19

---

<details>
<summary><strong>Für die Entwicklung · Einrichtung, Tests und Programmpakete</strong></summary>

### Lokal entwickeln

Für die Entwicklung brauchst du Node.js ab 22.12 und npm. Führe im Projektordner diese Befehle aus:

```sh
npm ci
npm test
npm run test:matrix
npm run build:pdf
npm run test:desktop
npm start
```

Die Tests simulieren Turniere, prüfen die Wertung und untersuchen Speicherfehler sowie die Wiederherstellung. Sie verwenden ausschließlich Testdaten. Spielstände, PDF-Ergebnisse und echte Teilnehmerlisten gehören nicht in die Versionsverwaltung.

### Programmpakete erstellen

| Befehl | Ergebnis |
| --- | --- |
| `npm run build:win` unter Windows x64 mit Go ab 1.24 | `dist/Neujahrsturnier-Windows-Direkt.zip` und `dist/Neujahrsturnier-Windows.exe` |
| `pwsh -File tests/windows-direct.ps1` nach dem Windows-Build | Öffnet das Hauptfenster aus der entpackten ZIP-Datei und prüft den Datenordner in einer temporären Kopie. |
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
