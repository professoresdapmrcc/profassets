const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('script1.js', 'utf8');
const start = source.indexOf('    const EXIT_SHEETS_API_KEY');
const end = source.indexOf('    const exitForm =', start);
assert.ok(start > 0 && end > start);
const code = `${source.slice(start, end)}\nglobalThis.helpers = { findExitSubgroups, findExitCompanyRole, buildSubgroupExitBBCode, buildSubgroupExpulsionBBCode, expulsionNicks, inspectExpulsionNicks };`;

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
        selectedText: (form, key) => form[key],
        Intl, Date, URL, console
    });
    vm.runInContext(code, context);
    return { ...context.helpers, urls };
}

const rows = {
    '1KQXx7TFtbNzMYHzOM5LMT7Fh61hiGOKZHux4K3Q6YpM': [['Coordenador(a)', '-Davyson'], ['Coordenador(a)', 'lpo'], ['Estagiário(a)', 'Elzumbi'], ['Conselheiro(a) da Administração', 'Pegas']],
    '1BJwyIbKfLl8arTIsA4vxtBvHlvx05HPG6VmauBBxlPo': [['Docente', '-Davyson\n'], ['Promotor', 'Pegas']],
    '1kFnRqlQ-8Bzlv578t9uC_T0C74jjsK3nbzBgRFTlAJM': [['Analista', '-Davyson'], ['Analista', '!Amber']],
    '1zksr3s1X3-JYTTnVEN8qzgJvZhHjxcUH0SF2lwpzjCk': [['Aplicador', '-Davyson'], ['Aplicador', 'lpo']]
};

test('finds every subgroup by exact nickname and its subgroup role', async () => {
    const helpers = setup(rows);
    const memberships = await helpers.findExitSubgroups(' -DAVYSON ');
    assert.deepEqual(Array.from(memberships, item => [item.group, item.role]), [
        ['da', 'Aplicador(a)'], ['spp', 'Analista'], ['cdc', 'Docente']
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
    assert.match(message, /Cargo\[\/b\].*Promotor\(a\)/);
    assert.match(message, /Motivo\[\/b\].*Saída da companhia/);
    assert.match(message, /Permissão\[\/b\].*Conselho/);
    const allGroups = await helpers.findExitSubgroups('-Davyson');
    assert.ok(allGroups.every(item => helpers.buildSubgroupExitBBCode({ nick_sai: '-Davyson', perm_sai: 'Conselho' }, item).includes('Conselho')));
});

test('finds the company role for automatic selection', async () => {
    const helpers = setup(rows);
    assert.equal(await helpers.findExitCompanyRole('-Davyson'), 'Coordenador');
    assert.equal(await helpers.findExitCompanyRole('Pegas'), 'Conselheiro');
    assert.equal(await helpers.findExitCompanyRole('SemRegistro'), '');
});

test('expulsion checks each nickname and uses its subgroup role and the same permission', async () => {
    const helpers = setup(rows);
    assert.deepEqual(Array.from(helpers.expulsionNicks(' -Davyson / lpo / -DAVYSON ')), ['-Davyson', 'lpo']);
    const entries = await helpers.inspectExpulsionNicks('-Davyson / lpo');
    assert.deepEqual(Array.from(entries, entry => [entry.nick, entry.companyRole, entry.memberships.length]), [
        ['-Davyson', 'Coordenador', 3], ['lpo', 'Coordenador', 1]
    ]);
    const messages = entries.flatMap(entry => entry.memberships.map(membership =>
        helpers.buildSubgroupExpulsionBBCode({ perm_ex: 'Conselho da Segurança' }, entry.nick, membership)
    ));
    assert.equal(messages.length, 4);
    assert.ok(messages.every(message => message.includes('Expulsão da Companhia') && message.includes('Conselho da Segurança')));
    assert.match(messages[0], /Aplicador\(a\)/);
});

test('blocks a complete lookup when one sheet is unavailable', async () => {
    const helpers = setup(rows, '1kFnRqlQ-8Bzlv578t9uC_T0C74jjsK3nbzBgRFTlAJM');
    await assert.rejects(helpers.findExitSubgroups('-Davyson'), /SPP.*503/);
});

test('rejects an empty subgroup roster instead of silently omitting its post', async () => {
    const helpers = setup({ ...rows, '1BJwyIbKfLl8arTIsA4vxtBvHlvx05HPG6VmauBBxlPo': [] });
    await assert.rejects(helpers.findExitSubgroups('-Davyson'), /CDC.*membros válidos/);
});
