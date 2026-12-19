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

test('falha do NEXUS não impede requerimento, MP nem registro; envio não se repete', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  const events = [];
  const service = fluxo.criar({
    storage,
    postar: async () => events.push('forum'),
    firebase: async ({ route }) => {
      events.push('nexus:' + route);
      const error = new Error('NEXUS indisponível'); error.naoEnviado = true; throw error;
    },
    carta: async () => events.push('carta'),
    planilha: async () => events.push('planilha'),
  });
  const input = {
    codigo: 'requerimento-teste', topic: 32243, autor: 'Responsavel',
    operacoes: [action('rebaixamento', 'PessoaC', { 'Novo cargo': 'Professor(a)' })],
  };
  const resultado = await service.enviar(input);
  assert.deepEqual(events, ['forum', 'nexus:rebaixamento', 'carta', 'planilha']);
  assert.equal(service.historico()[0].etapas.forum, 'concluido');
  assert.equal(service.historico()[0].etapas['firebase-0-0'], 'pendente');
  assert.equal(service.historico()[0].etapas['carta-0-0'], 'concluido');
  assert.equal(resultado.concluido, true);
  assert.equal(resultado.nexusFalhas['firebase-0-0'].nick, 'PessoaC');

  await service.enviar(input);
  assert.deepEqual(events, ['forum', 'nexus:rebaixamento', 'carta', 'planilha']);
});

test('falha de uma MP no lote não impede as outras e pode ser registrada após envio manual', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  const events = [];
  const service = fluxo.criar({
    storage,
    postar: async () => events.push('forum'),
    firebase: async () => { events.push('nexus'); throw new Error('Resposta não recebida'); },
    carta: async nick => {
      events.push('carta:' + nick);
      if (nick === 'PessoaB') { const error = new Error('MP não enviada'); error.naoEnviado = true; throw error; }
    },
    planilha: async () => events.push('planilha'),
  });
  const input = { codigo: 'outro-requerimento', topic: 32243, autor: 'Responsavel', operacoes: [{ ...action('expulsao', 'PessoaB'), nicks: ['PessoaB', 'PessoaC'] }] };
  const resultado = await service.enviar(input);
  assert.deepEqual(events, ['forum', 'nexus', 'carta:PessoaB', 'nexus', 'carta:PessoaC', 'planilha']);
  assert.equal(service.historico()[0].etapas['firebase-0-0'], 'incerto');
  assert.equal(resultado.nexusFalhas['firebase-0-0'].nick, 'PessoaB');
  assert.equal(resultado.cartaFalhas['carta-0-0'].nick, 'PessoaB');
  assert.equal(resultado.etapas['carta-0-1'], 'concluido');
  assert.equal(service.marcarCartaManual('PessoaB', 'Responsavel'), true);
  assert.equal(service.historico()[0].etapas['carta-0-0'], 'concluido');
  assert.equal(service.historico()[0].cartaFalhas, undefined);
  await service.enviar(input);
  assert.deepEqual(events, ['forum', 'nexus', 'carta:PessoaB', 'nexus', 'carta:PessoaC', 'planilha']);
});
