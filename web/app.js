(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) if (c != null) n.append(c.nodeType ? c : document.createTextNode(c));
    return n;
  };
  const T = (...a) => window.I18N.t(...a);
  const de = () => window.I18N.lang === "de";
  const { describe, keyboard, consumer, FN_KEY, P } = window.KC;
  const LAYOUT = window.HI75_LAYOUT, DEF = window.HI75_DEFAULTS, OFF = window.HI75_OFF;
  const KNOB = LAYOUT.find((k) => k.name === "Wheel");
  Object.assign(KNOB, { x: 620, y: 24, w: 36, h: 36 });

  // Key caps and names per language (layout.js uses the driver's English key names).
  const CAP = {
    de: { Backspace: "⌫", CapsLock: "Caps", LShift: "Shift", RShift: "Shift", LCtrl: "Strg", RCtrl: "Strg", LWin: "Win", LAlt: "Alt", RAlt: "AltGr",
      Space: "", Delete: "Entf", PgUp: "Bild↑", PgDn: "Bild↓", End: "Ende", Up: "↑", Down: "↓", Left: "←", Right: "→", Wheel: "◎" },
    en: { Backspace: "⌫", CapsLock: "Caps", LShift: "Shift", RShift: "Shift", LCtrl: "Ctrl", RCtrl: "Ctrl", LWin: "Win", LAlt: "Alt", RAlt: "AltGr",
      Space: "", Delete: "Del", PgUp: "PgUp", PgDn: "PgDn", End: "End", Up: "↑", Down: "↓", Left: "←", Right: "→", Wheel: "◎" },
  };
  const NAME_DE = { Backspace: "Rücktaste", CapsLock: "Feststelltaste", LShift: "Shift links", RShift: "Shift rechts", LCtrl: "Strg links", RCtrl: "Strg rechts",
    LWin: "Win", LAlt: "Alt", RAlt: "AltGr", Space: "Leertaste", Delete: "Entf", PgUp: "Bild ↑", PgDn: "Bild ↓", End: "Ende", Up: "Pfeil ↑", Down: "Pfeil ↓",
    Left: "Pfeil ←", Right: "Pfeil →", Wheel: "Drehknopf" };
  const NAME_EN = { Wheel: "Knob", PgUp: "Page Up", PgDn: "Page Down", LShift: "Left Shift", RShift: "Right Shift", LCtrl: "Left Ctrl", RCtrl: "Right Ctrl",
    LWin: "Win", LAlt: "Alt", RAlt: "AltGr", Up: "Arrow ↑", Down: "Arrow ↓", Left: "Arrow ←", Right: "Arrow →" };
  const capOf = (k) => CAP[window.I18N.lang][k.name] ?? k.name;
  const nameOf = (k) => (de() ? NAME_DE : NAME_EN)[k.name] ?? k.name;
  const layerName = () => T(state.layer === 0 ? "layer.baseShort" : "layer.fnShort");

  // Effects from LedOpt rows of Dev/kb/RGB/KB.ini: [hw id, name, speed, brightness, colour]; slot = row index.
  const L = (d, e) => ({ de: d, en: e });
  const EFFECTS = [
    [1,L("Dauerlicht","Static"),0,1,1],[2,L("Atmen","Breathing"),1,1,1],[3,L("Regenbogen","Rainbow"),1,1,0],[4,L("Wegblitzen","Flash away"),1,1,1],
    [5,L("Regentropfen","Raindrops"),1,1,1],[6,L("Regenbogen-Rad","Rainbow wheel"),1,1,1],[7,L("Wellen","Ripples"),1,1,1],[8,L("Sternenfunkeln","Stars twinkle"),1,1,1],
    [9,L("Schatten","Shadow disappear"),1,1,1],[10,L("Retro-Schlange","Retro snake"),1,1,1],[11,L("Neon-Strom","Neon stream"),1,1,1],[12,L("Reaktion","Reaction"),1,1,1],
    [13,L("Sinuswelle","Sine wave"),1,1,1],[14,L("Scannen","Scanning"),1,1,1],[15,L("Windmühle","Windmill"),1,1,0],[16,L("Farbwasserfall","Colour waterfall"),1,1,0],
    [17,L("Erblühen","Blossoming"),1,1,0],[18,L("Sturm","Storm"),1,1,1],
  ].map(([hw, name, speed, light, color], slot) => ({ hw, name, speed, light, color, slot }));
  const COLORS = [[L("Rot","Red"),"#ff3b3b"],[L("Grün","Green"),"#3bff6b"],[L("Blau","Blue"),"#3b7bff"],["Cyan","#3bf0ff"],["Magenta","#ff3bf0"],
    [L("Gelb","Yellow"),"#ffe53b"],[L("Weiß","White"),"#ffffff"],[L("Bunt","Colourful"),"conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"]];

  const state = {
    kb: null, layer: 0, selected: null, tab: "keys",
    layers: [null, null], pending: [new Map(), new Map()], config: null, light: null, busy: false,
  };

  // ---------------------------------------------------------------- helpers
  const toast = (msg, kind = "info") => {
    const t = el("div", { class: `toast ${kind}` }, msg);
    $("#toasts").append(t); setTimeout(() => t.remove(), kind === "error" ? 9000 : 4000);
  };
  const logLine = (m) => { const l = $("#log"); l.textContent = `${new Date().toLocaleTimeString()}  ${m}\n` + l.textContent.slice(0, 6000); };
  const current = (layer, key) => {
    const p = state.pending[layer];
    if (p.has(key.led)) return p.get(key.led);
    return state.layers[layer] ? window.Hi75.wordAt(state.layers[layer], key.led) : null;
  };
  const deviceValue = (layer, key) => state.layers[layer] ? window.Hi75.wordAt(state.layers[layer], key.led) : null;
  const defaultValue = (layer, key) => (layer === 0 ? DEF.base : DEF.fn)[LAYOUT.indexOf(key)];

  async function guarded(opKey, fn) {
    if (state.busy) return;
    state.busy = true; render();
    try { await fn(); }
    catch (e) { console.error(e); toast(`${T(opKey)}: ${e.message || e}`, "error"); logLine(`${T("msg.error")} ${T(opKey)}: ${e.message || e}`); }
    finally { state.busy = false; render(); }
  }

  // ---------------------------------------------------------------- device
  async function connect(dev) {
    await guarded("op.connect", async () => {
      const kb = dev || await window.Hi75.request();
      kb.log = logLine;
      try {
        await kb.open();
        logLine(T("msg.connected", kb.identity));
        await readAll(kb);
      } catch (e) { await kb.close().catch(() => {}); throw e; }
      state.kb = kb;
      toast(T("msg.connectedToast"), "ok");
    });
  }

  async function readAll(kb = state.kb) {
    state.layers[0] = await kb.readLayer(0);
    state.layers[1] = await kb.readLayer(1);
    state.config = await kb.readConfig();
    state.pending = [new Map(), new Map()];
    loadLight();
  }

  function loadLight() {
    const c = state.config; if (!c) return;
    const eff = EFFECTS.find((e) => e.hw === c[OFF.EFFECT]);
    const slot = eff ? eff.slot : 0;
    state.light = { hw: eff ? eff.hw : 1, off: c[OFF.EFFECT] === 0, ...slotValues(slot) };
  }
  function slotValues(slot) {
    const c = state.config;
    return { bri: c[OFF.SLOTS + 2 * slot], spd: c[OFF.SLOTS + 2 * slot + 1] >> 4, col: c[OFF.SLOTS + 2 * slot + 1] & 15 };
  }

  async function applyKeys() {
    const changes = state.pending.reduce((n, p) => n + p.size, 0);
    if (!changes) return;
    const baseHasFn = LAYOUT.some((k) => current(0, k) === FN_KEY);
    if (!baseHasFn && !confirm(T("msg.noFn"))) return;
    await guarded("op.save", async () => {
      for (const layer of [0, 1]) {
        if (!state.pending[layer].size) continue;
        state.layers[layer] = await state.kb.writeLayer(layer, state.pending[layer]);
        state.pending[layer] = new Map();
      }
      toast(T("msg.saved", changes), "ok");
    });
  }

  async function applyLight() {
    const Lt = state.light;
    await guarded("op.light", async () => {
      state.config = await state.kb.writeConfig((c) => {
        if (Lt.off) { c[OFF.EFFECT] = 0; c[OFF.CUSTOM] = 0; return; }
        const eff = EFFECTS.find((e) => e.hw === Lt.hw);
        c[OFF.CUSTOM] = 0; c[OFF.EFFECT] = eff.hw;
        c[OFF.SLOTS + 2 * eff.slot] = Math.max(0, Math.min(4, Lt.bri));
        c[OFF.SLOTS + 2 * eff.slot + 1] = (Math.max(0, Math.min(4, Lt.spd)) << 4) | Math.max(0, Math.min(7, Lt.col));
      });
      loadLight();
      toast(T("msg.lightSaved"), "ok");
    });
  }

  function setPending(key, value) {
    const p = state.pending[state.layer];
    if (value === deviceValue(state.layer, key)) p.delete(key.led); else p.set(key.led, value >>> 0);
    render();
  }

  // ---------------------------------------------------------------- backup
  function exportBackup() {
    if (!state.layers[0]) return;
    const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
    const data = { device: "Leobog Hi75 RGB", identity: state.kb.identity, created: new Date().toISOString(),
      config: hex(state.config), layer0: hex(state.layers[0]), layer1: hex(state.layers[1]) };
    const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" })),
      download: `hi75-backup-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  }
  async function importBackup(file) {
    const d = JSON.parse(await file.text());
    if (d.identity !== state.kb.identity || !/^[0-9a-f]{1024}$/.test(d.layer0) || !/^[0-9a-f]{1024}$/.test(d.layer1)) throw new Error(T("msg.backupWrong"));
    const words = (h) => { const m = new Map(); for (let i = 0; i < 127; i++) m.set(i, parseInt(h.slice(i * 8, i * 8 + 8), 16)); return m; };
    state.pending = [new Map(), new Map()];
    for (const layer of [0, 1]) {
      const w = words(d[`layer${layer}`]);
      for (const k of LAYOUT) { const v = w.get(k.led); if (v !== window.Hi75.wordAt(state.layers[layer], k.led)) state.pending[layer].set(k.led, v); }
    }
    state.tab = "keys";
    toast(T("msg.backupLoaded"), "ok");
    render();
  }

  // ---------------------------------------------------------------- render
  function render() {
    const connected = !!state.kb;
    $("#status").className = `status ${connected ? "on" : ""}`;
    $("#status").textContent = T(connected ? "status.on" : "status.off");
    $("#connect").hidden = connected || !window.Hi75.supported();
    $("#tabs").hidden = !connected;
    document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));
    $("#intro").hidden = connected;
    document.body.classList.toggle("busy", state.busy);
    if (!connected) return;
    $("#keys").hidden = state.tab !== "keys";
    $("#light").hidden = state.tab !== "light";
    $("#info").hidden = state.tab !== "info";
    if (state.tab === "keys") renderKeys();
    if (state.tab === "light") renderLight();
    if (state.tab === "info") renderInfo();
  }

  function renderKeys() {
    document.querySelectorAll("#layerSwitch button").forEach((b) => b.classList.toggle("active", +b.dataset.layer === state.layer));
    const board = $("#board"); board.replaceChildren();
    for (const k of LAYOUT) {
      const v = current(state.layer, k), d = describe(v ?? 0);
      const changed = state.pending[state.layer].has(k.led);
      const unchangedFn = state.layer === 1 && v === 0;
      const remapped = !changed && v !== defaultValue(state.layer, k);
      const cap = capOf(k);
      // Base layer: only show the action when it differs from the factory default; FN layer: always.
      const showAct = !unchangedFn && (state.layer === 1 || v !== defaultValue(0, k)) && cap !== d.short;
      board.append(el("button", {
        class: `key ${k === KNOB ? "knob" : ""} ${changed ? "changed" : ""} ${remapped ? "remapped" : ""} ${unchangedFn ? "empty" : ""} ${state.selected === k ? "sel" : ""} kind-${d.kind}`,
        style: `left:${(k.x / 660) * 100}%;top:${((k.y - 20) / 256) * 100}%;width:${(k.w / 660) * 100}%;height:${(k.h / 256) * 100}%`,
        title: `${nameOf(k)}: ${d.text}`,
        onclick: () => { state.selected = k; render(); },
      }, el("span", { class: "legend" }, cap), el("span", { class: "act" }, showAct ? d.short : "")));
    }
    const n = state.pending[0].size + state.pending[1].size;
    $("#pendingInfo").textContent = n ? T("pending.n", n) : T("pending.none");
    $("#apply").disabled = !n || state.busy;
    $("#discard").disabled = !n || state.busy;
    renderEditor();
  }

  function renderEditor() {
    const box = $("#editor"); box.replaceChildren();
    const k = state.selected;
    if (!k) { box.append(el("p", { class: "hint" }, T("ed.hint"))); return; }
    const v = current(state.layer, k), dev = deviceValue(state.layer, k), def = defaultValue(state.layer, k);
    box.append(
      el("h3", {}, `${nameOf(k)} `, el("small", {}, `· ${T("ed.layer")} ${layerName()}`)),
      el("div", { class: "nowrow" },
        el("div", {}, el("label", {}, T("ed.new")), el("strong", {}, describe(v).text)),
        el("div", {}, el("label", {}, T("ed.device")), describe(dev).text),
        el("div", {}, el("label", {}, T("ed.default")), describe(def).text)),
      el("div", { class: "row" },
        el("button", { class: "ghost", onclick: () => capture(k), disabled: k === KNOB }, T("ed.capture")),
        el("button", { class: "ghost", onclick: () => setPending(k, def), disabled: v === def }, T("ed.factory")),
        el("button", { class: "ghost", onclick: () => setPending(k, dev), disabled: v === dev }, T("ed.revert")),
        el("button", { class: "ghost", onclick: () => setPending(k, 0), disabled: v === 0 }, T(state.layer === 1 ? "ed.emptyFn" : "ed.disable"))),
    );

    const mods = el("div", { class: "mods" }, el("span", {}, T("ed.withMod")),
      ...window.KC.MODS.slice(0, 4).map(([bit, n]) => el("label", {}, el("input", { type: "checkbox", "data-bit": bit, checked: ((v >>> 24) === 0 && ((v >>> 16) & bit)) ? true : false }), P(n))));
    const modBits = () => Array.from(mods.querySelectorAll("input:checked")).reduce((a, i) => a | +i.dataset.bit, 0);
    const search = el("input", { type: "search", placeholder: T("ed.search"), class: "search" });
    const lists = el("div", { class: "lists" });
    const chip = (text, value) => el("button", { class: `chip ${value === v ? "on" : ""}`, onclick: () => setPending(k, value) }, text);
    // Keyboard keys are computed with the ticked modifiers at draw time (redrawn when they change).
    const groups = () => [
      ...window.KC.HID.map(([g, list]) => [P(g), list.map(([c, n]) => [P(n), keyboard(modBits(), c)])]),
      [T("grp.mods"), window.KC.MODS.map(([bit, n]) => [P(n), keyboard(bit, 0)])],
      [T("grp.media"), window.KC.CONSUMER.map(([u, n]) => [P(n), consumer(u)])],
      [T("grp.funcs"), [[T("fnKey"), FN_KEY], ...window.KC.FUNCS.map(([w, n]) => [P(n), w])]],
    ];
    const draw = () => {
      const q = search.value.trim().toLowerCase(); lists.replaceChildren();
      for (const [g, items] of groups()) {
        const hit = items.filter(([n]) => !q || n.toLowerCase().includes(q) || g.toLowerCase().includes(q));
        if (hit.length) lists.append(el("div", { class: "group" }, el("h4", {}, g), el("div", { class: "chips" }, hit.map(([n, val]) => chip(n, val)))));
      }
    };
    search.addEventListener("input", draw); mods.addEventListener("change", draw);
    box.append(search, mods, lists); draw();
  }

  function capture(k) {
    const box = el("div", { class: "capture" }, el("div", {}, el("h3", {}, T("cap.h")), el("p", {}, T("cap.p", nameOf(k), layerName()))));
    document.body.append(box);
    let escs = 0;
    const onKey = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code === "Escape" && ++escs >= 2) return done();
      if (window.KC.MOD_CODE[e.code]) return; // wait for the main key; modifiers alone via the list
      const mods = (e.ctrlKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.metaKey ? 8 : 0);
      const hid = window.KC.CODE[e.code];
      if (!hid) { toast(T("cap.unknown", e.code), "error"); return; }
      setPending(k, keyboard(e.code === "Escape" ? 0 : mods, hid)); done();
    };
    const done = () => { window.removeEventListener("keydown", onKey, true); box.remove(); };
    window.addEventListener("keydown", onKey, true);
    box.addEventListener("click", done);
  }

  function renderLight() {
    const Lt = state.light, box = $("#lightBody"); box.replaceChildren();
    if (!Lt) return;
    const eff = EFFECTS.find((e) => e.hw === Lt.hw);
    const dirty = (() => {
      const c = state.config; if (Lt.off !== (c[OFF.EFFECT] === 0)) return true; if (Lt.off) return false;
      if (c[OFF.EFFECT] !== Lt.hw) return true; const s = slotValues(eff.slot); return s.bri !== Lt.bri || s.spd !== Lt.spd || s.col !== Lt.col;
    })();
    box.append(el("div", { class: "effects" },
      ...EFFECTS.map((e) => el("button", { class: `chip ${!Lt.off && e.hw === Lt.hw ? "on" : ""}`, onclick: () => { Object.assign(Lt, { hw: e.hw, off: false, ...slotValues(e.slot) }); render(); } }, P(e.name))),
      el("button", { class: `chip ${Lt.off ? "on" : ""}`, onclick: () => { Lt.off = true; render(); } }, T("light.off"))));
    if (!Lt.off && eff) {
      const slider = (label, keyName, show) => show ? el("label", { class: "slider" }, el("span", {}, label),
        el("input", { type: "range", min: 0, max: 4, step: 1, value: Lt[keyName], oninput: (e) => { Lt[keyName] = +e.target.value; render(); } }),
        el("b", {}, `${Lt[keyName]} / 4`)) : null;
      box.append(el("div", { class: "sliders" }, slider(T("light.bri"), "bri", eff.light), slider(T("light.spd"), "spd", eff.speed)));
      if (eff.color) box.append(el("div", { class: "colors" }, el("span", {}, T("light.color")),
        ...COLORS.map(([n, c], i) => el("button", { class: `swatch ${Lt.col === i ? "on" : ""}`, title: P(n), style: `background:${c}`, onclick: () => { Lt.col = i; render(); } }))));
      else box.append(el("p", { class: "hint" }, T("light.fixed")));
    }
    box.append(el("div", { class: "row" },
      el("button", { class: "primary", disabled: !dirty || state.busy, onclick: applyLight }, T("apply")),
      el("button", { class: "ghost", disabled: !dirty || state.busy, onclick: () => { loadLight(); render(); } }, T("discard"))));
  }

  function renderInfo() {
    const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join(" ");
    $("#infoIdentity").textContent = state.kb.identity;
    $("#infoConfig").textContent = state.config ? hex(state.config) : "";
  }

  // ---------------------------------------------------------------- wire up
  function init() {
    window.I18N.apply();
    document.querySelectorAll("[data-lang]").forEach((b) => b.onclick = () => window.I18N.set(b.dataset.lang));
    window.I18N.onChange(render);
    if (!window.Hi75.supported()) {
      $("#introBody").hidden = true; $("#unsupported").hidden = false;
      render(); return;
    }
    $("#connect").onclick = () => connect();
    $("#introConnect").onclick = () => connect();
    document.querySelectorAll("#tabs button").forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; render(); });
    document.querySelectorAll("#layerSwitch button").forEach((b) => b.onclick = () => { state.layer = +b.dataset.layer; render(); });
    $("#apply").onclick = applyKeys;
    $("#discard").onclick = () => { state.pending = [new Map(), new Map()]; render(); };
    $("#reload").onclick = () => guarded("op.reload", async () => { await readAll(); toast(T("msg.reloaded"), "ok"); });
    $("#factoryLayer").onclick = () => {
      for (const k of LAYOUT) { const d = defaultValue(state.layer, k); if (d !== deviceValue(state.layer, k)) state.pending[state.layer].set(k.led, d); else state.pending[state.layer].delete(k.led); }
      toast(T("msg.factoryQueued"), "ok"); render();
    };
    $("#export").onclick = exportBackup;
    $("#import").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) guarded("op.import", () => importBackup(f)); };
    window.addEventListener("beforeunload", (e) => { if (state.pending[0].size + state.pending[1].size) e.preventDefault(); });
    navigator.hid.addEventListener("disconnect", (e) => {
      if (state.kb && e.device === state.kb.device) { state.kb = null; toast(T("msg.disconnected"), "error"); render(); }
    });
    window.Hi75.fromGranted().then((kb) => { if (kb) connect(kb); });
    render();
  }
  init();
})();
