const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'fiscalizacao', 'motor-fiscalizacao.js'), 'utf8');
const start = source.indexOf('function extrairNicksExtrasForum(');
const end = source.indexOf('\nasync function buscarMembrosGrupoHabbo(', start);
assert.ok(start >= 0 && end > start);
const extract = new Function('extrairNicksDoSubforum', 'normalizarNick', 'CONTAS_FORUM_IGNORADAS',
  `${source.slice(start, end)}; return extrairNicksExtrasForum;`)(
  value => value.split(/\s+/).filter(Boolean),
  value => value.toLowerCase(),
  new Set()
);

test('aba Fórum sugere retirada somente do subfórum dos Coordenadores', () => {
  const members = new Map([
    ['coordenador', { nick: 'Coordenador', cargo: 'Coordenador(a)' }],
    ['graduador', { nick: 'Graduador', cargo: 'Graduador(a)' }]
  ]);
  const result = extract({
    professores: 'ProfessorExtra',
    coordenadores: 'Ipo Coordenador Graduador',
    graduadores: 'helxy. Ipo'
  }, members);
  assert.deepEqual(result.map(item => item.nick), ['Ipo', 'Graduador']);
  assert.ok(result.every(item => item.subforuns.length === 1 && item.subforuns[0] === 'coordenadores'));
  assert.match(result[0].status, /Não consta na listagem/);
  assert.match(result[1].status, /Cargo sem acesso/);
});
