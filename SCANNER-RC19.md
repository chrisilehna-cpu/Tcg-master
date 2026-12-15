# TCG Master RC19 — visueller Yu-Gi-Oh!-Scanner
Die App verwendet die vorhandene lokale Sammlung und denselben LocalStorage-Schlüssel.
Die bisherige OCR bleibt als Rückfall erhalten; Pokémon wird nicht verändert.

## Modelle und Daten
- Unveränderte ONNX-Modelle Cornelius 2.12 und Milo 1.0.0 von [CollectorVision](https://github.com/HanClinto/CollectorVision), Modellquellen: [Cornelius](https://huggingface.co/HanClinto/cornelius), [Milo](https://huggingface.co/HanClinto/milo). Lizenz der Modelle und des upstream-Projekts: AGPL-3.0; [Lizenztext / Quellcode](https://github.com/HanClinto/CollectorVision/blob/main/LICENSE).
- [CollectorVisionCatalog](https://github.com/HanClinto/CollectorVisionCatalog), TCGplayer-Yu-Gi-Oh!-Bildvektoren, v70, 45.351 englischsprachige Referenzausgaben vom 8. Dezember 2026. Abgleich mit vorhandenem YGOPRODeck-Metadatenkatalog. Der Modell- und Bildindex-Abruf erfolgt unverändert von den jeweiligen Quellen, mit SHA-256-/Längenprüfung. Die Kartenfotos verbleiben im Browser. ONNX Runtime Web 1.22.0 (MIT) wird von jsDelivr geladen.
- Initialer Download ca. 30 MB einschließlich WebAssembly; CacheStorage für Modell und Index. Kein externer Dienst erhält die Fotoaufnahme.

## Prüfschritte
1. Modelltests in Python und echte Chromium/WASM-Worker-Tests mit vier aus den vorhandenen Benutzer-Screenshots ausgeschnittenen Kartenfotos und Nummernregionen: Taketomborg LED8-DE011 zweimal und Kauz & Schlossvogel RA02-DE006 zweimal, jeweils richtige Identität und richtige Nummer.
2. Echter Browser-Test mit der vorhandenen Anwendung, lokaler Katalogzuordnung, Ausgabeauswahl, Raritätsauswahl und Speichern: beide Kartenarten je zweimal hinzugefügt, jeweils ein Sammlungseintrag mit Menge 2.
3. Zehn zusätzliche heruntergeladene YGOPRODeck-Referenzbilder mit künstlichem Hintergrund und leichter Rotation: richtige Kartenidentität bei 10/10; keine Aussage über Druckausgaben oder die Genauigkeit in der realen Kamera.
4. Mobilgerät-/Originalkamera-Test durch den Eigentümer steht aus. Die vier vorhandenen Screenshots sind nicht vier verschiedene Karten. Der visuelle Index ist experimentell. Bei unklarer Ausgabe bleibt eine Auswahl der tatsächlichen Katalogausgaben möglich; Rarität und Auflage lassen sich nicht grundsätzlich aus dem Artwork bestimmen. Deutsch ist als Kartensprache voreingestellt.
