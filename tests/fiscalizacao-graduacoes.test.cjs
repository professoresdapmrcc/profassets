const assert = require('node:assert/strict');
const { test } = require('node:test');
const graduacoes = require('../fiscalizacao/fiscalizacao-graduacoes.js');

test('aprovação oficial posterior ao início da pendência impede sugestão de rebaixamento', () => {
  const records = graduacoes.parse([
    { values: [
      ['', 'LINHA', 'APLICADOR', 'INÍCIO', 'FINAL', 'ALUNO', 'TIPO DE GRADUAÇÃO', 'STATUS'],
      ['', '6', 'helxy.', '16/12/2026 16:12:00', '16/12/2026 16:29:34', 'Software', 'Graduação II (Coordenadores)', 'Aprovado(a)']
    ] },
    { values: [
      ['Carimbo de data/hora', 'Nick:', 'Nick do(a) aluno(a):', 'Data e hora da graduação:', 'Tipo de graduação:', 'Status:'],
      ['07/10/2026', 'Aplicador', 'Lkzspd', '', 'Graduação II (Coordenadores)', 'Aprovado(a)'],
      ['15/12/2026', 'helxy.', 'Lkzspd', '15/12/2026 17:49:00', 'Graduação II (Coordenadores)', 'Aprovado(a)'],
      ['16/12/2026', 'Aplicador', 'Software', '', 'Graduação II (Coordenadores)', 'Reprovado(a)']
    ] }
  ]);
  const reference = new Date(2026, 11, 13);
  const approved = graduacoes.approval(records, 'lkzspd', reference, 2);
  assert.equal(approved.nick, 'Lkzspd');
  assert.ok(approved.url.includes('gid=1153256848&range=A3:F3'));
  const software = graduacoes.approval(records, 'Software', reference, 2);
  assert.equal(software.nick, 'Software', 'aprovação na aba atual também satisfaz a graduação');
  assert.ok(software.url.includes('gid=230455547&range=A2:H2'));
  assert.equal(graduacoes.approval(records, 'Software', new Date(2026, 11, 17), 2), null, 'aprovação anterior à pendência não serve');
  assert.equal(graduacoes.approval(records, 'Lkzspd', reference, 1), null, 'Graduação II não satisfaz Graduação I');
  assert.equal(graduacoes.approval(records, 'Lkzspd', new Date(2026, 11, 16), 2), null, 'aprovação anterior à pendência não serve');
});

test('falha na leitura oficial não se confunde com ausência de aprovação', async () => {
  await assert.rejects(graduacoes.load(async () => ({ ok: false, status: 403 }), 'key'), /confirmar o período/);
  await assert.rejects(graduacoes.load(async () => ({ ok: true, json: async () => ({ properties: { title: 'Relatórios - 01 Jan 2020 a 15 Jan 2020' } }) }), 'key'), /não cobre o período atual/);
  let calls = 0;
  await assert.rejects(graduacoes.load(async () => ({ ok: true, json: async () => (++calls === 1
    ? { properties: { title: `Relatórios - 01 Jan 2026 a 31 Dez ${new Date().getFullYear() + 1}` } }
    : { valueRanges: [{ values: [['Data']] }, {}] }) }), 'key'), /vazia ou indisponível/);
  assert.throws(() => graduacoes.parse([]), /duas abas/);
  assert.throws(() => graduacoes.parse([{ values: [['Data']] }, { values: [['Data']] }]), /formato da aba/);
});
