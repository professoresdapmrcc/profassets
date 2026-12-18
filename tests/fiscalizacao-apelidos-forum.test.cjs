const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'contabilidade-requerimentos.js'), 'utf8'), context);
const nucleo = context.window.ContabilidadeRequerimentos.nucleo;
const { resolverNickForum, classificarTransferenciasForum } = require('../fiscalizacao/fiscalizacao-requerimentos.js');
const transferencia = (antigo, novo) => ({
  tipo: 'transferencia', grupo: 'conta', nick: antigo, chave: nucleo.chaveNick(antigo),
  nickAntigo: antigo, nickNovo: novo, dia: nucleo.dia(2026, 11, 17), post: '123'
});
const source = { nucleo, events: [transferencia('RomanBellic', 'RB3Ilic')] };
const oficiais = [{ nick: 'RB3Ilic' }];
const forum = ['RomanBellic'];

(async () => {
  let resultado = await classificarTransferenciasForum(source, oficiais, forum, async () => 'mesmo-id');
  assert.equal(resultado[0].situacao, 'mesma');
  let resolver = resolverNickForum(source, oficiais, new Set(resultado.map(item => item.chave)));
  assert.equal(resolver('RomanBellic'), resolver('RB3Ilic'), 'renomeação da mesma conta mantém o acesso do fórum');

  resultado = await classificarTransferenciasForum(source, oficiais, forum, async nick => nick);
  assert.equal(resultado[0].situacao, 'outra');
  resolver = resolverNickForum(source, oficiais);
  assert.notEqual(resolver('RomanBellic'), resolver('RB3Ilic'), 'outra conta não herda o acesso antigo');

  resultado = await classificarTransferenciasForum(source, oficiais, forum, async nick => nick === 'RomanBellic' ? 'id-antigo' : null);
  assert.equal(resultado[0].situacao, 'incerta');
  assert.equal(resultado[0].consulta, 'novo-indisponivel');
  assert.notEqual(resolver('RomanBellic'), resolver('RB3Ilic'), 'sem confirmação, o acesso antigo não é atribuído ao novo');

  resultado = await classificarTransferenciasForum(source, oficiais, forum, async nick => nick === 'RB3Ilic' ? 'id-novo' : null);
  assert.equal(resultado[0].situacao, 'incerta', 'nick antigo indisponível também exige revisão');

  resultado = await classificarTransferenciasForum(source, [], forum, async () => 'id');
  assert.equal(resultado.length, 0, 'transferência sem membro atual não esconde uma remoção real');
  resultado = await classificarTransferenciasForum(source, [{ nick: 'RomanBellic' }, ...oficiais], forum, async () => 'id');
  assert.equal(resultado.length, 0, 'dois registros oficiais exigem revisão, não fusão automática');
  console.log('Tipos de transferência nos subfóruns: OK');
})().catch(error => { console.error(error); process.exitCode = 1; });
