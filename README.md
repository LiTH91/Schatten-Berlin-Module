# Schatten-Berlin 2080

Interaktive Stadtkarte von Berlin im Jahr 2080 für Shadowrun, als Modul für Foundry VTT 13 und 14. Ein Knopf öffnet die Karte in einem Fenster, für die Spielleitung und für die Spieler.

**Testfassung:** Bitte zuerst in einer leeren Testwelt ausprobieren.

## Installieren

1. Im Startfenster von Foundry „Add-on Modules“ und dort „Install Module“ anklicken.
2. Unten bei „Manifest URL“ diese Adresse einfügen und „Install“ anklicken:
   ```
   https://raw.githubusercontent.com/LiTH91/Schatten-Berlin-Module/main/module.json
   ```
3. Die Welt öffnen und unter „Module verwalten“ Schatten-Berlin 2080 einschalten.

Der Knopf mit den Hochhäusern steht links bei den Token-Werkzeugen und ein zweites Mal rechts oben bei den Journalen.

## Was enthalten ist

- Karte mit Bezirken, Straßennetz, Bahnlinien und den Namen der Orte
- Suche, Filter nach Art des Ortes und vier Färbungen der Bezirke
- Eigene Figuren: Jeder Spieler bewegt seinen Charakter, die Spielleitung alle. NSCs kann sie vor den Spielern verbergen.
- Entfernungen in Kilometern auf der Straße oder als Luftlinie, beim Ziehen einer Figur und mit „Messen“, dazu ungefähre Reisezeiten zu Fuß, mit der M-Bahn, mit Auto, Motorrad und Flugtaxi
- Szenen an Orten: Die Spielleitung verknüpft Orte mit ihren Szenen. Kommt dort die Figur eines Spielers an, wird sie gefragt, ob die Szene für alle aufgeht oder nur für die, die dort sind.
- Eigene Orte: Die Spielleitung setzt Orte dazu, mit Text für alle, Text nur für sich, Bild und Szene. Spieler sehen sie erst, wenn sie freigegeben sind.
- Notizen der Runde: Jeder schreibt Notizen an Orte oder als Stecknadel auf die Karte, für alle oder nur für sich. Private Notizen sind ausgeblendet, aber nicht verschlüsselt.
- Spielbare Karten (Foundry 14): Szenen mit einer Ebene je Etage, Wänden, Türen und Licht. Auch sie kommen aus einem eigenen Paket, das nicht hier liegt. Zusatzpakete bringen weitere Karten mit, auch außerhalb Berlins. Manche Karten haben kurze Erklärungen für die Spieler, die sie per Doppelklick auf ein Buch lesen, sobald die Szene für sie offen ist.
- Schnelleres Anmelden: Eine spielbare Karte wird erst zur Szene, wenn sie jemand braucht. Verlassene Karten liegen samt Figuren, Türen und Nebel in einem Kompendium und kommen beim nächsten Öffnen zurück.
- Allzweck-Karten: Für Orte ohne eigene Karte wählt die Spielleitung auf der Seite des Orts eine passende aus, etwa Kneipe, Laden oder Hinterhof. Jeder Ort bekommt seine eigene Szene. Auch sie kommen aus einem eigenen Paket.
- Stimmungsbilder: Für Orte ohne eigene Karte lässt die Spielleitung ein Bild als Szene aufgehen, ein eigenes oder eines aus einem eigenen Paket. Kommt es dort zum Kampf, wechselt sie mit einem Klick auf die Allzweck-Karte des Orts.
- Kommlink: Das Fenster sieht aus wie das Kommlink der eigenen Figur. Darin gibt es Nachrichten und Anrufe zwischen Spielleitung, Spielern und ihren Connections, auch in Gruppen. Sechs Modelle haben eine eigene Oberfläche. Kontakte lassen sich umbenennen, und Spieler speichern auch Kommcodes von Leuten, die nicht im Charakterbogen stehen. Gesendete Nachrichten lassen sich nachträglich bearbeiten und tragen dann den Vermerk „bearbeitet“, ihr Text lässt sich markieren und kopieren. Die Spielleitung kann mitlesen.
- Standorte und Reaktionen: An eine Nachricht lässt sich ein Ort, ein Punkt auf der Karte oder die eigene Position hängen. Ein Klick darauf zeigt die Stelle auf der Stadtkarte. Auf Nachrichten antwortet man auch mit einem von 53 eigenen Emojis, ohne Ton und ohne Meldung.
- Astral- und Matrixansicht: Magier und Decker schalten auf spielbaren Karten selbst um, sobald die Spielleitung die Ansicht für die Karte aufgedeckt hat. Geister, Hüter, IC und Ähnliches deckt sie einzeln auf.
- Gemeinsame Sicht: Auf spielbaren Karten sehen alle Spieler, was die Figuren ihrer Mitspieler sehen. Die Spielleitung schaltet das je Karte aus.
- Ein- und Ausgänge: Verlässt das Token eines Spielers eine spielbare Karte, geht bei ihm die Stadtkarte auf, und seine Figur steht dort am Ort. Geht die Szene eines Ortes auf, stehen die Angekommenen am Eingang.
- Figuren (System Shadowrun 6th Edition): NPC-Akteure für Passanten, Arbeiter, Gäste und Gegner, je Token einer. Auch sie kommen aus einem eigenen Paket, das nicht hier liegt.
- Karte beleben: Ein Knopf für die Spielleitung verteilt passende Figuren auf der offenen spielbaren Karte und räumt sie wieder weg.
- Sammelpaket: Karten und Figuren lassen sich auch in einer einzigen ZIP-Datei laden.
- Neue Fassungen: Nach dem Laden eines neueren Pakets zeigt das Modul, welche Karten und Figuren der Welt veraltet sind. Erneuert wird, was die Spielleitung anhakt. Token bleiben dabei stehen. Pakete können auch eigene Orte der Runde mitbringen. Makros braucht es dafür keine.
- Datum für alle und eigene Notizen der Spielleitung, gespeichert in der Welt

Texte, Bilder und Grundrisse aus den Quellenbüchern sind **nicht** enthalten und werden hier auch nicht angeboten. Sie kommen aus einem eigenen Paket, das die Spielleitung in der Karte über „Paket laden“ einspielt. Ohne Paket zeigt die Karte Namen, Lage und Farben.

## Rechte

Inoffizielles Fanprojekt, ohne Verbindung zu den Rechteinhabern von Shadowrun. Namen und Marken gehören ihren Inhabern.

- Straßen, Gewässer und Gleise (`karte/netz.js`, `karte/wegenetz.js`): © OpenStreetMap-Mitwirkende über Overture Maps, verändert, [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
- Symbole: Font Awesome Free (CC BY 4.0)
- Schriften: Barlow, Barlow Condensed, Saira und Saira Stencil One (SIL Open Font License 1.1, siehe `karte/schriften/OFL.txt`), dazu Alegreya Sans, Familjen Grotesk, Jersey 15, Jura, Marcellus, Michroma und Zen Kaku Gothic New (ebenso, siehe `schriften/OFL.txt`)
