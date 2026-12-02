const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assistencia.js', 'utf8').replace(
  /\binit\(\);\s*\}\)\(\);\s*$/,
  'globalThis.auditTest = { state, loadNexusReference, automaticEndDate, officialSheetDate };\n})();'
);

function setup(fetchResult) {
  const context = vm.createContext({
    Date, Intl, URL,
    document: {
      getElementById: () => ({ append() {} }),
      createElement: () => ({ dataset:{}, remove() {} }),
    },
    localStorage: { getItem: () => null },
    window: {},
    console: { error() {} },
    setTimeout: () => 0,
    fetch: fetchResult,
  });
  vm.runInContext(source, context);
  return context.auditTest;
}

test('reads current members and active leave from the official sheet', async () => {
  const audit = setup(async () => ({ ok: true, json: async () => ({ values: [
    ['Coordenador(a)', '-Davyson', '', '22 Nov 2026', '', '01 dez. 2026', '7', '08 dez. 2026', 'FALSE'],
    ['Professor(a)', 'Mariodany1', '', '', '', '', '', '', 'FALSE'],
  ] }) }));
  const reference = await audit.loadNexusReference();
  assert.equal(reference.membros_ativos.length, 2);
  assert.equal(reference.membros_ativos[0].cargo, 'Coordenador(a)');
  assert.equal(reference.promovidos[0].data, '2026-11-22');
  assert.equal(audit.automaticEndDate('-Davyson', '2026-11-23'), 'PAUSADO');
  assert.equal(audit.automaticEndDate('Mariodany1', '2026-12-01'), '31/12/2026');
});

test('failed sheet read prevents deadline calculation', async () => {
  const audit = setup(async () => { throw new Error('network unavailable'); });
  const reference = await audit.loadNexusReference();
  assert.equal(reference, null);
  assert.equal(audit.automaticEndDate('Mariodany1', '2026-12-01'), '');
});
