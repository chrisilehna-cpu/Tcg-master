TCG MASTER v0.2

NEU:
- OCR-gestützter Kartenscanner: Foto aufnehmen oder auswählen, Texterkennung und Vorschläge für Name/Kartennummer.
- Optionale Datenbanksuche bei YGOPRODeck und Pokémon TCG API.
- Verbesserte Starthand-Simulation mit wählbarer Zielkarte.
- Simulierte und mathematisch berechnete Wahrscheinlichkeit, mindestens eine Kopie einer Zielkarte auf der Starthand zu haben.
- PWA-Cacheversion aktualisiert.

START:
1. ZIP entpacken.
2. index.html am PC im Browser öffnen.
3. Für Android-Kamera, OCR und PWA-Installation über HTTPS hosten (z.B. eigener Webspace oder lokaler Entwicklungsserver mit HTTPS).
4. Für OCR und externe Kartendatenbankabfragen ist Internet erforderlich.

WICHTIG:
- OCR ist eine Erkennungshilfe, keine garantierte Identifikation. Bitte Treffer kontrollieren.
- Daten bleiben lokal im Browser. Es gibt weiterhin keine geräteübergreifende Cloud-Synchronisation.
- Regelprüfung, offizielle Banlist-Prüfung, automatische Marktpreise und vollständige Spielsimulationen sind noch nicht enthalten.
- Regelmäßige JSON-Backups erstellen.

VERSION 0.3 – Premium-Binder
Vor dem Wechsel in v0.2 ein JSON-Backup exportieren. ZIP vollständig entpacken, index.html öffnen; für Android/PWA HTTPS-Hosting verwenden. Backup bei Bedarf importieren.
Premium-Binder: Produkt-ID der exakten Cardmarket-Edition über Preis / Produkt-ID / Verlauf eintragen. Preise aktualisieren versucht den Abruf offizieller JSON-Preisdateien; falls Browser oder Anbieter den Abruf blockiert, die Datei über den Link herunterladen und importieren. Alternativ Trendpreis und Datum manuell erfassen. Keine sprach- oder zustandsspezifischen Live-Angebote. Preisverlauf benötigt mehrere datierte Importe. Verkaufssignale sind Hinweise, keine Gewinnprognosen. Keine Hintergrundbenachrichtigungen oder Cloud-Synchronisation. Kartenbilder aus vorhandenen Fotos; keine garantierte automatische Bilderkennung. Deck- und Scannerfunktionen wie v0.2.

Professional Preview (Entwicklungsstand, nicht fertige v1.0):
Neue Navigation: Wunschliste & Analyse, Turnier & Training. Wunschpreise und aktuelle Preise manuell pflegen; persönliche Binder als Zuordnungen; überschüssige Exemplare anhand des maximalen Einzeldeckbedarfs; Kaufradar bei mindestens 20% Rückgang in 7 Tagen. Turnierbereich: Größen-/Bestandsprüfung, zufällige Trainingshand, LP-Zähler, Matchhistorie. Keine vollständige Banlist, kein KI-Gegner, keine Cloud, keine native EXE/APK. Vor Wechsel JSON-Backup exportieren. Live-APIs und Gerätefunktion nicht getestet. JavaScript syntaktisch geprüft.

Professional RC1: Decklabor mit namensbasierter Kopienprüfung, manuell importierbarer TCG-Limitliste, Text-Deckexport, gespeicherten Side-Plänen und zufälligem Unterbrechungstraining. Keine vollständige v1.0: kein automatischer Regelgegner, keine native App, keine Cloud, keine vollständige Formatprüfung. Limitliste muss vom Nutzer gepflegt werden. Preisabruf weiterhin abhängig von externen Quellen.
