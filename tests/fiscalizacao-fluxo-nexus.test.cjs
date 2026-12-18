const assert = require('node:assert/strict');
const { test } = require('node:test');
const fluxo = require('../fiscalizacao/fluxo.js');

const action = (tipo, nick, campos = {}) => ({
  tipo,
  nicks: [nick],
  campos: { Nickname: nick, Motivo: 'Motivo de teste', Data: '18/12/2026', ...campos },
});

test('envia os campos esperados pelo NEXUS para saída, expulsão e rebaixamento', () => {
  const saida = fluxo.firebasePayload(action('saida', 'PessoaA'), 'PessoaA', 'Responsavel', 'id-a');
  assert.equal(saida.route, 'saida');
  assert.equal(saida.payload.nicknames, 'PessoaA');
  assert.equal(saida.payload.data, '18/12/2026');
  assert.equal(saida.payload.autor, 'Responsavel');
  assert.equal(saida.payload.motivo, 'Motivo de teste');

  const expulsao = fluxo.firebasePayload(action('expulsao', 'PessoaB'), 'PessoaB', 'Responsavel', 'id-b');
  assert.equal(expulsao.route, 'saida');
  assert.equal(expulsao.payload.motivo, 'Expulsão: Motivo de teste');

  const rebaixamento = fluxo.firebasePayload(action('rebaixamento', 'PessoaC', { 'Novo cargo': 'Professor(a)' }), 'PessoaC', 'Responsavel', 'id-c');
  assert.equal(rebaixamento.route, 'rebaixamento');
  assert.equal(rebaixamento.payload.novoCargo, 'Professor(a)');
  assert.equal(rebaixamento.payload.motivo, 'Motivo de teste');
  assert.throws(() => fluxo.firebasePayload(action('promocao', 'PessoaD'), 'PessoaD', 'Responsavel', 'id-d'), /sem integração/);
});

test('publica no fórum antes do NEXUS e retoma a etapa pendente sem repetir a postagem', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  const events = [];
  let falharNexus = true;
  const service = fluxo.criar({
    storage,
    postar: async () => events.push('forum'),
    firebase: async ({ route }) => {
      events.push('nexus:' + route);
      if (falharNexus) { const error = new Error('NEXUS indisponível'); error.naoEnviado = true; throw error; }
    },
    carta: async () => events.push('carta'),
    planilha: async () => events.push('planilha'),
  });
  const input = {
    codigo: 'requerimento-teste', topic: 32243, autor: 'Responsavel',
    operacoes: [action('rebaixamento', 'PessoaC', { 'Novo cargo': 'Professor(a)' })],
  };
  await assert.rejects(service.enviar(input), /NEXUS indisponível/);
  assert.deepEqual(events, ['forum', 'nexus:rebaixamento']);
  assert.equal(service.historico()[0].etapas.forum, 'concluido');
  assert.equal(service.historico()[0].etapas['firebase-0-0'], 'pendente');

  falharNexus = false;
  await service.enviar(input);
  assert.deepEqual(events, ['forum', 'nexus:rebaixamento', 'nexus:rebaixamento', 'carta', 'planilha']);
  assert.equal(service.historico()[0].concluido, true);
});
