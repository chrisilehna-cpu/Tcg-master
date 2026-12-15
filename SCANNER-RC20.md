# RC20 – Folienkarten und Setnummern
Der Bilddetektor hatte bei einem stark folierten Kartenfoto die quadratische Illustration als vollständige Karte erkannt. RC20 prüft das Seitenverhältnis und vergleicht bei schwachen oder unplausiblen Ausschnitten auch das unveränderte Foto sowie leicht seitlich beschnittene, auf Kartengröße normalisierte Varianten. Der Modell-/Bildindexabruf ist unverändert. Fotos bleiben lokal.

Der untere Motivrand kann mit dem Rand des Textkastens verwechselt werden. Bei nicht eindeutig passender Nummer werden daher zusätzlich zwei höher angesetzte Ausschnitte verglichen. Eine etwas schwächere Nummernübereinstimmung wird nur bei übereinstimmenden Ergebnissen beider Ansichten bestätigt. Bei unsicherer Ausgabe wird das Kartenmotiv angezeigt, der Nutzer muss die gedruckte Nummer ausdrücklich bestätigen, bevor Hinzufügen möglich ist. Unklare Bildtreffer können als auswählbare Vorschläge neben der OCR angezeigt werden. Fehler des Bildvergleichs bleiben in den Diagnoseinformationen sichtbar.

Für Browser mit anderen Systemschriften gibt es die eingebettete, verkleinerte Schrift TCG Code Serif (aus Liberation Serif, umbenannt; SIL OFL 1.1, siehe FONT-LICENSE.txt). Sie ist nur ein Fallback für schwache Nummernergebnisse. Der vorhandene Systemschriftvergleich bleibt der erste Versuch.

## Prüfung
- Neu: Fotoausschnitt aus dem Benutzer-Screenshot des folierten Geschwindigkeitsroid Terrorkreisel (MP24-DE040). Vollständiger Browser-Scan einschließlich Datenbankzuordnung, Ausgabe, Rarität Quarter Century Secret Rare und Speicherung erfolgreich. Kein Test des Originalfotos direkt vom Telefon.
- Vier frühere Screenshot-Ausschnitte (zwei verschiedene Karten) und separate Nummernregionen: wieder korrekte Karten/Setnummern; doppeltes Hinzufügen: Menge 2 je Karte.
- Zehn weitere Referenzbilder mit simuliertem Hintergrund/leichter Rotation: Kartenname erkannt. Kein Beleg für die Genauigkeit aller Karten oder aller realen Fotos.
- Erzwungener unsicherer Setnummern-Fall: Hinzufügen bleibt deaktiviert, keine Speicherung ohne ausdrückliche Bestätigung; nach Bestätigung Speicherung möglich.
- LocalStorage-Sammlungsschlüssel und existierende Kartendaten bleiben unverändert. Modelle und Referenzindex wie in SCANNER-RC19.md dokumentiert.
