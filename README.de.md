# Hi75 Konfigurator

🇬🇧 [English version](README.md) · 🇩🇪 Deutsch

Ein schlanker Web-Konfigurator für die **Leobog Hi75** (kabelgebunden, RGB) – ähnlich wie VIA oder qmk.top, nur für das Originalprotokoll der Tastatur. Er läuft komplett im Browser, ohne Installation und ohne Treiber.

**➜ Direkt öffnen: https://steiner2.github.io/hi75-konfigurator/**

Die Oberfläche ist standardmäßig auf Englisch und lässt sich oben rechts auf Deutsch umschalten. Direkt auf Deutsch öffnen: https://steiner2.github.io/hi75-konfigurator/?lang=de

> ⚠️ Inoffizielles Projekt, nicht mit Leobog verbunden. Die Nutzung erfolgt auf eigene Gefahr. Vor größeren Änderungen am besten eine Sicherung herunterladen.

## Funktionen

- **Tastenbelegung** für die Standard-Ebene und die FN-Ebene, dargestellt im echten Hi75-Layout
  - normale Tasten, Kombinationen mit Strg/Shift/Alt/Win, Multimedia-Tasten
  - Tastatur-Funktionen (Helligkeit, Lichteffekt, Win-Sperre, Windows-/Mac-Modus …)
  - Zuweisen per Liste, Suche oder einfach durch Drücken der gewünschten Taste
  - Markierung von ungespeicherten Änderungen und Abweichungen von der Werkseinstellung
  - einzelne Tasten oder eine ganze Ebene auf Werkseinstellung zurücksetzen
- **Beleuchtung**: 18 eingebaute Effekte, Helligkeit, Tempo, 8 Farben oder aus
- **Sicherung** von Belegung und Licht als JSON-Datei, Wiederherstellen der Belegung

Noch nicht enthalten: Makros und Farben pro einzelner Taste.

## Voraussetzungen

- **Google Chrome oder Microsoft Edge** am Desktop (die Seite nutzt [WebHID](https://developer.mozilla.org/docs/Web/API/WebHID_API); Firefox und Safari unterstützen das nicht)
- Die Hi75 **per USB-Kabel** angeschlossen – über 2,4 GHz oder Bluetooth ist keine Konfiguration möglich
- Andere Programme, die die Tastatur ansteuern, **vollständig beendet** (z. B. SignalRGB, OpenRGB oder die Leobog-Software). Sonst kommen die Antworten der Tastatur durcheinander.

## Benutzung

1. Seite öffnen und auf **Verbinden** klicken.
2. Im Browser-Dialog den Eintrag **„Gaming Keyboard“** wählen.
3. Taste anklicken, neue Belegung wählen und mit **Übernehmen** speichern.

Die Änderungen werden direkt in der Tastatur gespeichert und bleiben auch an anderen PCs erhalten.

### Offline / lokal nutzen

Unter [Releases](https://github.com/Steiner2/hi75-konfigurator/releases) gibt es die App als ZIP. Entpacken und unter Windows `Hi75-Konfigurator.bat` starten (benötigt Python). Alternativ in einem beliebigen Webserver den Ordner `web/` ausliefern – WebHID funktioniert nur über `https://` oder `http://localhost`, nicht beim direkten Öffnen der Datei.

## Sicherheit

Mehrere Marken verwenden dieselbe USB-ID (`258A:010C`) für unterschiedliche Tastaturen, und falsche Befehle können eine Tastatur unbrauchbar machen. Deshalb:

- Die App fragt beim Verbinden die **Modellkennung** ab und arbeitet nur mit der Hi75 RGB (`03 00 00 00 00 9B`). Bei jeder anderen Kennung wird nichts geschrieben.
- Jede Änderung ist ein **Lesen–Ändern–Schreiben** der Daten, die die Tastatur selbst liefert. Danach wird **zurückgelesen** und verglichen.
- Firmware-Updates und Flashen sind bewusst **nicht** enthalten.
- Die Seite sendet keine Daten ins Internet.

## Unterstützte Geräte

| Gerät | USB-ID | Modellkennung | Status |
| --- | --- | --- | --- |
| Leobog Hi75 (kabelgebunden, RGB) | `258A:010C` | `0x9B` | unterstützt |

Andere Modelle derselben Familie (Hi75 `0xA2`, A75, Hi8, Hi86, Hi98 …) nutzen sehr wahrscheinlich dasselbe Protokoll, haben aber ein anderes Layout. Sie werden aus Sicherheitsgründen abgelehnt, bis jemand sie mit echter Hardware prüft. Beiträge sind willkommen.

## Technischer Hintergrund

Die Konfiguration läuft über Interface 1 der Tastatur (Usage Page `0xFF00`) mit Feature-Report `0x06` (520 Byte):

```
[06, cmd, sub, 00, Seiten, Seite, Länge_lo, Länge_hi, Daten × 512]
```

Lesen = `cmd | 0x80` senden, dann Feature-Report `0x06` abholen.

| Befehl | Inhalt |
| --- | --- |
| `02` | Modellkennung (6 Byte) |
| `03` | Tastenmatrix, `sub` = Ebene (128 × 4 Byte, Ende `00 00 5A A5`) |
| `04` | Konfiguration: Effekt, Standby, Helligkeit/Tempo/Farbe pro Effekt (128 Byte, Ende `5A A5`) |

Ein Tasteneintrag (4 Byte) beginnt mit dem Typ: `00` Taste (`00 Modifier 00 HID-Code`), `02` Multimedia, `07`/`08` Tastatur-Funktionen, `0D` FN-Taste, `00000000` deaktiviert.

Quellen:
- Tastenpositionen, Matrix-Indizes und Lichteffekte stammen aus der Gerätebeschreibung der offiziellen Software „LEOBOG ONE“ und wurden mit einer echten Hi75 abgeglichen.
- Das Protokoll ist unabhängig dokumentiert im Projekt [AULA-F75-Studio](https://github.com/lalitmeena04/AULA-F75-Studio) (MIT) für die baugleiche Plattform der AULA F75 sowie in den Notizen von [FightingControlCenter](https://github.com/shybruh/FightingControlCenter-FCC/blob/main/docs/PROTOCOL-SINOWEALTH.md). Der Code hier ist eine eigene Umsetzung in JavaScript.

## Projektstruktur

```
web/
  index.html    Oberfläche
  app.js        Logik der Oberfläche
  protocol.js   WebHID-Protokoll inkl. Sicherheitsprüfungen
  keycodes.js   Tastencodes und Funktionsnamen
  layout.js     Hi75-Layout und Werkseinstellungen
  i18n.js       Texte Deutsch/Englisch
  style.css
Hi75-Konfigurator.bat   lokaler Start unter Windows
```

Kein Build-Schritt nötig, die Dateien werden direkt ausgeliefert. Die GitHub-Pages-Seite wird bei jedem Push auf `main` automatisch aus `web/` veröffentlicht.

## Lizenz

[MIT](LICENSE). „Leobog“ und „Hi75“ sind Marken ihrer jeweiligen Inhaber.
