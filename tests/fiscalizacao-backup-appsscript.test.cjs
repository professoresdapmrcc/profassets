const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

function createServer() {
  const rows = [];
  const sheet = {
    getLastRow: () => rows.length,
    appendRow: row => rows.push([...row]),
    setFrozenRows: () => {},
    getRange(row, column, height, width) {
      return {
        getValues: () => Array.from({ length: height }, (_, offset) =>
          Array.from({ length: width }, (_, index) => rows[row + offset - 1]?.[column + index - 1] ?? '')),
        setValues(values) {
          values.forEach((line, offset) => {
            rows[row + offset - 1] ||= [];
            line.forEach((value, index) => { rows[row + offset - 1][column + index - 1] = value; });
          });
        },
      };
    },
  };
  const context = {
    SpreadsheetApp: { openById(id) { assert.equal(id, '1zPFqb5rBoGCMRvEwB2bPtExkeIDfGfcgfnz_LBmfYsE'); return { getSheetByName: name => name === 'Requerimentos' ? sheet : null }; }, flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: value => ({ value, setMimeType() { return this; } }) },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'fiscalizacao', 'Code.gs'), 'utf8'), context);
  const post = data => JSON.parse(context.doPost({ postData: { contents: JSON.stringify(data) } }).value);
  const get = () => JSON.parse(context.doGet({ parameter: { action: 'GET_REQUIREMENTS' } }).value);
  return { rows, post, get };
}

test('backup do Apps Script grava uma vez e atualiza postagem editada', () => {
  const server = createServer();
  const event = { id: '12345:0:0', post: '12345', dia: 20800, tipo: 'licenca', nick: 'Pessoa', chave: 'pessoa', dias: 30 };
  const item = { id: event.id, post: event.post, dia: event.dia, tipo: event.tipo, json: JSON.stringify(event) };
  assert.equal(server.post({ action: 'SAVE_REQUIREMENTS', eventos: [item] }).success, true);
  assert.equal(server.rows.length, 2);
  assert.equal(server.post({ action: 'SAVE_REQUIREMENTS', eventos: [item] }).novos, 0);
  assert.equal(server.rows.length, 2);
  const changed = { ...event, dias: 45 };
  assert.equal(server.post({ action: 'SAVE_REQUIREMENTS', eventos: [{ ...item, json: JSON.stringify(changed) }] }).atualizados, 1);
  assert.equal(server.rows.length, 2);
  assert.equal(server.get().eventos[0].dias, 45);
  assert.equal(server.post({ action: 'SAVE_REQUIREMENTS', eventos: [item, item] }).success, false);
});
