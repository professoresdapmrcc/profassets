const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const nexus = require('../nexusforum/nexusforum.js');
const { renderCss } = require('../nexusforum/build-css.cjs');
const base = 'https://www.policiarcc.com';

function roster(profilePaths, pagePaths = [], excludedPaths = []) {
  const href = value => ({ getAttribute: () => value });
  const row = (links, marked = true, outside = false) => ({
    querySelector: selector => selector === 'tr' ? null : marked,
    closest: selector => selector.startsWith('header') ? outside : false,
    querySelectorAll: () => links.map(href),
  });
  return {
    querySelectorAll: selector => selector === 'a[href]' ? pagePaths.map(href) : [
      row(profilePaths),
      row(excludedPaths, false),
      row(excludedPaths, true, true),
    ],
  };
}

test('sessão lê as variantes reais de _userdata sem avaliar o JavaScript do fórum', () => {
  const source = String.raw`_userdata["session_logged_in"] = true;
  _userdata.user_id = '321'; _userdata['username'] = 'D\'Ávila\x21\u002E';
  _userdata["user_level"] = 99;`;
  assert.equal(nexus.field(source, 'username'), "D'Ávila!.");
  assert.equal(nexus.field(source, 'session_logged_in'), true);
  assert.deepEqual(nexus.sessionFrom({ user_id: nexus.field(source, 'user_id'), username: nexus.field(source, 'username') }), { id: 321, nick: "D'Ávila!." });
  assert.equal(nexus.field('_userdata.user_id = -1;', 'user_id'), -1);
  for (const logged of [0, false, '0', 'false']) {
    assert.equal(nexus.sessionFrom({ user_id: 321, username: 'Membro', session_logged_in: logged }), null);
  }
  assert.equal(nexus.sessionFrom({ user_id: '1e20', username: 'Membro' }), null);
  assert.equal(nexus.sessionFrom({ user_id: 321, username: 'Convidado' }), null);
});

test('paginação normaliza aliases, separa a identidade do grupo e rejeita URLs inválidas', () => {
  const url = base + '/groups?g=10';
  for (const href of ['/g10p50-professores', '/groups?g=10&start=50', '/groupcp?group_id=10&start=50', '?start=50#members']) {
    const address = nexus.groupAddress(href, url, 10);
    assert.deepEqual([address.id, address.offset, address.url.href], [10, 50, url + '&start=50']);
  }
  for (const href of ['/g10-invalid/extra', '/g10professores', '/groups?g=10&start=bad', 'https://outside.test/g10-professores', 'https://[']) {
    assert.equal(nexus.groupAddress(href, url, 10), null);
  }
  const doc = roster(['/u321', 'https://outside.test/u789', 'https://['], ['/g10p50-professores', '/groups?g=10&start=50', '/g100p70-outra', '/groups?g=100&start=50'], ['/u555']);
  const parsed = nexus.userLinks(doc, url, 10);
  assert.deepEqual([...parsed.members], [321]);
  assert.deepEqual([...parsed.pages.keys()], [50]);
});

test('consulta membros nas páginas seguintes, encerra ciclos e não aceita redirecionamento a outro grupo', async () => {
  const professor = nexus.GROUPS.find(group => group.id === 10);
  const visited = [];
  const load = async url => {
    visited.push(url);
    return {
      url,
      doc: url.includes('start=50') ? roster(['/u321'], ['/g10-professores']) : roster(['/u123'], ['?start=50', '/g10p50-professores']),
    };
  };
  assert.equal(await nexus.inGroup(professor, 321, load), true);
  assert.equal(await nexus.inGroup(professor, 999, load), false);
  assert.equal(visited.length, 4);
  await assert.rejects(nexus.inGroup(professor, 321, async () => ({ url: base + '/groups?g=100', doc: roster(['/u321']) })), /lista do grupo/);
  await assert.rejects(nexus.inGroup(professor, 321, load, Date.now() - 1), /conferida por completo/);
});

test('prioriza cargo interno e preserva grupos confirmados quando outra consulta falha', async () => {
  const result = await nexus.checkGroups(nexus.GROUPS, 321, async group => {
    if (group.id === 458) throw new Error('Tempo esgotado');
    return [10, 231, 397, 9].includes(group.id);
  });
  assert.deepEqual(result.failed.map(item => item.id), [458]);
  assert.equal(nexus.permissions(result.confirmed).rank.id, 397);
  assert.equal(nexus.permissions([]).allowed, false);
  assert.equal(nexus.permissions(nexus.GROUPS.filter(item => item.id === 9)).allowed, true);
});

test('subgrupos são resolvidos por nome no catálogo do fórum e aliases ambíguos são ignorados', () => {
  const rows = [
    ['[PROF] Comissão de Desenvolvimento Cultural', '/g98-comissao'],
    ['CDC', '/groups?g=98'],
    ['SPP', '/g22-spp'],
    ['SPP', '/g23-spp'],
    ['DA', 'https://outside.test/g19-da'],
  ];
  const doc = { querySelectorAll: () => rows.map(([textContent, href]) => ({ textContent, getAttribute: () => href })) };
  const groups = nexus.findGroups(doc, [
    { name: 'Comissão de Desenvolvimento Cultural', aliases: ['CDC'], code: 'CDC' },
    { name: 'Serviço de Proteção dos Professores', aliases: ['SPP'], code: 'SPP' },
    { name: 'Departamento de Aplicação', aliases: ['DA'], code: 'DA' },
  ]);
  assert.deepEqual(groups.map(({ id, path, code }) => [id, path, code]), [[98, '/groups?g=98', 'CDC']]);
});

test('rotas reconhecem atalhos, slugs e conteúdo permitido, com fallback para hashes inválidos', () => {
  assert.equal(nexus.routeFor('#scripts/cac').script.code, 'CAC');
  assert.equal(nexus.routeFor('#documentos/grupos-internos').document.id, 'grupos internos');
  assert.equal(nexus.routeFor('#documentos/codigo%20penal').document.id, 'codigo penal');
  assert.deepEqual(nexus.routeFor('#propostas/1507'), { view: 'proposta', order: 1507 });
  assert.deepEqual(nexus.routeFor('#mural'), { view: 'inicio', anchor: 'mural' });
  assert.deepEqual(nexus.routeFor('#catalogo-cursos'), { view: 'scripts', anchor: 'catalogo-cursos' });
  for (const route of ['#%E0%A4%A', '#__proto__', '#administracao', '#mural/foo', '#scripts/cac/extra']) {
    assert.equal(nexus.routeFor(route).view, 'inicio');
  }
  assert.ok(nexus.searchIndex().some(item => nexus.matchesSearch(item.title, 'codigo penal')));
  assert.ok(nexus.searchIndex().some(item => nexus.matchesSearch(item.title, 'revisao ortografica')));
});

test('formata texto, Markdown e BBCode e só reconhece comandos de aula previstos', () => {
  const formatted = nexus.formatText('# Capítulo I\n**Norma** e [b]dever[/b]\n- ponto\n- outro\n\n> Citação\n[url=https://example.test]Referência[/url]\n<texto literal>');
  assert.match(formatted, /<h1>Capítulo I<\/h1>/);
  assert.match(formatted, /<strong>Norma<\/strong> e <strong>dever<\/strong>/);
  assert.match(formatted, /<ul>[\s\S]*<li>ponto<\/li>[\s\S]*<\/ul>/);
  assert.match(formatted, /<blockquote>Citação<\/blockquote>/);
  assert.match(formatted, /<a href="https:\/\/example\.test">Referência<\/a>/);
  assert.match(formatted, /&lt;texto literal&gt;/);
  assert.equal(nexus.lessonChoice(" alternarAula( 'ori_5' ); "), 'ori_5');
  assert.equal(nexus.lessonChoice("alternarAula('ori_6')"), undefined);
  assert.equal(nexus.lessonChoice("alternarAula('slide'); outraFuncao()"), undefined);
  for (const href of ['javascript:invalid', 'data:text/plain,texto', 'https://user:pass@example.test', 'https://[']) assert.equal(nexus.getUrl(href), null);
  assert.equal(nexus.getUrl('/t123').href, base + '/t123');
});

test('decisões finais substituem backups antigos e filtros respeitam acentos, lote e resultado', () => {
  const fixture = { ok: true, backups: [
    { id: 'novo', data: { nome_backup: 'Lote de novembro', timestamp: '2026-11-11T12:00:00Z', propostas: [
      { ordem: 123, titulo: 'Atualização das aulas', autor: 'Professora', resolvidaEmIso: '2026-11-11T12:00:00Z', resultadoChave: 'approved', resultadoFinal: 'Aprovada pela Liderança' },
      { ordem: 124, titulo: 'Proposta recusada', statusFinal: 'Reprovada', resultadoChave: 'rejected' },
    ], votos: [{ Ordem: 123, Nick: 'Avaliador', Veredito: 'Reprovada', Justificativa: 'Parecer' }] } },
    { id: 'antigo', data: { timestamp: '2026-10-11T12:00:00Z', Propostas: [{ Ordem: '123', Titulo: 'Título antigo' }] } },
    { id: 'ciclo_1794779706768_PCEYtK', data: { propostas: [{ ordem: 300 }] } },
  ] };
  const items = nexus.normalizeProposals(fixture);
  assert.deepEqual(items.map(item => [item.order, item.status]), [[124, 'rejected'], [123, 'approved']]);
  assert.equal(items[1].votes[0].comment, 'Parecer');
  assert.equal(nexus.filterProposals(items, 'atualizacao #123', 'approved', 'Lote de novembro')[0].title, 'Atualização das aulas');
  assert.equal(nexus.filterProposals(items, 'atualizacao', 'rejected').length, 0);
  assert.throws(() => nexus.normalizeProposals({ ok: false, backups: [] }), /fonte oficial/);
});

test('promoções sem membros são omitidas e lotes são ordenados pela data', () => {
  const items = nexus.normalizePromotions({ batches: [
    { id: 'antigo', promotedAt: '25/10/2026', promotions: [{ nickname: 'Membro A' }, null, { nickname: ' ' }] },
    { id: 'novo', promotedAt: '2026-11-25T05:00:00Z', promotions: [{ nickname: 'Membro B', previousRole: 'Professor', nextRole: 'Coordenador' }] },
    { id: 'vazio', promotions: [] },
  ] });
  assert.deepEqual(items.map(item => item.id), ['novo', 'antigo']);
  assert.equal(items[0].promotions[0].nextRole, 'Coordenador');
  assert.equal(items[1].promotions.length, 1);
  assert.deepEqual(nexus.normalizePromotions({ batches: [] }), []);
  assert.throws(() => nexus.normalizePromotions({ error: '404' }), /fonte oficial/);
});

test('CSV preserva vírgulas, aspas, linhas e colunas vazias', () => {
  assert.deepEqual(nexus.parseCsv('\uFEFFA,B,C\r\n1,"Nick ""A"", Jr.","duas\r\nlinhas"\r\n2,,3\r\n'), [
    ['A','B','C'], ['1','Nick "A", Jr.','duas\nlinhas'], ['2','','3'],
  ]);
});

test('fontes públicas usam requisições anônimas, lista restrita de IDs e cache recuperável', async context => {
  const requests = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push([String(url), options]);
    if (String(url).includes('getRecentPromotions') && requests.filter(([href]) => href.includes('getRecentPromotions')).length === 1) {
      return new Response('', { status: 404 });
    }
    const payload = String(url).includes('getRecentPromotions') ? { batches: [] }
      : String(url).includes('getTransparenciaPropostas') ? { ok: true, backups: [] }
      : { fields: { conteudo: { stringValue: 'Conteúdo de teste' }, titulo: { stringValue: 'Título' } } };
    return Response.json(payload);
  });
  const documents = await Promise.all([nexus.readContent('documentos', 'grupos internos'), nexus.readContent('documentos', 'grupos internos')]);
  assert.deepEqual(documents[0], { conteudo: 'Conteúdo de teste', titulo: 'Título' });
  assert.strictEqual(documents[0], documents[1]);
  const script = await nexus.readContent('scripts_aulas', 'cac');
  assert.equal(script.titulo, 'Título');
  await assert.rejects(nexus.readContent('documentos', 'privado'), /não encontrado/);
  await assert.rejects(nexus.readContent('users', 'cac'), /não encontrado/);
  await assert.rejects(nexus.readPromotions(), { status: 404 });
  assert.deepEqual(await nexus.readPromotions(), []);
  assert.deepEqual(await nexus.readProposals(), []);
  assert.equal(requests.length, 5);
  assert.match(requests[0][0], /\/documentos\/grupos%20internos$/);
  assert.ok(requests.every(([, options]) => options.credentials === 'omit' && options.signal instanceof AbortSignal));
});

test('bundle publicado é reproduzível a partir de todas as fontes de CSS', () => {
  const bundle = fs.readFileSync(path.join(__dirname, '../nexusforum/nexusforum.css'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(bundle, renderCss());
  assert.match(bundle, /#app #nf-dialog::backdrop/);
});



test('DOM real sanitiza a leitura, preserva fragmentos e limita ações dos scripts', async context => {
  const { execFile } = require('node:child_process');
  const { promisify } = require('node:util');
  const { tmpdir } = require('node:os');
  const { pathToFileURL } = require('node:url');
  const browser = [
    process.env.NEXUSFORUM_CHROMIUM,
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
    '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(candidate => candidate && fs.existsSync(candidate));
  if (!browser) return context.skip('Chromium indisponível. Defina NEXUSFORUM_CHROMIUM com o caminho do executável.');
  const root = path.resolve(tmpdir());
  const directory = fs.mkdtempSync(path.join(root, 'nexusforum-test-'));
  try {
    const script = pathToFileURL(path.resolve(__dirname, '../nexusforum/nexusforum.js')).href;
    const file = path.join(directory, 'check.html');
    fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><pre id="result"></pre>
      <script>const module = { exports: {} };</script><script src="${script}"></script>
      <script>
        const n = module.exports;
        const out = document.createElement('div');
        const input = [
          '<h2 id="cap">Capítulo</h2><a href="#cap">Ir</a><font>Preservado</font>',
          '<a href="javascript:void(0)">Sem destino</a><img src="data:," alt="Descartar">',
          '<p onclick="void(0)" class="page" id="main-content" data-action="session">Atributos descartados</p>',
          '<svg><text>Descartar</text></svg><iframe>Descartar</iframe>',
          '<button onclick="alternarAula(\\'ori_3\\');">Orientação</button>',
          '<div id="ori_3" style="display:none">Oculto</div>',
        ].join('');
        out.innerHTML = n.safeContent(input, true);
        const selected = new DOMParser().parseFromString(
          '<script>_userdata.session_logged_in=1;_userdata.user_id=77;_userdata.username="Nexus &amp; Teste";<\\/script>',
          'text/html');
        const lesson = document.createElement('div');
        lesson.innerHTML = n.safeContent('<p>Fala antiga</p><div data-script-block="copy"><p>Fala marcada</p></div>'
          + '<p class="instruction">Instrução</p><pre class="bbcode-block">[b]Código[/b]</pre>', true);
        n.addCopyButtons(lesson);
        const controls = [...lesson.querySelectorAll('button')].map(button => ({
          label: button.getAttribute('aria-label'),
          inline: button.textContent === '',
          text: n.copyText(button.parentElement),
        }));
        const payload = [
          controls,
          out.querySelector('a').getAttribute('href') === '#' + out.querySelector('h2').id,
          out.textContent.includes('Preservado'),
          !out.querySelector('a:nth-of-type(2)').hasAttribute('href'),
          !out.querySelector('img,svg,iframe,[onclick],[style],.page,#main-content,[data-action="session"]'),
          out.querySelector('button').dataset.value,
          out.querySelector('[data-nf-lesson]').hidden,
          !n.copyText(out).includes('Oculto'),
          n.forumSession(selected),
        ];
        document.querySelector('#result').textContent = btoa(JSON.stringify(payload));
      </script>`);
    const options = ['--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run'];
    options.push(`--user-data-dir=${path.join(directory, 'profile')}`, '--dump-dom', pathToFileURL(file).href);
    if (process.getuid?.() === 0) options.unshift('--no-sandbox');
    const { stdout } = await promisify(execFile)(browser, options, { timeout: 30000, windowsHide: true });
    const payload = stdout.match(/<pre id="result">([\w+/=]+)<\/pre>/)?.[1];
    assert.ok(payload, 'O navegador deve registrar o resultado da verificação do DOM.');
    assert.deepEqual(JSON.parse(Buffer.from(payload, 'base64').toString('latin1')),
       [[{ label: 'Copiar', inline: true, text: 'Fala antiga' },
        { label: 'Copiar', inline: true, text: 'Fala marcada' },
        { label: 'Copiar código', inline: true, text: '[b]Código[/b]' }],
        true, true, true, true, 'ori_3', true, true, { id: 77, nick: 'Nexus & Teste' }]);
  } finally {
    if (path.dirname(directory) === root && path.basename(directory).startsWith('nexusforum-test-')) {
      fs.rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  }
});


test('neve sazonal acompanha o calendário de São Paulo', () => {
  assert.equal(nexus.isChristmasSeason(new Date('2026-12-01T02:59:00Z')), false);
  assert.equal(nexus.isChristmasSeason(new Date('2026-12-01T03:00:00Z')), true);
  assert.equal(nexus.isChristmasSeason(new Date('2026-12-27T02:59:00Z')), true);
  assert.equal(nexus.isChristmasSeason(new Date('2026-12-27T03:00:00Z')), false);
});
