const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'contabilidade-requerimentos.js'), 'utf8'), context);
const nucleo = context.window.ContabilidadeRequerimentos.nucleo;
const { resolverNickForum } = require('../fiscalizacao/fiscalizacao-requerimentos.js');
const transferencia = (antigo, novo) => ({
  tipo: 'transferencia', grupo: 'conta', nick: antigo, chave: nucleo.chaveNick(antigo),
  nickAntigo: antigo, nickNovo: novo, dia: nucleo.dia(2026, 11, 17), post: '123'
});

const source = { nucleo, events: [transferencia('RomanBellic', 'RB3Ilic')] };
let resolver = resolverNickForum(source, [{ nick: 'RB3Ilic' }]);
assert.equal(resolver('RomanBellic'), resolver('RB3Ilic'), 'nick antigo do fórum representa o membro atual');
assert.equal(resolver('OutroMembro'), nucleo.chaveNick('OutroMembro'), 'nick sem transferência permanece distinto');
const foro = new Set(['RomanBellic'].map(resolver));
assert.ok(foro.has(resolver('RB3Ilic')), 'membro atual conserva a presença no subfórum');

resolver = resolverNickForum(source, []);
assert.notEqual(resolver('RomanBellic'), resolver('RB3Ilic'), 'transferência sem membro atual não encobre uma saída real');
resolver = resolverNickForum(source, [{ nick: 'RomanBellic' }, { nick: 'RB3Ilic' }]);
assert.notEqual(resolver('RomanBellic'), resolver('RB3Ilic'), 'dois registros oficiais exigem revisão, não fusão automática');

console.log('Apelidos em subfóruns: OK');
