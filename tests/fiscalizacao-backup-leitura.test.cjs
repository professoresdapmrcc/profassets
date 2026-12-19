const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');

test('fiscalização combina arquivo antigo com tópico e confirma o backup sem duplicar', async () => {
  const dom = new JSDOM(`<div id="fc-requirements-state"></div><button id="fc-open-requirements"></button>
    <button id="fc-close-requirements"></button><button id="fc-download-requirements"></button>
    <dialog id="fc-requirements-dialog"></dialog><input id="fc-requirements-search">
    <select id="fc-requirements-type"></select><div id="fc-requirements-list"></div>
    <div id="fc-requirements-results"></div><div id="fc-requirements-range"></div>`);
  const context = { window: dom.window, document: dom.window.document, Option: dom.window.Option,
    setTimeout, URL, Blob };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'contabilidade-requerimentos.js'), 'utf8'), context);
  const nucleo = dom.window.ContabilidadeRequerimentos.nucleo;
  const today = nucleo.hoje();
  const old = { id: '100:0:0', post: '100', dia: today - 70, tipo: 'saida', grupo: 'saida', nick: 'Membro', chave: 'membro' };
  const entry = { id: '200:0:0', post: '200', dia: today - 1, tipo: 'entrada', grupo: 'entrada', nick: 'Membro', chave: 'membro' };
  const archived = new Map([[old.id, old]]);
  let posts = 0;
  context.fetch = async (_url, options = {}) => {
    if (options.method === 'POST') {
      posts++;
      for (const item of JSON.parse(options.body).eventos) archived.set(item.id, JSON.parse(item.json));
      return { type: 'opaque' };
    }
    return { ok: true, json: async () => ({ success: true, eventos: JSON.parse(JSON.stringify([...archived.values()])) }) };
  };
  dom.window.ContabilidadeRequerimentos = {
    nucleo: { ...nucleo, eventosDaMensagem: message => message.events },
    forum: { esquecer() {}, mensagensEntre: async () => ({ mensagens: [{ events: [JSON.parse(JSON.stringify(entry))] }], inicioTopico: today - 70, semData: 0 }) },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'fiscalizacao', 'fiscalizacao-requerimentos.js'), 'utf8'), context);
  const first = await dom.window.FiscalRequerimentos.ler();
  assert.equal(first.backupConfirmed, true);
  assert.deepEqual(Array.from(first.events, event => event.id), [old.id, entry.id]);
  assert.equal(posts, 1);
  assert.equal(archived.get(entry.id).situacao, undefined, 'arquivo guarda evento bruto para recalcular movimentos');
  await dom.window.FiscalRequerimentos.atualizar();
  assert.equal(posts, 1, 'abrir novamente não grava evento igual');
  dom.window.ContabilidadeRequerimentos.forum.mensagensEntre = async () => ({ mensagens: [], inicioTopico: null, semData: 0 });
  const afterCleanup = await dom.window.FiscalRequerimentos.atualizar();
  assert.equal(afterCleanup.events.length, 2, 'arquivo continua disponível após limpeza do tópico');
  assert.equal(afterCleanup.topicAvailable, true, 'tópico vazio e acessível permite comparar com o arquivo');
  assert.equal(afterCleanup.partial, false, 'tópico vazio após limpeza não invalida o backup confirmado');
  dom.window.ContabilidadeRequerimentos.forum.mensagensEntre = async () => { throw new Error('fórum indisponível'); };
  const unavailable = await dom.window.FiscalRequerimentos.atualizar();
  assert.equal(unavailable.events.length, 2, 'falha do fórum mantém o histórico visível');
  assert.equal(unavailable.topicAvailable, false, 'falha real do fórum exige revisão dos dias offline');
});
