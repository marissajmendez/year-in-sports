// Runs Code.gs under in-memory stubs of the Google services, so the logic can be tested without deploying.
const fs = require('fs'), vm = require('vm'), path = require('path');
class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  appendRow(r) { this.rows.push(r.slice()); }
  getLastRow() { return this.rows.length; }
  setFrozenRows() {}
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    return {
      getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = sh.rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => (row[c - 1 + j] === undefined ? '' : row[c - 1 + j]))); } return out; },
      setValue(v) { sh.rows[r - 1] = sh.rows[r - 1] || []; sh.rows[r - 1][c - 1] = v; return this; },
      setValues(vs) { vs.forEach((vr, i) => { sh.rows[r - 1 + i] = sh.rows[r - 1 + i] || []; vr.forEach((v, j) => (sh.rows[r - 1 + i][c - 1 + j] = v)); }); return this; },
      setFontWeight() { return this; },
    };
  }
}
function create(adminKey = 'secret-key') {
  const sheets = {}, props = { ADMIN_KEY: adminKey }, cache = {}, mails = [];
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = new Sheet(n)) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock() { return true; }, releaseLock() {} }) },
    MailApp: { sendEmail: (to, subject, body) => mails.push(typeof to === 'object' ? { to: to.to, subject: to.subject, body: to.body, htmlBody: to.htmlBody, inline: to.inlineImages } : { to, subject, body }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }), getScriptTimeZone: () => 'America/Chicago' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => require('crypto').randomUUID(), base64Decode: (b) => Array.from(Buffer.from(b, 'base64')), newBlob: (bytes, type, name) => ({ bytes, type, name }), formatDate: (d, tz, f) => (f === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })) },
    Logger: { log() {} }, console,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8'), ctx);
  const call = (fn, arg) => JSON.parse(vm.runInContext(`${fn}(${JSON.stringify(arg)})`, ctx).t);
  return {
    sheets, mails, props, cache, ctx,
    post: (body) => call('doPost', { postData: { contents: JSON.stringify(body) } }),
    get: (parameter) => call('doGet', { parameter }),
    run: (code) => vm.runInContext(code, ctx),
  };
}
module.exports = { create };
