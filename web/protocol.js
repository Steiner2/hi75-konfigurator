// Leobog Hi75 RGB (USB 258A:010C, model id 0x9B) configuration protocol over WebHID.
// Wire format follows the MIT-licensed AULA-F75-Studio project (same Sinowealth platform),
// verified read-only against a Hi75: feature report 0x06, 520 bytes incl. id:
//   [06, cmd, sub, 0, pages, page, len_lo, len_hi, payload x 512]
// Reads send cmd|0x80 and then fetch feature report 0x06.
(function () {
  "use strict";

  const VID = 0x258a, PID = 0x010c, REPORT_ID = 0x06, REPORT_LEN = 520, PAYLOAD = 512;
  const EXPECTED_IDENTITY = "03000000009b"; // Hi75 RGB; anything else is refused
  const CMD = { IDENTITY: 0x02, MATRIX: 0x03, CONFIG: 0x04 };
  const CONFIG_LEN = 0x80, MATRIX_LEN = 512;
  const OFF = { CUSTOM: 0x09, EFFECT: 0x0a, SLEEP: 0x18, SLOTS: 0x3a, SIG: 0x7e };

  const T = (...a) => window.I18N.t(...a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");

  class Hi75 {
    constructor(device) {
      this.device = device;
      this.identity = null;
      this.busy = Promise.resolve();
      this.log = () => {};
    }

    static supported() { return "hid" in navigator; }

    static pickConfigInterface(devices) {
      return devices.find((d) => d.collections.some((c) =>
        c.usagePage === 0xff00 && (c.featureReports || []).some((r) => r.reportId === REPORT_ID)));
    }

    static async fromGranted() {
      const list = (await navigator.hid.getDevices()).filter((d) => d.vendorId === VID && d.productId === PID);
      const dev = Hi75.pickConfigInterface(list);
      return dev ? new Hi75(dev) : null;
    }

    static async request() {
      const list = await navigator.hid.requestDevice({ filters: [{ vendorId: VID, productId: PID, usagePage: 0xff00 }] });
      const dev = Hi75.pickConfigInterface(list) || null;
      if (!dev) throw new Error(list.length ? T("p.wrongIface") : T("p.noDevice"));
      return new Hi75(dev);
    }

    // Serialise all transfers: the board has a single request/response buffer.
    exclusive(fn) {
      const run = this.busy.then(fn, fn);
      this.busy = run.catch(() => {});
      return run;
    }

    async open() {
      if (!this.device.opened) await this.device.open();
      const id = await this.exclusive(() => this.readRaw(CMD.IDENTITY, 0x01, 6));
      this.identity = hex(id);
      if (this.identity !== EXPECTED_IDENTITY) {
        throw new Error(T("p.unknownModel", this.identity));
      }
      return this.identity;
    }

    async close() { if (this.device.opened) await this.device.close(); }

    async sendFrame(cmd, sub, pages, page, len, payload) {
      const data = new Uint8Array(REPORT_LEN - 1); // without report id
      data[0] = cmd; data[1] = sub; data[2] = 0; data[3] = pages; data[4] = page;
      data[5] = len & 0xff; data[6] = (len >> 8) & 0xff;
      if (payload) data.set(payload.subarray(0, PAYLOAD), 7);
      await this.device.sendFeatureReport(REPORT_ID, data);
    }

    // Depending on browser/OS the report ID may or may not be the first byte. Read responses
    // always echo cmd|0x80 (>= 0x80), so a leading 0x06 followed by that echo is the report ID.
    async receive(expectCmd) {
      const dv = await this.device.receiveFeatureReport(REPORT_ID);
      let u8 = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      if (u8[0] === REPORT_ID && u8[1] === expectCmd) u8 = u8.subarray(1);
      return u8; // [cmd, sub, 0, pages, page, lenLo, lenHi, payload...]
    }

    async readRaw(cmd, sub, length) {
      const out = new Uint8Array(length);
      const pages = Math.ceil(length / PAYLOAD);
      for (let page = 0; page < pages; page++) {
        const rem = Math.min(PAYLOAD, length - page * PAYLOAD);
        await sleep(20);
        await this.sendFrame(cmd | 0x80, sub, pages, page, rem, null);
        await sleep(20);
        const r = await this.receive(cmd | 0x80);
        if (r[0] !== (cmd | 0x80) || r[1] !== sub) {
          throw new Error(T("p.unexpected", hex(r.subarray(0, 7))));
        }
        out.set(r.subarray(7, 7 + rem), page * PAYLOAD);
      }
      this.log(T("p.read", cmd.toString(16), sub, length));
      return out;
    }

    async writeRaw(cmd, sub, payload) {
      const pages = Math.max(1, Math.ceil(payload.length / PAYLOAD));
      for (let page = 0; page < pages; page++) {
        const chunk = payload.subarray(page * PAYLOAD, (page + 1) * PAYLOAD);
        await sleep(20);
        await this.sendFrame(cmd, sub, pages, page, chunk.length, chunk);
      }
      await sleep(100);
      this.log(T("p.wrote", cmd.toString(16), sub, payload.length));
    }

    assertVerified() {
      if (this.identity !== EXPECTED_IDENTITY) throw new Error(T("p.notVerified"));
    }

    // ---- high level -------------------------------------------------------
    readConfig() {
      return this.exclusive(async () => {
        const raw = await this.readRaw(CMD.CONFIG, 0, CONFIG_LEN);
        if (raw[OFF.SIG] !== 0x5a || raw[OFF.SIG + 1] !== 0xa5) throw new Error(T("p.badConfig"));
        return raw;
      });
    }

    readLayer(layer) {
      return this.exclusive(async () => {
        const raw = await this.readRaw(CMD.MATRIX, layer, MATRIX_LEN);
        if (hex(raw.subarray(508, 512)) !== "00005aa5") throw new Error(T("p.badLayer", layer));
        return raw;
      });
    }

    // Read-modify-write: `edit(copy)` mutates a copy of the current block; result is verified by readback.
    writeConfig(edit) {
      this.assertVerified();
      return this.exclusive(async () => {
        const cur = await this.readRaw(CMD.CONFIG, 0, CONFIG_LEN);
        if (cur[OFF.SIG] !== 0x5a || cur[OFF.SIG + 1] !== 0xa5) throw new Error(T("p.badConfig"));
        const next = cur.slice(); edit(next);
        next[OFF.SIG] = 0x5a; next[OFF.SIG + 1] = 0xa5;
        await this.writeRaw(CMD.CONFIG, 0, next);
        const back = await this.readRaw(CMD.CONFIG, 0, CONFIG_LEN);
        if (hex(back) !== hex(next)) throw new Error(T("p.configMismatch"));
        return back;
      });
    }

    writeLayer(layer, words /* Map led -> uint32 (big-endian notation, b0 = type) */) {
      this.assertVerified();
      return this.exclusive(async () => {
        const cur = await this.readRaw(CMD.MATRIX, layer, MATRIX_LEN);
        if (hex(cur.subarray(508, 512)) !== "00005aa5") throw new Error(T("p.badLayer", layer));
        const next = cur.slice();
        for (const [led, v] of words) {
          if (led < 0 || led >= 127) continue; // index 127 holds the end marker
          next.set(Hi75.wordBytes(v), led * 4);
        }
        if (hex(next) === hex(cur)) return cur;
        await this.writeRaw(CMD.MATRIX, layer, next);
        const back = await this.readRaw(CMD.MATRIX, layer, MATRIX_LEN);
        if (hex(back) !== hex(next)) throw new Error(T("p.layerMismatch", layer));
        return back;
      });
    }

    static wordAt(raw, led) {
      return ((raw[led * 4] << 24) | (raw[led * 4 + 1] << 16) | (raw[led * 4 + 2] << 8) | raw[led * 4 + 3]) >>> 0;
    }
    static wordBytes(v) { return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; }
  }

  window.Hi75 = Hi75;
  window.HI75_OFF = OFF;
})();
