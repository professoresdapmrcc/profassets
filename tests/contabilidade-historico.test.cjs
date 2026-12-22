const assert = require('node:assert/strict');
const { test } = require('node:test');
const history = require('../contabilidade-historico.js');

test('contabilidade usa só os dois meses da consulta e preserva eventos após limpeza do tópico', () => {
  const archived = [
    { id: 'antigo', post: '1', dia: 100, tipo: 'saida' },
    { id: 'licenca', post: '2', dia: 140, tipo: 'licenca' },
    { id: 'entrada', post: '3', dia: 180, tipo: 'entrada' }
  ];
  const window = history.within(archived, 120, 190);
  assert.deepEqual(window.map(event => event.id), ['licenca', 'entrada']);
  assert.deepEqual(history.combine(window, []).map(event => event.id), ['licenca', 'entrada']);
  assert.deepEqual(history.combine(window, [{ ...archived[2], nick: 'NovoNick' }]).find(event => event.id === 'entrada').nick, 'NovoNick');
});

test('novos requerimentos são gravados e confirmados, sem duplicar os já arquivados', async () => {
  const old = { id: '1:0:0', post: '1', dia: 140, tipo: 'entrada', nick: 'Membro' };
  const added = { id: '2:0:0', post: '2', dia: 180, tipo: 'licenca', nick: 'Membro' };
  const sheet = new Map([[old.id, old]]);
  let writes = 0;
  const fakeFetch = async (_url, options = {}) => {
    if (options.method === 'POST') {
      writes++;
      for (const item of JSON.parse(options.body).eventos) sheet.set(item.id, JSON.parse(item.json));
      return { type: 'opaque' };
    }
    return { ok: true, json: async () => ({ success: true, eventos: [...sheet.values()] }) };
  };
  assert.equal(await history.save([old, added], [old], fakeFetch), 1);
  assert.equal(writes, 1);
  assert.equal(await history.save([old, added], await history.read(fakeFetch), fakeFetch), 0);
  assert.equal(writes, 1);
});
