# Hi75 Configurator

🇬🇧 English · 🇩🇪 [Deutsche Version](README.de.md)

A lightweight web configurator for the **Leobog Hi75** (wired, RGB) – similar to VIA or qmk.top, but for the keyboard's original protocol. It runs entirely in the browser, with no installation and no driver.

**➜ Open it: https://steiner2.github.io/hi75-konfigurator/**

The interface is in English by default and also available in German (switch in the top right).

> ⚠️ Unofficial project, not affiliated with Leobog. Use at your own risk. Download a backup before making larger changes.

## Features

- **Key mapping** for the base layer and the FN layer, shown in the real Hi75 layout
  - regular keys, combinations with Ctrl/Shift/Alt/Win, multimedia keys
  - keyboard functions (brightness, light effect, Win lock, Windows/Mac mode …)
  - assign from a list, by search, or simply by pressing the key you want
  - highlights unsaved changes and differences from the factory defaults
  - reset single keys or a whole layer to factory defaults
- **Lighting**: 18 built-in effects, brightness, speed, 8 colours, or off
- **Backup** of key mapping and lighting as a JSON file, restore of the key mapping

Not included yet: macros and per-key colours.

## Requirements

- **Google Chrome or Microsoft Edge** on desktop (the page uses [WebHID](https://developer.mozilla.org/docs/Web/API/WebHID_API); Firefox and Safari do not support it)
- The Hi75 connected **with the USB cable** – configuration over 2.4 GHz or Bluetooth is not possible
- Other programs that control the keyboard **fully closed** (e.g. SignalRGB, OpenRGB or the Leobog software). Otherwise the keyboard's responses get mixed up.

## Usage

1. Open the page and click **Connect**.
2. In the browser dialog choose **“Gaming Keyboard”**.
3. Click a key, choose the new mapping and save with **Apply**.

Changes are stored in the keyboard itself and stay in place on other computers.

### Offline / local use

The [Releases](https://github.com/Steiner2/hi75-konfigurator/releases) page has the app as a ZIP. Extract it and run `Hi75-Konfigurator.bat` on Windows (requires Python). Alternatively serve the `web/` folder with any web server – WebHID only works over `https://` or `http://localhost`, not when opening the file directly.

## Safety

Several brands use the same USB id (`258A:010C`) for different keyboards, and wrong commands can make a keyboard unusable. Therefore:

- On connect the app reads the **model id** and only works with the Hi75 RGB (`03 00 00 00 00 9B`). For any other id nothing is written.
- Every change is a **read–modify–write** of the data the keyboard itself returns, followed by a **readback** and comparison.
- Firmware updates and flashing are deliberately **not** included.
- The page sends no data to the internet.

## Supported devices

| Device | USB id | Model id | Status |
| --- | --- | --- | --- |
| Leobog Hi75 (wired, RGB) | `258A:010C` | `0x9B` | supported |

Other models of the same family (Hi75 `0xA2`, A75, Hi8, Hi86, Hi98 …) very likely use the same protocol but have a different layout. For safety they are refused until someone verifies them on real hardware. Contributions are welcome.

## Technical background

Configuration uses interface 1 of the keyboard (usage page `0xFF00`) with feature report `0x06` (520 bytes):

```
[06, cmd, sub, 00, pages, page, len_lo, len_hi, data × 512]
```

Read = send `cmd | 0x80`, then fetch feature report `0x06`.

| Command | Content |
| --- | --- |
| `02` | Model id (6 bytes) |
| `03` | Key matrix, `sub` = layer (128 × 4 bytes, ends with `00 00 5A A5`) |
| `04` | Configuration: effect, sleep, brightness/speed/colour per effect (128 bytes, ends with `5A A5`) |

A key entry (4 bytes) starts with its type: `00` key (`00 modifiers 00 HID usage`), `02` multimedia, `07`/`08` keyboard functions, `0D` FN key, `00000000` disabled.

Sources:
- Key positions, matrix indices and light effects come from the device description of the official “LEOBOG ONE” software and were checked against a real Hi75.
- The protocol is documented independently by [AULA-F75-Studio](https://github.com/lalitmeena04/AULA-F75-Studio) (MIT) for the identical AULA F75 platform and in the notes of [FightingControlCenter](https://github.com/shybruh/FightingControlCenter-FCC/blob/main/docs/PROTOCOL-SINOWEALTH.md). The code here is an independent JavaScript implementation.

## Project structure

```
web/
  index.html    interface
  app.js        interface logic
  protocol.js   WebHID protocol incl. safety checks
  keycodes.js   key codes and function names
  layout.js     Hi75 layout and factory defaults
  i18n.js       German/English texts
  style.css
Hi75-Konfigurator.bat   local start on Windows
```

No build step needed; the files are served as they are. The GitHub Pages site is published automatically from `web/` on every push to `main`.

## License

[MIT](LICENSE). “Leobog” and “Hi75” are trademarks of their respective owners.
