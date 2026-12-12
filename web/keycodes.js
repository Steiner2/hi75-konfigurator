// Key action words in big-endian notation as the LEOBOG ONE driver writes them (b0 = type):
//   00 mm k2 k1  keyboard (mm = modifier bits, k1 = HID usage)
//   02 00 hi lo  consumer / multimedia usage
//   07 .. / 08 ..  Leobog keyboard functions, 0D = FN key, 00000000 = disabled
// Names are either plain strings (same in all languages) or {de, en}.
(function () {
  "use strict";
  const L = (de, en) => ({ de, en });
  const P = (x) => window.I18N.pick(x);

  const HID = [
    [L("Buchstaben", "Letters"), [[0x04,"A"],[0x05,"B"],[0x06,"C"],[0x07,"D"],[0x08,"E"],[0x09,"F"],[0x0a,"G"],[0x0b,"H"],[0x0c,"I"],[0x0d,"J"],[0x0e,"K"],[0x0f,"L"],[0x10,"M"],[0x11,"N"],[0x12,"O"],[0x13,"P"],[0x14,"Q"],[0x15,"R"],[0x16,"S"],[0x17,"T"],[0x18,"U"],[0x19,"V"],[0x1a,"W"],[0x1b,"X"],[0x1c,"Y"],[0x1d,"Z"]]],
    [L("Zahlen", "Numbers"), [[0x1e,"1"],[0x1f,"2"],[0x20,"3"],[0x21,"4"],[0x22,"5"],[0x23,"6"],[0x24,"7"],[0x25,"8"],[0x26,"9"],[0x27,"0"]]],
    [L("Steuerung", "Control"), [[0x29,"Esc"],[0x28,"Enter"],[0x2a,"Backspace"],[0x2b,"Tab"],[0x2c,L("Leertaste","Space")],[0x39,"Caps Lock"],[0x65,L("Menü","Menu")],[0x46,L("Druck","Print Screen")],[0x47,L("Rollen","Scroll Lock")],[0x48,"Pause"]]],
    ["Navigation", [[0x49,L("Einfg","Insert")],[0x4c,L("Entf","Delete")],[0x4a,L("Pos1","Home")],[0x4d,L("Ende","End")],[0x4b,L("Bild ↑","Page Up")],[0x4e,L("Bild ↓","Page Down")],[0x52,"↑"],[0x51,"↓"],[0x50,"←"],[0x4f,"→"]]],
    [L("Satzzeichen (US-Position)", "Punctuation (US position)"), [[0x2d,"-"],[0x2e,"="],[0x2f,"["],[0x30,"]"],[0x31,"\\"],[0x33,";"],[0x34,"'"],[0x35,"`"],[0x36,","],[0x37,"."],[0x38,"/"],[0x64,"ISO < >"]]],
    [L("F-Tasten", "F keys"), [[0x3a,"F1"],[0x3b,"F2"],[0x3c,"F3"],[0x3d,"F4"],[0x3e,"F5"],[0x3f,"F6"],[0x40,"F7"],[0x41,"F8"],[0x42,"F9"],[0x43,"F10"],[0x44,"F11"],[0x45,"F12"],[0x68,"F13"],[0x69,"F14"],[0x6a,"F15"],[0x6b,"F16"],[0x6c,"F17"],[0x6d,"F18"],[0x6e,"F19"],[0x6f,"F20"],[0x70,"F21"],[0x71,"F22"],[0x72,"F23"],[0x73,"F24"]]],
    [L("Ziffernblock", "Numpad"), [[0x53,"Num Lock"],[0x54,"Num /"],[0x55,"Num *"],[0x56,"Num -"],[0x57,"Num +"],[0x58,"Num Enter"],[0x59,"Num 1"],[0x5a,"Num 2"],[0x5b,"Num 3"],[0x5c,"Num 4"],[0x5d,"Num 5"],[0x5e,"Num 6"],[0x5f,"Num 7"],[0x60,"Num 8"],[0x61,"Num 9"],[0x62,"Num 0"],[0x63,L("Num ,","Num .")]]],
  ];

  // Modifier bits in byte 1 (a modifier key on its own is only its bit). Third value = short form.
  const MODS = [[0x01,L("Strg","Ctrl")],[0x02,"Shift"],[0x04,"Alt"],[0x08,"Win"],[0x10,L("Strg rechts","Right Ctrl"),L("Strg","Ctrl")],[0x20,L("Shift rechts","Right Shift"),"Shift"],[0x40,"AltGr"],[0x80,L("Win rechts","Right Win"),"Win"]];

  const CONSUMER = [[0x00cd,"Play / Pause","Play"],[0x00b7,L("Stopp","Stop"),L("Stopp","Stop")],[0x00b6,L("Vorheriger Titel","Previous track"),"⏮"],[0x00b5,L("Nächster Titel","Next track"),"⏭"],
    [0x00e9,L("Lauter","Volume up"),"Vol +"],[0x00ea,L("Leiser","Volume down"),"Vol −"],[0x00e2,L("Stumm","Mute"),L("Stumm","Mute")],
    [0x006f,L("Bildschirm heller","Screen brighter"),L("Bild. +","Scr +")],[0x0070,L("Bildschirm dunkler","Screen dimmer"),L("Bild. −","Scr −")],[0x018a,"E-Mail","Mail"],
    [0x0192,L("Rechner","Calculator"),L("Rechner","Calc")],[0x0194,L("Arbeitsplatz","My computer"),"PC"],[0x0183,"Media Player","Media"],[0x0223,L("Browser Start","Browser home"),"Web ⌂"],
    [0x0224,L("Browser zurück","Browser back"),"Web ←"],[0x0225,L("Browser vor","Browser forward"),"Web →"],[0x0227,L("Browser neu laden","Browser refresh"),"Web ⟳"],[0x022a,L("Favoriten","Favourites"),"Fav."],[0x0221,L("Websuche","Web search"),L("Suche","Search")]];

  // Leobog keyboard functions, named after the Hi75 family manual and the LEOBOG ONE defaults.
  const FUNCS = [
    [0x08000000,L("Lichteffekt wechseln","Next light effect"),L("Effekt","Effect")],[0x08020000,L("Lichtfarbe wechseln","Next light colour"),L("Farbe","Colour")],
    [0x08030100,L("Helligkeit +","Brightness +"),L("Hell +","Bri +")],[0x08030200,L("Helligkeit −","Brightness −"),L("Hell −","Bri −")],
    [0x08040100,L("Lichttempo +","Light speed +"),L("Tempo +","Speed +")],[0x08040200,L("Lichttempo −","Light speed −"),L("Tempo −","Speed −")],
    [0x0700001c,L("Drehknopf-Licht wechseln","Knob light mode"),L("Knopf-Licht","Knob light")],[0x0700001d,L("Drehknopf drücken (Standard)","Knob press (default)"),L("Knopf","Knob")],
    [0x07000001,L("Win-Taste sperren","Lock Win key"),L("Win-Sperre","Win lock")],[0x07000018,L("Windows-Modus","Windows mode"),"Win"],[0x0700001a,L("Mac-Modus","Mac mode"),"Mac"],
    [0x07000019,L("Android-Modus","Android mode"),"Android"],[0x0700001b,L("iOS-Modus","iOS mode"),"iOS"],
    [0x07000004,L("Werkseinstellungen (gedrückt halten)","Factory reset (hold)"),"Reset"],
  ];

  const FN_KEY = 0x0d000000;

  const hidName = new Map(); HID.forEach(([, l]) => l.forEach(([c, n]) => hidName.set(c, n)));
  const consumerName = new Map(CONSUMER.map(([u, n, sh]) => [u, [n, sh]]));
  const funcName = new Map(FUNCS.map(([w, n, sh]) => [w, [n, sh]]));

  const keyboard = (mods, key) => (((mods & 255) << 16) | (key & 255)) >>> 0;
  const consumer = (u) => (0x02000000 | (u & 0xffff)) >>> 0;
  const de = () => window.I18N.lang === "de";

  function describe(v) {
    v >>>= 0;
    if (v === 0) return { text: de() ? "Deaktiviert" : "Disabled", short: "–", kind: "off" };
    const t = v >>> 24, b1 = (v >>> 16) & 255, b2 = (v >>> 8) & 255, b3 = v & 255;
    if (t === 0x00) {
      const mods = MODS.filter(([bit]) => b1 & bit);
      const keys = [b3, b2].filter(Boolean).map((c) => P(hidName.get(c)) || `${de() ? "Taste" : "Key"} 0x${c.toString(16)}`);
      const text = [...mods.map(([, n]) => P(n)), ...keys].join(" + ") || (de() ? "Keine" : "None");
      const short = [...mods.map(([, n, s]) => P(s ?? n)), ...keys].join("+");
      return { text, short, kind: mods.length + keys.length > 1 ? "combo" : "key" };
    }
    if (t === 0x02) { const [n, sh] = consumerName.get(v & 0xffff) || [`Media 0x${(v & 0xffff).toString(16)}`, "Media"]; return { text: P(n), short: P(sh), kind: "media" }; }
    if (v === FN_KEY) return { text: "FN", short: "FN", kind: "fn" };
    if (funcName.has(v)) { const [n, sh] = funcName.get(v); return { text: P(n), short: P(sh), kind: "func" }; }
    if (t === 0x03) return { text: `${de() ? "Makro" : "Macro"} ${b3 + 1}`, short: `M${b3 + 1}`, kind: "func" };
    return { text: `${de() ? "Sonderfunktion" : "Special function"} 0x${v.toString(16).padStart(8, "0")}`, short: de() ? "Sonder" : "Special", kind: "func" };
  }

  // KeyboardEvent.code -> HID usage (for "press a key to assign")
  const CODE = {
    Escape:0x29,Enter:0x28,Backspace:0x2a,Tab:0x2b,Space:0x2c,CapsLock:0x39,ContextMenu:0x65,PrintScreen:0x46,ScrollLock:0x47,Pause:0x48,
    Insert:0x49,Delete:0x4c,Home:0x4a,End:0x4d,PageUp:0x4b,PageDown:0x4e,ArrowUp:0x52,ArrowDown:0x51,ArrowLeft:0x50,ArrowRight:0x4f,
    Minus:0x2d,Equal:0x2e,BracketLeft:0x2f,BracketRight:0x30,Backslash:0x31,Semicolon:0x33,Quote:0x34,Backquote:0x35,Comma:0x36,Period:0x37,Slash:0x38,IntlBackslash:0x64,
    NumLock:0x53,NumpadDivide:0x54,NumpadMultiply:0x55,NumpadSubtract:0x56,NumpadAdd:0x57,NumpadEnter:0x58,NumpadDecimal:0x63,
  };
  for (let i = 0; i < 26; i++) CODE["Key" + String.fromCharCode(65 + i)] = 0x04 + i;
  for (let i = 1; i <= 9; i++) CODE["Digit" + i] = 0x1d + i;
  CODE.Digit0 = 0x27;
  for (let i = 1; i <= 24; i++) CODE["F" + i] = i <= 12 ? 0x39 + i : 0x5b + i;
  for (let i = 1; i <= 9; i++) CODE["Numpad" + i] = 0x58 + i;
  CODE.Numpad0 = 0x62;
  const MOD_CODE = { ControlLeft:0x01, ShiftLeft:0x02, AltLeft:0x04, MetaLeft:0x08, ControlRight:0x10, ShiftRight:0x20, AltRight:0x40, MetaRight:0x80 };

  window.KC = { HID, MODS, CONSUMER, FUNCS, FN_KEY, keyboard, consumer, describe, CODE, MOD_CODE, P };
})();
