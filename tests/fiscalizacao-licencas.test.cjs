const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'contabilidade-requerimentos.js'), 'utf8'), context);
const nucleo = context.window.ContabilidadeRequerimentos.nucleo;
const { conciliar } = require('../fiscalizacao/fiscalizacao-requerimentos.js');
const now = new Date();
const today = nucleo.dia(now.getFullYear(), now.getMonth(), now.getDate());
const nick = 'Membro.Teste';
const member = { nick, cargo: 'Coordenador(a)' };
const base = { tipo: 'licenca', grupo: 'licenca', nick, chave: nucleo.chaveNick(nick), dia: today - 34, dias: 30, periodo: null, post: '100', url: 'https://www.policiarcc.com/viewtopic?p=100#100' };
const input = events => ({ nucleo, events });
const lists = { oficiais: [member], system: [nick], inativos: [], graduacao: [], offline: [], perfisIrregulares: [] };

let result = conciliar(input([base]), lists);
assert.equal(result.expired.length, 1, 'quinto dia após o fim da licença libera a revisão');
assert.equal(result.expired[0].tipo, 'rebaixamento');
assert.ok(result.expired[0].periodoCofre.includes(' a '));

result = conciliar(input([{ ...base, dia: today - 33 }]), lists);
assert.equal(result.expired.length, 0, 'quarto dia ainda está no prazo');

result = conciliar(input([{ ...base, dia: today - 10 }]), { ...lists, offline: [member] });
assert.equal(result.expired.length, 0);
assert.equal(result.offline.length, 0, 'licença ativa bloqueia punição por offline');

const retorno = { tipo: 'retorno', grupo: 'licenca', nick, chave: nucleo.chaveNick(nick), dia: today - 1, post: '101', url: 'https://www.policiarcc.com/viewtopic?p=101#101' };
result = conciliar(input([base, retorno]), lists);
assert.equal(result.expired.length, 0, 'retorno registrado impede a medida');

const saida = { tipo: 'saida', grupo: 'saida', nick, chave: nucleo.chaveNick(nick), dia: today - 2, post: '102', situacao: 'conta' };
result = conciliar(input([base, saida]), lists);
assert.equal(result.expired.length, 0, 'saída registrada impede punição duplicada');

result = conciliar(input([base]), { ...lists, oficiais: [{ nick, cargo: 'Professor(a)' }] });
assert.equal(result.expired[0].tipo, 'expulsao');

result = conciliar(input([base]), { ...lists, system: [] });
assert.equal(result.expired.length, 0, 'ausência no System exige revisão');
assert.ok(result.reviews.length);

const transfer = { tipo: 'transferencia', grupo: 'conta', nick, chave: nucleo.chaveNick(nick), nickAntigo: nick, nickNovo: 'Membro.Novo', dia: today - 3, post: '103' };
result = conciliar(input([base, transfer]), { ...lists, system: ['Membro.Novo'] });
assert.equal(result.expired.length, 0, 'troca de nick exige corrigir a planilha');
assert.ok(result.aliases.has(nucleo.chaveNick('Membro.Novo')));

result = conciliar(input([base]), { ...lists, oficiais: [{ ...member, estaLicenciado: true }] });
assert.equal(result.expired.length, 1, 'marcação antiga na planilha não oculta licença vencida');

const flow = require('../fiscalizacao/fluxo.js');
const url = new URL(flow.cofre({ nick, tipo: result.expired[0].tipo, cargo: member.cargo, responsavel: 'Auditor.Teste', periodo: result.expired[0].periodoCofre }));
assert.equal(url.hostname, 'www.policiarcc.com');
assert.equal(url.searchParams.get('motivo'), 'rebaixamento');
assert.equal(url.searchParams.get('policiais'), nick);
assert.equal(url.searchParams.get('periodo'), result.expired[0].periodoCofre);
assert.equal(url.searchParams.has('medalhas'), false, 'valor fixo é definido pelo formulário oficial');

console.log('Fiscalização de licenças: OK');
