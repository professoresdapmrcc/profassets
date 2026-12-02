const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('script1.js', 'utf8');
const start = source.indexOf('    const EXIT_SHEETS_API_KEY');
const end = source.indexOf('    const exitForm =', start);
assert.ok(start > 0 && end > start);
const code = `${source.slice(start, end)}\nglobalThis.helpers = { findExitSubgroups, buildSubgroupExitBBCode };`;

function setup(rowsBySheet, failedSheet) {
    const urls = [];
    const context = vm.createContext({
        fetch: async url => {
            urls.push(url);
            const sheetId = url.match(/spreadsheets\/([^/]+)\/values/)[1];
            if (sheetId === failedSheet) return { ok: false, status: 503 };
            return { ok: true, json: async () => ({ values: rowsBySheet[sheetId] || [] }) };
        },
        CONFIG: { subgroups: { cdc: { color: '#560c7e' }, spp: { color: '#351241' }, da: { color: '#8c54cc' } } },
        valueOf: (form, key) => form[key],
        Intl, Date, URL, console
    });
    vm.runInContext(code, context);
    return { ...context.helpers, urls };
}

const rows = {
    '1BJwyIbKfLl8arTIsA4vxtBvHlvx05HPG6VmauBBxlPo': [['Docente', '-Davyson\n'], ['Promotor', 'Pegas']],
    '1kFnRqlQ-8Bzlv578t9uC_T0C74jjsK3nbzBgRFTlAJM': [['Analista', '-Davyson'], ['Analista', '!Amber']],
    '1zksr3s1X3-JYTTnVEN8qzgJvZhHjxcUH0SF2lwpzjCk': [['Aplicador', '-Davyson'], ['Aplicador', 'lpo']]
};

test('finds every subgroup by exact nickname and its subgroup role', async () => {
    const helpers = setup(rows);
    const memberships = await helpers.findExitSubgroups(' -DAVYSON ');
    assert.deepEqual(Array.from(memberships, item => [item.group, item.role]), [
        ['cdc', 'Docente'], ['spp', 'Analista'], ['da', 'Aplicador']
    ]);
    assert.equal((await helpers.findExitSubgroups('lpo')).length, 1);
    assert.equal((await helpers.findExitSubgroups('Davyson')).length, 0);
    assert.ok(helpers.urls.every(url => url.includes('key=') && url.includes('/values/')));
});

test('uses the subgroup reason and role in the forum post', async () => {
    const helpers = setup(rows);
    const [membership] = await helpers.findExitSubgroups('Pegas');
    const message = helpers.buildSubgroupExitBBCode({ nick_sai: 'Pegas', perm_sai: 'Conselho' }, membership);
    assert.match(message, /\[b\]SAÍDA\[\/b\]/);
    assert.match(message, /Cargo\[\/b\].*Promotor/);
    assert.match(message, /Motivo\[\/b\].*Saída da companhia/);
    assert.match(message, /Permissão\[\/b\].*Conselho/);
});

test('blocks a complete lookup when one sheet is unavailable', async () => {
    const helpers = setup(rows, '1kFnRqlQ-8Bzlv578t9uC_T0C74jjsK3nbzBgRFTlAJM');
    await assert.rejects(helpers.findExitSubgroups('-Davyson'), /SPP.*503/);
});

test('rejects an empty subgroup roster instead of silently omitting its post', async () => {
    const helpers = setup({ ...rows, '1BJwyIbKfLl8arTIsA4vxtBvHlvx05HPG6VmauBBxlPo': [] });
    await assert.rejects(helpers.findExitSubgroups('-Davyson'), /CDC.*membros válidos/);
});
