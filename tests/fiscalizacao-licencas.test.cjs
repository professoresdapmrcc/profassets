const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'contabilidade-requerimentos.js'), 'utf8'), context);
const nucleo = context.window.ContabilidadeRequerimentos.nucleo;
const { conciliar, licencaAtiva, fimUltimaLicenca, diasOfflineAposLicenca, entradaRecente } = require('../fiscalizacao/fiscalizacao-requerimentos.js');
const now = new Date();
const today = nucleo.dia(now.getFullYear(), now.getMonth(), now.getDate());
const nick = 'Membro.Teste';
const member = { nick, cargo: 'Coordenador(a)' };
const license = { tipo: 'licenca', grupo: 'licenca', nick, chave: nucleo.chaveNick(nick), dia: today - 34, dias: 30, post: '100', url: 'https://www.policiarcc.com/viewtopic?p=100#100' };
const source = events => ({ nucleo, events });
const lists = { oficiais: [member], system: [nick], inativos: [], graduacao: [], offline: [{ ...member, dias: 30 }], perfisIrregulares: [] };

let result = conciliar(source([license]), lists);
assert.equal(result.offline.length, 1, 'licença encerrada não cria uma punição separada nem bloqueia a análise offline');
assert.equal(fimUltimaLicenca(source([license]), nick), today - 4);
assert.equal(diasOfflineAposLicenca(new Date(now.getTime() - 30 * 864e5), today - 4, now), 4, 'dias anteriores à licença não contam');
assert.equal(diasOfflineAposLicenca(new Date(now.getTime() - 2 * 864e5), today - 4, now), 2, 'acesso posterior ao fim da licença reinicia a contagem');

result = conciliar(source([{ ...license, dia: today - 10 }]), lists);
assert.equal(result.offline.length, 0, 'licença ativa protege o membro da análise offline');

const cargoChange = { tipo: 'mudanca', grupo: 'cargo', nick, chave: nucleo.chaveNick(nick), cargoNovo: 'Conselheiro(a)', dia: today - 1, post: '101' };
for (const cargo of ['Conselheiro(a) da Contabilidade', 'Conselheiro(a) da Assistência', 'Conselheiro(a) da Atualização']) {
  result = conciliar(source([cargoChange]), { ...lists, oficiais: [{ nick, cargo }] });
  assert.equal(result.reviews.length, 0, `${cargo} mantém o cargo base do requerimento`);
}
result = conciliar(source([cargoChange]), { ...lists, oficiais: [{ nick, cargo: 'Graduador(a)' }] });
assert.ok(result.reviews.some(r => r.motivo.startsWith('Cargo divergente')), 'cargos realmente distintos continuam em revisão');

console.log('Fiscalização de licenças e cargos: OK');

const entradaRevel = { tipo: 'entrada', grupo: 'entrada', nick: '!Revel', chave: nucleo.chaveNick('!Revel'), dia: today - 1, post: '201', situacao: 'conta', url: 'https://www.policiarcc.com/viewtopic?p=201#201' };
assert.equal(entradaRecente(source([entradaRevel]), '!Revel')?.url, entradaRevel.url, 'entrada recente bloqueia sugestão de retirada dos grupos');
assert.equal(entradaRecente(source([{ ...entradaRevel, dia: today - 9 }]), '!Revel'), null, 'entrada antiga não mantém proteção indefinida');
assert.equal(entradaRecente(source([entradaRevel, { ...entradaRevel, tipo: 'saida', grupo: 'saida', dia: today, post: '202' }]), '!Revel'), null, 'saída posterior encerra a proteção');

const badKharma = 'BadKharma';
const badKey = nucleo.chaveNick(badKharma);
const oldPromotion = { tipo: 'mudanca', grupo: 'cargo', nick: badKharma, chave: badKey, cargoNovo: 'Coordenador(a)', dia: today - 76, post: '301' };
const oldLicense = { ...license, nick: badKharma, chave: badKey, dia: today - 73, dias: 90, post: '302' };
const oldExit = { tipo: 'saida', grupo: 'saida', nick: badKharma, chave: badKey, dia: today - 70, post: '303', situacao: 'conta' };
const newEntry = { tipo: 'entrada', grupo: 'entrada', nick: badKharma, chave: badKey, dia: today - 1, post: '304', situacao: 'conta' };
const badLists = { ...lists, oficiais: [{ nick: badKharma, cargo: 'Professor(a)' }], system: [badKharma], offline: [{ nick: badKharma, cargo: 'Professor(a)', dias: 8 }] };
result = conciliar(source([oldPromotion, oldLicense, oldExit, newEntry]), badLists);
assert.equal(result.reviews.length, 0, 'nova entrada encerra cargo e licença da carreira anterior');
assert.equal(result.offline.length, 1, 'licença da carreira anterior não bloqueia a análise atual');
assert.equal(licencaAtiva(source([oldPromotion, oldLicense, oldExit, newEntry]), badKharma), null, 'licença da carreira anterior não marca a pessoa como licenciada agora');
assert.equal(fimUltimaLicenca(source([oldPromotion, oldLicense, oldExit, newEntry]), badKharma), null, 'fim da licença antiga não altera os dias offline da nova carreira');
result = conciliar(source([oldPromotion, oldExit, newEntry, { ...oldPromotion, dia: today, post: '305' }]), badLists);
assert.ok(result.reviews.some(r => r.motivo.startsWith('Cargo divergente')), 'mudança posterior à nova entrada ainda é conferida');

result = conciliar({ ...source([]), backupConfirmed: false, topicAvailable: true }, lists);
assert.equal(result.offline.length, 0, 'sem backup confirmado os dias offline exigem revisão manual');
assert.ok(result.reviews.some(r => r.motivo.includes('Histórico de licenças incompleto')));
