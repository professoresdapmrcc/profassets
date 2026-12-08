(() => {
  'use strict';
  const FORUM = 'https://www.policiarcc.com';
  const FIRESTORE = 'https://firestore.googleapis.com/v1/projects/nexusprof/databases/(default)/documents';
  const GROUPS = [
    { id: 10, path: '/g10-professores', cargo: 'Professor(a)' },
    { id: 458, path: '/g458-coordenadores-dos-professores', cargo: 'Coordenador(a)' },
    { id: 231, path: '/g231-graduadores-dos-professores', cargo: 'Graduador(a)' },
    { id: 397, path: '/g397-estagiarios-dos-professores', cargo: 'Estagiário(a)' },
    { id: 72, path: '/g72-conselho-dos-professores', cargo: 'Conselheiro(a)' },
    { id: 11, path: '/g11-lideranca-dos-professores', cargo: 'Liderança' },
    { id: 9, path: '/g9-corregedoria', cargo: 'Corregedor(a)' },
    { id: 721, path: '/g721-procuradoria-militar-de-justica', cargo: 'Procurador(a)' },
    { id: 110, path: '/g110-grupamento-de-acoes-taticas-especiais', cargo: 'GATE' },
  ];
  const SCRIPTS = [
    { id: 'cac', code: 'CAC', track: 'professores', title: 'Aperfeiçoamento Comunicativo', description: 'Comunicação clara para aplicar o curso.', audience: 'Sargentos+', icon: 'fa-comments' },
    { id: 'cro', code: 'CRO', track: 'professores', title: 'Revisão Ortográfica', description: 'Escrita e orientação com precisão.', audience: 'Cabos+', icon: 'fa-spell-check' },
    { id: 'cap', code: 'CAP', track: 'professores', title: 'Aperfeiçoamento de Praças', description: 'Preparação para a próxima etapa.', audience: 'Subtenentes', icon: 'fa-user-graduate' },
    { id: 'acl', code: 'ACL', track: 'professores', title: 'Conhecimento Linguístico', description: 'Avaliação de domínio da linguagem.', audience: 'Cabos+', icon: 'fa-language' },
    { id: 'cop', code: 'COP', track: 'coordenadores', title: 'Oratória Pública', description: 'Comunicação diante do público.', audience: 'Aspirantes+', icon: 'fa-bullhorn' },
    { id: 'cda', code: 'CDA', track: 'coordenadores', title: 'Desenvolvimento Argumentativo', description: 'Construção e defesa de ideias.', audience: 'Subtenentes+', icon: 'fa-message' },
    { id: 'orientacao', code: 'ORI', track: 'coordenadores', title: 'Orientações', description: 'Acompanhamento da evolução dos professores.', audience: 'Professores', icon: 'fa-compass' },
    { id: 'acompanhamento', code: 'ACO', track: 'coordenadores', title: 'Acompanhamento de Aula', description: 'Observação e devolutiva de aulas.', audience: 'Professores', icon: 'fa-chalkboard-user' },
    { id: 'grad1', code: 'G.I', track: 'graduadores', title: 'Graduação I', description: 'Primeira etapa de aperfeiçoamento.', audience: 'Professores', icon: 'fa-medal' },
    { id: 'grad2', code: 'G.II', track: 'graduadores', title: 'Graduação II', description: 'Formação avançada de coordenadores.', audience: 'Coordenadores', icon: 'fa-award' },
    { id: 'da-teste-admissao', code: 'DA', track: 'aplicacao', title: 'Teste de Admissão do DA', description: 'Roteiro de admissão da Companhia.', audience: 'Aplicadores', icon: 'fa-clipboard-check' },
  ];
  const SCRIPT_TRACKS = [
    { id: 'all', label: 'Todos' },
    { id: 'professores', label: 'Professores' },
    { id: 'coordenadores', label: 'Coordenadores' },
    { id: 'graduadores', label: 'Graduadores' },
    { id: 'aplicacao', label: 'Aplicação' },
  ];
  const DOCUMENTS = [
    { id: 'regimento', title: 'Regimento Interno', description: 'Direitos, deveres e normas de conduta da Companhia.' },
    { id: 'grupos internos', title: 'Grupos Internos e Normas', description: 'As funções e regras dos grupos internos da Companhia.' },
    { id: 'codigo penal', title: 'Código Penal', description: 'Infrações e medidas disciplinares da Companhia.' },
  ];
  const ASSET = 'https://nexusprof.netlify.app/imgs/';
  const SITE = 'https://nexusprof.netlify.app';
  const SUBGROUPS = [
    { name: 'Departamento de Aplicação', aliases: ['Dep. Aplicação', 'DA'], code: 'DA', image: 'da-imagem.png', label: 'INTEGRAÇÃO', description: 'A porta de entrada para novas trajetórias.' },
    { name: 'Serviço de Proteção dos Professores', aliases: ['SPP'], code: 'SPP', image: 'spp-imagem.png', label: 'PROTEÇÃO', description: 'Confiança e segurança para quem ensina.' },
    { name: 'Comissão de Desenvolvimento Cultural', aliases: ['CDC'], code: 'CDC', image: 'cdc-imagem.png', label: 'CULTURA', description: 'Ideias e histórias que aproximam pessoas.' },
  ];
  const app = typeof document === 'undefined' ? null : document.getElementById('app');
  const state = { user: null, groups: [], subgroups: [], view: 'inicio', scriptFilter: 'all', font: 'padrao' };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const normalized = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLocaleLowerCase('pt-BR');
  const matchesSearch = (text, query) => normalized(query).split(/\s+/).every(word => normalized(text).includes(word));
  const list = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
  const publicCache = new Map();

  function getUrl(value, base = FORUM) {
    try {
      const url = new URL(value, base);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch { return null; }
  }
  function field(script, key) {
    const pattern = new RegExp(String.raw`\b_userdata\s*(?:\.\s*${key}\b|\[\s*["']${key}["']\s*\])\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|-?\d+\b|true\b|false\b)`, 'g');
    const token = [...script.matchAll(pattern)].at(-1)?.[1];
    if (!token) return null;
    if (/^-?\d+$/.test(token)) return Number(token);
    if (token === 'true' || token === 'false') return token === 'true';
    const escapes = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v' };
    return token.slice(1, -1).replace(/\\(?:u([\da-f]{4})|x([\da-f]{2})|([^\r\n])|\r?\n)/gi,
      (_, unicode, hex, char) => unicode || hex ? String.fromCharCode(parseInt(unicode || hex, 16)) : escapes[char] ?? char ?? '');
  }
  function sessionFrom(data) {
    const id = Number(data?.user_id);
    const nick = String(data?.username ?? '').trim();
    const logged = data?.session_logged_in;
    if ([false, 0, '0', 'false'].includes(logged) || !Number.isSafeInteger(id) || id < 1
      || !nick || /^(anonymous|convidado|guest)$/i.test(nick)) return null;
    return { id, nick };
  }
  const parseHtml = html => new DOMParser().parseFromString(html, 'text/html');
  function forumSession(doc) {
    const source = [...doc.querySelectorAll('script:not([src])')].map(script => script.textContent).join('\n');
    const profile = sessionFrom(Object.fromEntries(['user_id', 'username', 'session_logged_in'].map(key => [key, field(source, key)])));
    if (profile) {
      const decoder = doc.createElement('textarea');
      decoder.innerHTML = profile.nick;
      profile.nick = decoder.value.trim();
      return sessionFrom({ user_id: profile.id, username: profile.nick });
    }
    return null;
  }
  async function request(url, options = {}, format = 'json', timeout = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { credentials: 'omit', ...options, signal: controller.signal });
      if (!response.ok) throw Object.assign(new Error('Fonte temporariamente indisponível.'), { status: response.status });
      return { data: await response[format](), url: response.url || String(url) };
    } finally { clearTimeout(timer); }
  }
  function cached(key, loader, ttl = 300000) {
    const current = publicCache.get(key);
    if (current && current.expires > Date.now()) return current.promise;
    const entry = { expires: Infinity };
    entry.promise = Promise.resolve().then(loader).then(value => {
      entry.expires = Date.now() + ttl;
      return value;
    }, error => {
      publicCache.delete(key);
      throw error;
    });
    publicCache.set(key, entry);
    return entry.promise;
  }
  async function forumPage(path, timeout) {
    const url = getUrl(path);
    if (location.origin !== FORUM || url?.origin !== FORUM) throw new Error('Abra o Nexus dentro do fórum para confirmar sua conta.');
    const response = await request(url, { credentials: 'same-origin', cache: 'no-store' }, 'text', timeout);
    const final = getUrl(response.url);
    if (final?.origin !== FORUM) throw new Error('O fórum retornou um endereço inesperado.');
    const doc = parseHtml(response.data);
    if (/^\/login(?:\/|$)/.test(final.pathname) || doc.querySelector('form[action^="/login"] input[type="password"]') && !forumSession(doc)) {
      throw new Error('Entre na sua conta do fórum para continuar.');
    }
    return { doc, url: final };
  }
  function groupAddress(value, base = FORUM, currentGroup = null) {
    const url = getUrl(value, base);
    if (url?.origin !== FORUM) return null;
    const pretty = url.pathname.match(/^\/g(\d+)(?:p(\d+))?(?:-[^/]*)?\/?$/i);
    const queryRoute = /^\/(?:groups|groupcp)\/?$/.test(url.pathname);
    if (!pretty && !queryRoute) return null;
    const offset = pretty?.[2] ?? url.searchParams.get('start') ?? '0';
    const id = pretty?.[1] ?? url.searchParams.get('g') ?? url.searchParams.get('group_id')
      ?? (queryRoute && url.searchParams.has('start') ? currentGroup : null);
    if (!/^\d+$/.test(id ?? '') || !/^\d+$/.test(offset)) return null;
    const canonical = new URL('/groups', FORUM);
    canonical.searchParams.set('g', Number(id));
    if (Number(offset)) canonical.searchParams.set('start', Number(offset));
    return { id: Number(id), offset: Number(offset), url: canonical };
  }
  function userLinks(doc, url, groupId) {
    const members = new Set();
    const rows = doc.querySelectorAll('form[action*="groupcp"] tr, form[action*="/groups"] tr, .memberlist tr, #cp-main tr, table.forumline tr, table.table1 tr, .table1 tr');
    for (const row of rows) {
      if (row.querySelector('tr') || row.closest('header, footer, nav, #page-header, #pun-navlinks')) continue;
      const marker = row.querySelector('a[href*="privmsg"], input[name*="member"]');
      const roster = row.closest('.memberlist, form[action*="groupcp"], form[action*="/groups"]');
      if (!marker && !roster) continue;
      for (const link of row.querySelectorAll('a[href]')) {
        const profile = getUrl(link.getAttribute('href'), url);
        const id = profile?.origin === FORUM && profile.pathname.match(/^\/u(\d+)\/?$/i)?.[1];
        if (id) members.add(Number(id));
      }
    }
    const pages = new Map();
    for (const link of doc.querySelectorAll('a[href]')) {
      const page = groupAddress(link.getAttribute('href'), url, groupId);
      if (page?.id === groupId) pages.set(page.offset, page.url);
    }
    return { members, pages };
  }
  async function inGroup(group, userId, load = forumPage, deadline = Date.now() + 20000) {
    const queue = new Map([[0, new URL(group.path, FORUM)]]);
    const seen = new Set();
    for (const [offset, url] of queue) {
      const remaining = deadline - Date.now();
      if (seen.size >= 40 || remaining <= 0) throw new Error('A lista do grupo não pôde ser conferida por completo.');
      seen.add(offset);
      const page = await load(url.href, Math.min(remaining, 8000));
      if (groupAddress(page.url)?.id !== group.id) throw new Error('O fórum não retornou a lista do grupo selecionado.');
      const { members, pages } = userLinks(page.doc, page.url, group.id);
      if (members.has(userId)) return true;
      for (const [next, link] of pages) if (!seen.has(next)) queue.set(next, link);
    }
    return false;
  }
  function findGroups(doc, definitions) {
    const choices = [...doc.querySelectorAll('a[href], select[name="g"] option[value]')].flatMap(element => {
      const address = groupAddress(element.getAttribute('href') ?? '/groups?g=' + element.value);
      return address ? [{ address, name: normalized(element.textContent).replace(/^\[prof\]\s*/, '') }] : [];
    });
    return definitions.flatMap(group => {
      const names = [group.name, ...(group.aliases || [])].filter(Boolean).map(normalized);
      const matches = new Map(choices.filter(choice => names.includes(choice.name)).map(({address}) => [address.id, address]));
      if (matches.size !== 1) return [];
      const [{ id, url }] = matches.values();
      return [{ ...group, id, path: url.pathname + url.search }];
    });
  }
  function permissions(groups) {
    const rank = [11, 72, 397, 231, 458, 10, 9, 721, 110].map(id => groups.find(group => group.id === id)).find(Boolean);
    return { rank, allowed: Boolean(rank) };
  }
  async function checkGroups(groups, userId, check = inGroup) {
    const confirmed = [];
    const failed = [];
    const deadline = Date.now() + 24000;
    await Promise.all(Array.from({ length: Math.min(4, groups.length) }, async (_, worker) => {
      for (let i = worker; i < groups.length; i += 4) {
        try { if (await check(groups[i], userId, undefined, deadline)) confirmed.push(groups[i]); }
        catch { failed.push(groups[i]); }
      }
    }));
    return { confirmed: groups.filter(group => confirmed.includes(group)), failed: groups.filter(group => failed.includes(group)) };
  }
  async function identify() {
    if (location.origin !== FORUM) throw new Error('Abra o Nexus dentro do fórum para confirmar sua conta.');
    const user = sessionFrom(window._userdata) || forumSession((await forumPage('/forum')).doc);
    if (!user) throw new Error('Entre na sua conta do fórum para abrir o Nexus.');
    const directory = forumPage('/groups', 8000).then(({ doc }) => findGroups(doc, SUBGROUPS), () => []);
    const { confirmed, failed } = await checkGroups(GROUPS, user.id);
    if (!permissions(confirmed).allowed) {
      throw new Error(failed.length ? 'O fórum não respondeu a todas as consultas de acesso. Tente novamente.'
        : 'Sua conta não aparece nos grupos com acesso ao Nexus.');
    }
    state.user = user;
    state.groups = confirmed;
    state.partial = Boolean(failed.length);
    void directory.then(groups => checkGroups(groups, user.id)).then(({ confirmed }) => {
      if (state.user !== user) return;
      state.subgroups = confirmed;
      if (state.view === 'subgrupos' || state.view === 'perfil') updateGroupCards();
    });
  }
  function homeSections() {
    return `<section class="cta-banner impact-sequence new-arrivals-section"><div class="impact-panel new-arrivals-panel"><div class="impact-heading new-arrivals-heading"><span>Tripulação recém-chegada</span><h2>Novos professores.<br><strong>Já em órbita.</strong></h2><p class="new-arrivals-intro">As entradas mais recentes da Companhia, conectadas diretamente à nossa lista de membros.</p></div><div class="impact-flow new-arrivals-grid" id="home-arrivals">Consultando a lista de membros…</div></div></section>
    <section class="home-approved-proposals"><div class="home-approved-proposals-shell"><header class="home-approved-proposals-heading"><span>Conselho em pauta</span><h2>Últimas propostas aprovadas</h2></header><div class="home-approved-proposals-list" id="home-proposals">Consultando propostas…</div><a class="home-approved-proposals-all" href="#propostas">Ver todas ↗</a></div></section>
    <section class="home-ranking-section"><div class="home-ranking-shell"><article class="home-ranking-panel home-ranking-panel--podium"><header><span>Companhia dos Professores</span><h2>Ranking interno</h2><p>Os três primeiros do Professor do Mês.</p></header><div class="home-ranking-podium" id="home-ranking">Consultando ranking…</div></article><article class="home-ranking-panel home-ranking-panel--highlights"><header><span>Professores · Coordenadores · Graduadores</span><h2>Destaques da semana</h2><p>Quem se destacou nas abas de cada cargo.</p></header><div class="home-highlight-list" id="home-highlights">Consultando destaques…</div></article></div></section>
    <section class="promotion-showcase"><div class="promotion-showcase-shell"><header class="promotion-showcase-heading"><p class="eyebrow">Ascensão da semana</p><h2><span>Novos cargos.</span><br><em>Novas órbitas.</em></h2><p>Quem avançou na última transparência e assumiu uma nova missão na Companhia.</p><div class="promotion-showcase-actions"><a href="#promocoes">Ver transparência completa ↗</a></div><small class="promotion-showcase-signature">NEXUS / PROMOVIDOS</small></header><div class="promotion-showcase-track" id="home-promotions">As promoções estão disponíveis na transparência completa.</div></div></section>
    <section id="tour-start" class="valores-section"><div class="container"><div class="section-heading section-heading--center"><p class="eyebrow">Nossa constelação</p><h2 class="section-title">O que nos mantém em <em>órbita</em></h2><p class="section-intro">Três forças diferentes, conectadas pelo mesmo propósito: fazer o conhecimento chegar mais longe.</p></div><div class="values-constellation"><div class="constellation-orbit constellation-orbit--outer"></div><div class="constellation-orbit constellation-orbit--inner"></div><div class="values-core"><img src="${ASSET}logo.png" alt="Símbolo NEXUS"><small>Nosso propósito</small><strong>Conhecimento</strong></div>${[['Compromisso','Assumimos cada missão como parte de algo maior e construímos impacto real juntos.'],['Excelência','Cuidamos dos detalhes e colocamos intenção, qualidade e paixão em tudo que fazemos.'],['Inclusão','Criamos espaço para cada voz, reconhecendo que diferenças tornam a Companhia mais forte.']].map(([name,description],i)=>`<article class="value-node value-node--${['commitment','excellence','inclusion'][i]}"><span class="value-node-index">0${i+1}</span><div><h3>${name}</h3><p>${description}</p></div></article>`).join('')}</div></div></section>
    <section class="mascote-section"><div class="mascote-content"><div class="mascote-stage"><div class="pixel-grid"></div><span class="mascote-stamp">NEXUS<br>CHARACTER<br>FILE #01</span><div class="mascote-image"><img src="${ASSET}grifo-image.png" alt="UVA, mascote dos Professores"><span class="mascote-name">UVA</span></div><div class="mascote-status">Guardião em missão</div></div><div class="mascote-text"><p class="eyebrow">Arquivo do guardião</p><h2>Força de leão.<br>Visão de águia.<br>Alma de <em>professor.</em></h2><p class="mascote-lead">UVA é o grifo que protege o maior tesouro da Companhia: o conhecimento.</p><div class="dossier-facts"><div><span>Espécie</span><strong>Grifo real</strong></div><div><span>Virtude</span><strong>Sabedoria</strong></div><div><span>Missão</span><strong>Inspirar</strong></div></div><p>Com olhos atentos e asas que atravessam horizontes, ele representa a coragem de explorar, a generosidade de ensinar e a curiosidade de nunca parar de aprender.</p><div class="mascote-quote"><span>Aprender é uma aventura.<br><strong>Ensinar é uma missão.</strong></span></div></div></div></section>
    <section class="grupos-section"><div class="grupos-container"><div class="grupos-heading"><div class="section-heading"><p class="eyebrow">Arquitetura da Companhia</p><h2 class="section-title">Três subgrupos.<br><em>Um só propósito.</em></h2></div><p class="section-intro">Três especialidades que operam de formas diferentes e avançam na mesma direção.</p></div><div class="subgroups-clean-grid">${SUBGROUPS.map((group,i)=>`<a class="grupo-item subgroup-clean-card subgroup-clean-card--${['application','protection','culture'][i]}" href="#subgrupos"><span class="subgroup-card-top"><small>0${i+1}</small><strong>${group.label}</strong></span><span class="subgroup-monogram">${group.code}</span><span class="subgroup-emblem"><img src="${ASSET+group.image}" alt="Emblema de ${group.name}" class="grupo-emblema"></span><span class="subgroup-card-copy"><strong class="grupo-titulo">${group.name}</strong><small>${group.description}</small></span><span class="grupo-action">Explorar →</span></a>`).join('')}</div><div class="subgroups-unity"><span>TRÊS FRENTES</span><i><b></b></i><strong>CONHECIMENTO EM MOVIMENTO</strong></div></div></section>
    <section id="mural" class="mural-section"><div class="container"><div class="mural-header"><div class="mural-title-wrapper"><p class="eyebrow">Álbum coletivo</p><h2 class="section-title">Memórias que merecem ficar na <em>parede.</em></h2><p class="mural-subtitle">Retratos espontâneos, grandes conquistas e histórias que só quem viveu entende.</p></div></div><div class="mural-board"><div class="board-caption"><span>PROF • MEMÓRIAS</span><strong>Arquivo vivo</strong></div><div class="photo-grid" id="home-photos">Consultando mural…</div></div></div></section>
    <details id="atalhos-oficiais" class="subforum-page"><summary class="subforum-hero"><span>CENTRAL DE NAVEGAÇÃO</span><h2>Atalhos oficiais</h2><p>Documentos, ferramentas e links do fórum em um só lugar.</p></summary><nav class="subforum-sections"><a href="https://www.policiarcc.com/t32243-prof-requerimentos-da-companhia">Requerimentos</a><a href="https://www.policiarcc.com/t35734-prof-ouvidoria">Ouvidoria</a><a href="https://www.policiarcc.com/t35035-prof-lista-de-membros">Lista de membros</a></nav></details>`;
  }
  function renderCourses() {
    const visible = SCRIPTS.filter(script => state.scriptFilter === 'all' || script.track === state.scriptFilter);
    const trackName = id => SCRIPT_TRACKS.find(track => track.id === id)?.label || 'Aplicação';
    return `<div class="courses-page forum-courses"><section class="courses-hero"><div class="courses-hero-grid"></div><div class="courses-hero-inner"><div class="courses-hero-copy"><p class="courses-kicker"><span></span>Central NEXUS / Cursos</p><h1>Conhecimento em<br><strong>modo de aplicação.</strong></h1><p>Scripts e graduações organizados pela função que aplica cada conteúdo.</p><a class="forum-courses-jump" href="#catalogo-cursos">Ver scripts <i class="fa-solid fa-arrow-down" aria-hidden="true"></i></a></div><div class="forum-courses-board"><span>ACADEMIA NEXUS</span><strong>${SCRIPTS.length}</strong><small>roteiros em quatro trilhas</small><div>${SCRIPT_TRACKS.slice(1).map(track => `<span>${track.label}<b>${SCRIPTS.filter(script => script.track === track.id).length.toString().padStart(2,'0')}</b></span>`).join('')}</div></div></div></section><section class="courses-catalog" id="catalogo-cursos"><div class="courses-catalog-inner"><header class="courses-section-heading"><div><p class="courses-eyebrow">Scripts de aula</p><h2>Escolha o roteiro.</h2></div><p>Filtre por cargo ou veja todos os conteúdos.</p></header><div class="course-filters" role="group" aria-label="Filtrar scripts por cargo">${SCRIPT_TRACKS.map(track => `<button type="button" class="course-filter${state.scriptFilter === track.id ? ' is-active' : ''}" data-action="script-filter" data-value="${track.id}" aria-pressed="${state.scriptFilter === track.id}">${track.label}</button>`).join('')}</div><div class="course-grid">${visible.map(script => `<a class="course-card course-card--${script.track === 'professores' ? 'prof' : script.track === 'coordenadores' ? 'coord' : script.track === 'graduadores' ? 'grad' : 'da'}" href="${scriptRoute(script)}"><span class="course-code">${script.code}</span><i class="fa-solid ${script.icon} course-icon" aria-hidden="true"></i><span class="course-card-copy"><small>Trilha ${trackName(script.track)}</small><strong>${escape(script.title)}</strong><span>${escape(script.description)}</span></span><span class="course-audience">${escape(script.audience)}</span><i class="fa-solid fa-arrow-up-right-from-square course-arrow" aria-hidden="true"></i></a>`).join('')}</div></div></section></div>`;
  }
  function body() {
    if (state.view === 'scripts') return renderCourses();
    if (state.view === 'documentos') return pagePanel('Documentações', 'Consulte os documentos oficiais da Companhia dos Professores.',
      `<div class="nf-grid">${DOCUMENTS.map(item => `<a href="${docRoute(item)}" class="nf-tile"><strong>${escape(item.title)}</strong><small>${escape(item.description)}</small><span>Consultar documento →</span></a>`).join('')}</div>`);
    if (state.view === 'documento') return pagePanel(state.document.title, 'Documento oficial da Companhia dos Professores.',
      `<p><a href="#documentos">← Todos os documentos</a></p>
      <div class="nf-tools"><label>Buscar neste documento<input type="search" id="nf-reading-search" disabled></label><div id="nf-toc"></div></div>
      <div id="nf-reading-results" aria-live="polite"></div>
      <article class="public-document-content" id="public-document-content" aria-busy="true">Carregando documento…</article>`);
    if (state.view === 'script') return `<div class="forum-script-page"><div class="forum-script-heading">
      <a class="forum-back-link" href="#catalogo-cursos">← Todos os scripts</a>
      <span>${state.script.code} · ${SCRIPT_TRACKS.find(track => track.id === state.script.track).label}</span>
      <h1>${escape(state.script.title)}</h1><p id="script-subtitle"></p></div>
      <article class="forum-script-paper" id="script-content" aria-busy="true">Carregando script…</article></div>`;
    if (state.view !== 'inicio') return renderExtra();

    return `<section class="hero-section"><div class="hero-glow one"></div><div class="hero-glow two"></div><div class="hero-content"><div class="hero-copy"><p class="eyebrow">Companhia dos Professores • RCC</p><h1>Conhecimento que <em>conecta.</em><br>Pessoas que transformam.</h1><p class="hero-lead">Um espaço feito para compartilhar saberes, desenvolver talentos e fortalecer quem ensina e aprende todos os dias.</p><div class="hero-actions"><a class="hero-primary" href="#tour-start">Explorar o NEXUS ↓</a><a class="hero-secondary" href="#scripts">Explorar cursos</a></div></div><div class="hero-visual" aria-label="Identidade visual NEXUS"><div class="hero-orbit"></div><div class="hero-logo-card"><span>NEXUS</span><img src="${ASSET}logo.png" alt="Logo NEXUS"><small>Conhecimento em movimento</small></div><img class="hero-character" src="${ASSET}personagem-hero.png" alt="Personagem em pixel art"><img class="hero-star" src="${ASSET}estrela-hero.png" alt=""><div class="hero-note"><strong>Ensinar inspira.</strong> Aprender transforma.</div></div></div></section>${homeSections()}`;
  }
  function footer() {
    return `<footer class="nexus-site-footer" aria-label="Rodapé do site"><div class="nexus-footer-inner"><div class="nexus-footer-brandbar"><a href="#inicio" class="nexus-footer-identity" aria-label="NEXUS - Página inicial"><span class="nexus-footer-identity-mark"><img src="${ASSET}logo-n.png" alt=""></span><span class="nexus-footer-identity-copy"><strong>NEXUS</strong><small>Conhecimento em movimento</small></span></a><a href="#atalhos-oficiais" class="nexus-footer-primary-action"><span>Atalhos oficiais</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></div><div class="nexus-footer-reference-grid"><div class="nexus-footer-about"><span class="nexus-footer-about-label">Companhia dos Professores</span><p>O NEXUS é o ponto de encontro da Companhia dos Professores: um espaço para compartilhar conhecimento, acompanhar projetos e fortalecer conexões que transformam aprendizado em movimento.</p></div><nav aria-label="Acesso rápido"><h3 class="nexus-footer-column-title">Acesso rápido</h3><ul class="nexus-footer-link-list"><li><a href="#inicio">Início</a></li><li><a href="#companhia">Companhia</a></li><li><a href="#subgrupos">Subgrupos</a></li><li><a href="${SITE}/weekly" target="_blank" rel="noopener noreferrer">Weekly</a></li><li><a href="#mural">Mural</a></li></ul></nav><div aria-label="Redes sociais"><h3 class="nexus-footer-column-title">Redes sociais</h3><ul class="nexus-footer-social-list"><li><a href="https://discord.com/invite/DQ8QwpZCyJ" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-discord"></i><span>Discord</span></a></li><li><a href="https://instagram.com/PoliceRCC" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-instagram"></i><span>Instagram</span></a></li><li><a href="https://facebook.com/PoliciaRCC" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-facebook-f"></i><span>Facebook</span></a></li><li><a href="https://twitter.com/PoliceRCC" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-x-twitter"></i><span>X / Twitter</span></a></li></ul></div></div><div class="nexus-footer-bottom nexus-footer-reference-bottom"><div class="nexus-footer-legal-block"><p class="nexus-footer-copyright">© ${new Date().getFullYear()} NEXUS - conhecimento em movimento.</p><nav class="nexus-footer-legal" aria-label="Informações legais"><a href="${SITE}/privacidade" target="_blank" rel="noopener noreferrer">Privacidade</a><a href="${SITE}/termos" target="_blank" rel="noopener noreferrer">Termos</a><a href="${SITE}/contato" target="_blank" rel="noopener noreferrer">Contato</a></nav></div><div class="nexus-footer-credits"><p>Idealizado por <strong>,Novembro</strong></p><i aria-hidden="true"></i><p>Desenvolvido por <strong>Sr.Gabriel</strong></p><i aria-hidden="true"></i><p>Design por <strong>.Brendon</strong></p></div></div></div></footer>`;
  }
  const valueOf = value => value?.stringValue ?? value?.integerValue ?? value?.timestampValue ?? '';
  const fieldsOf = data => Object.fromEntries(Object.entries(data?.fields ?? {}).map(([key, value]) => [key, valueOf(value)]));
  const safeUrl = value => {
    const url = value && getUrl(value);
    return url?.protocol === 'https:' ? escape(url.href) : '';
  };
  const habboAvatar = nick => `https://www.habbo.com.br/habbo-imaging/avatarimage?user=${encodeURIComponent(nick)}&direction=2&head_direction=3&gesture=sml&size=l`;
  const functionsUrl = 'https://us-central1-nexusprof.cloudfunctions.net/';
  function readContent(collection, id) {
    const items = collection === 'documentos' ? DOCUMENTS : collection === 'scripts_aulas' ? SCRIPTS : [];
    if (!items.some(item => item.id === id)) return Promise.reject(new Error('Conteúdo não encontrado.'));
    const url = `${FIRESTORE}/${collection}/${encodeURIComponent(id)}`;
    return cached(url, async () => fieldsOf((await request(url)).data));
  }

  const allowedTags = new Set('P BR B STRONG I EM U S DEL H1 H2 H3 H4 H5 H6 UL OL LI BLOCKQUOTE TABLE CAPTION THEAD TBODY TFOOT TR TH TD DIV SPAN A HR IMG SMALL DETAILS SUMMARY PRE CODE SUP SUB MARK BUTTON SECTION ARTICLE'.split(' '));
  const dropTags = new Set('SCRIPT STYLE IFRAME OBJECT EMBED FORM INPUT SELECT TEXTAREA TEMPLATE LINK META BASE NOSCRIPT'.split(' '));
  const lessonChoice = value => String(value ?? '').trim().match(/^alternarAula\(\s*(['"])(slide|habbo|ori_[1-5])\1\s*\)\s*;?$/)?.[2];
  function formatText(source) {
    const bb = { b: 'strong', i: 'em', u: 'u', s: 's', quote: 'blockquote', center: 'div', code: 'code', size: 'span', color: 'span', font: 'span', list: 'ul', table: 'table', tr: 'tr', td: 'td' };
    const inline = text => text
      .replace(/\[url=([^\]\n]+)\]([\s\S]*?)\[\/url\]/gi, '<a href="$1">$2</a>')
      .replace(/\[url\]([^\]\n]+)\[\/url\]/gi, '<a href="$1">$1</a>')
      .replace(/\[img\]([^\]\n]+)\[\/img\]/gi, '<img src="$1" alt="">')
      .replace(/\[(\/?)(b|i|u|s|quote|center|code|size|color|font|list|table|tr|td)(?:=[^\]]+)?\]/gi,
        (_, close, tag) => `<${close}${bb[tag.toLowerCase()]}>`)
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
    const result = [];
    let listTag;
    let codeLines;
    const paragraph = [];
    const flush = () => {
      if (!paragraph.length) return;
      result.push('<p>' + paragraph.splice(0).join('<br>\n') + '</p>');
    };
    for (const line of escape(source).replace(/\r\n?/g, '\n').split('\n')) {
      if (/^```/.test(line)) {
        flush();
        if (listTag) { result.push('</' + listTag + '>'); listTag = null; }
        if (codeLines) { result.push(`<pre><code>${codeLines.join('\n')}</code></pre>`); codeLines = null; }
        else codeLines = [];
        continue;
      }
      if (codeLines) { codeLines.push(line); continue; }
      const item = line.match(/^\s*([-*+]|\d+\.)\s+(.+)$/);
      const nextList = item && (/\d/.test(item[1]) ? 'ol' : 'ul');
      if (listTag && listTag !== nextList) result.push(`</${listTag}>`);
      if (nextList && listTag !== nextList) { flush(); result.push(`<${nextList}>`); }
      listTag = nextList;
      if (item) { result.push(`<li>${inline(item[2])}</li>`); continue; }
      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading || !line.trim() || line.startsWith('&gt; ') || /^\[\/?(?:quote|center|list|table|tr|td)\b/i.test(line)) flush();
      if (heading) result.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      else if (line.startsWith('&gt; ')) result.push(`<blockquote>${inline(line.slice(5))}</blockquote>`);
      else if (/^\[\/?(?:quote|center|list|table|tr|td)\b/i.test(line)) result.push(inline(line));
      else if (line.trim()) paragraph.push(inline(line));
    }
    flush();
    if (listTag) result.push(`</${listTag}>`);
    if (codeLines) result.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
    return result.join('\n');
  }
  function safeContent(source, script = false, doc = document) {
    const template = doc.createElement('template');
    const input = String(source ?? '');
    template.innerHTML = /<\/?[a-z][a-z0-9-]*(?:\s|\/?>)/i.test(input) ? input : formatText(input);
    const targets = new Map();
    const usedIds = new Set();
    const localLinks = [];
    function visit(node) {
      for (const child of [...node.children]) {
        const tag = child.tagName;
        if (child.namespaceURI !== 'http://www.w3.org/1999/xhtml' || dropTags.has(tag)) { child.remove(); continue; }
        if (!allowedTags.has(tag)) {
          visit(child);
          child.replaceWith(...child.childNodes);
          continue;
        }
        const { id } = child;
        const href = child.getAttribute('href');
        const src = child.getAttribute('src');
        const alt = child.getAttribute('alt');
        const choice = script && lessonChoice(child.getAttribute('onclick'));
        const lesson = script && id.match(/^conteudo-(slide|habbo|ori_[1-5])$/)?.[1];
        const block = script && child.getAttribute('data-script-block');
        const legacy = script && (child.classList.contains('bbcode-block') ? 'code'
          : child.matches('.instruction, .alerta-print') ? 'warning'
          : child.matches('.script-text, .aula-selector, .tabs-buttons') ? 'text' : '');
        const hidden = child.hasAttribute('hidden') || /(?:^|;)\s*display\s*:\s*none\b/i.test(child.getAttribute('style') || '');
        const open = child.hasAttribute('open');
        const spans = ['colspan', 'rowspan'].map(name => [name, child.getAttribute(name)]);
        for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
        if (id && !targets.has(id)) {
          const safeId = 'nf-reading-' + (usedIds.size + 1);
          usedIds.add(safeId);
          targets.set(id, safeId);
          child.id = safeId;
        }
        if (tag === 'DETAILS' && open) child.open = true;
        if (tag === 'TH' || tag === 'TD') for (const [name, value] of spans) {
          if (/^[1-9]\d?$/.test(value ?? '')) child.setAttribute(name, value);
        }
        if (['copy', 'heading', 'text', 'warning'].includes(block) || legacy) child.dataset.nfBlock = ['copy', 'heading', 'text', 'warning'].includes(block) ? block : legacy;
        if (lesson) child.dataset.nfLesson = lesson;
        if (script && /^ori_[1-5]$/.test(id)) child.dataset.nfLesson = id;
        if (script && id === 'secao-final') child.dataset.nfFinal = '';
        if (script && id === 'saudacao-dinamica') child.dataset.nfGreeting = '';
        if (script && hidden && (child.hasAttribute('data-nf-lesson') || child.hasAttribute('data-nf-final'))) child.hidden = true;
        if (tag === 'BUTTON') {
          if (choice) {
            child.type = 'button';
            child.dataset.action = 'script-choice';
            child.dataset.value = choice;
            child.setAttribute('aria-pressed', 'false');
          } else {
            visit(child);
            child.replaceWith(...child.childNodes);
            continue;
          }
        }
        if (tag === 'A' && href?.startsWith('#')) localLinks.push([child, href.slice(1)]);
        else if (tag === 'A' && href) {
          const url = getUrl(href, locationBase(doc));
          if (url) {
            child.href = url.href;
            child.target = '_blank';
            child.rel = 'noopener noreferrer';
          }
        }
        if (tag === 'IMG') {
          const url = getUrl(src || '', locationBase(doc));
          if (!src || url?.protocol !== 'https:') { child.remove(); continue; }
          child.src = url.href;
          child.alt = alt || '';
          child.loading = 'lazy';
          child.referrerPolicy = 'no-referrer';
        }
        visit(child);
      }
    }
    visit(template.content);
    for (const [link, target] of localLinks) {
      let decoded = target;
      try { decoded = decodeURIComponent(target); } catch { /* Fragmento literal. */ }
      if (targets.has(decoded)) {
        link.href = '#' + targets.get(decoded);
        link.dataset.action = 'reading-jump';
        link.dataset.value = targets.get(decoded);
      }
    }
    return template.innerHTML;
  }
  const locationBase = doc => /^https?:/.test(doc.URL) ? doc.URL : FORUM;
  const textOf = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  const pick = (record, ...keys) => keys.map(key => textOf(record?.[key])).find(Boolean) || '';
  function dateTime(value) {
    if (typeof value?.seconds === 'number' || typeof value?._seconds === 'number') return (value.seconds ?? value._seconds) * 1000;
    const text = textOf(value);
    const br = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    return (br ? Date.parse(`${br[3].length === 2 ? '20' + br[3] : br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}T12:00:00Z`) : Date.parse(text)) || 0;
  }
  const formatDate = value => value ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(value) : 'Data indisponível';
  const orderOf = row => Number.parseInt(pick(row, 'ordem', 'Ordem', 'numero', 'Numero').replace(/[^\d-]/g, ''), 10);
  function voteTone(value) {
    const text = normalized(value);
    if (/reprov|rejected|nao aprov/.test(text)) return 'rejected';
    if (/alter/.test(text)) return 'amend';
    if (/aprov|approved/.test(text)) return 'approved';
    return 'pending';
  }
  const statuses = { approved: 'Aprovada', rejected: 'Reprovada', pending: 'Em análise' };
  function normalizeProposals(data) {
    if (data?.ok === false || !Array.isArray(data?.backups)) throw new Error('A fonte oficial de propostas não respondeu.');
    const records = new Map();
    for (const { id, data: batch } of list(data.backups)) {
      if (!batch || id === 'ciclo_1794779706768_PCEYtK' && batch.backupCompleto !== true) continue;
      const votesByOrder = new Map();
      for (const vote of list(batch.votos ?? batch.Votos)) {
        const order = orderOf(vote);
        if (!votesByOrder.has(order)) votesByOrder.set(order, []);
        votesByOrder.get(order).push(vote);
      }
      for (const row of list(batch.propostas ?? batch.Propostas)) {
        const order = orderOf(row);
        if (!Number.isSafeInteger(order) || order < 1) continue;
        const ownVotes = list(row.votos ?? row.Votos);
        const votes = (ownVotes.length ? ownVotes : votesByOrder.get(order) ?? []).map(vote => {
          const verdict = pick(vote, 'Veredito', 'veredito', 'Status', 'status') || 'Pendente';
          return { nick: pick(vote, 'Nick', 'nick', 'avaliador', 'Avaliador'), verdict, tone: voteTone(verdict),
            comment: pick(vote, 'Comentario', 'comentario', 'Justificativa', 'justificativa') };
        });
        const leadership = votes.find(vote => ['sr.gabriel.', 'pegas', ':_wanderson_:'].includes(normalized(vote.nick)) && vote.tone !== 'pending');
        const approved = votes.filter(vote => ['approved', 'amend'].includes(vote.tone)).length;
        const rejected = votes.filter(vote => vote.tone === 'rejected').length;
        const finalLabel = pick(row, 'resultadoFinal', 'statusFinal');
        const key = voteTone(row.resultadoChave);
        const finalTone = key !== 'pending' ? key : voteTone(finalLabel);
        const final = ['approved', 'rejected'].includes(finalTone);
        const status = final ? finalTone : leadership ? leadership.tone === 'rejected' ? 'rejected' : 'approved'
          : approved === rejected ? 'pending' : approved > rejected ? 'approved' : 'rejected';
        const batchTime = dateTime(batch.timestamp ?? batch.criadoEm ?? batch.data ?? batch.data_formatada);
        const time = dateTime(row.resolvidaEmIso ?? row.atualizadoEm) || batchTime;
        const previous = records.get(order);
        if (previous && (previous.time > time || previous.time === time && (!final || previous.final))) continue;
        records.set(order, { order, status, final, time, batchTime, votes,
          label: final && finalLabel ? finalLabel : leadership ? statuses[status] + ' pela Liderança' : votes.length ? statuses[status] : 'Sem votos',
          title: pick(row, 'titulo', 'Titulo', 'título', 'Título') || 'Proposta sem título',
          author: pick(row, 'autor', 'Autor', 'nick', 'Nick'), type: pick(row, 'tipo', 'Tipo', 'categoria', 'Categoria'),
          content: pick(row, 'conteudo', 'Conteudo', 'sintese', 'Sintese'),
          batch: pick(batch, 'nome_backup', 'data_formatada', 'titulo', 'Titulo'),
          date: dateTime(row.data ?? row.Data ?? row.timestamp) || batchTime });
      }
    }
    return [...records.values()].sort((a, b) => b.order - a.order);
  }
  function normalizePromotions(data) {
    if (!Array.isArray(data?.batches)) throw new Error('A fonte oficial de promoções não respondeu.');
    return list(data.batches).map((batch, index) => {
      const date = dateTime(batch.promotedAt ?? batch.id);
      const promotions = list(batch.promotions).flatMap(item => textOf(item.nickname) ? [{
        nickname: textOf(item.nickname), previousRole: textOf(item.previousRole) || 'Cargo anterior',
        nextRole: textOf(item.nextRole) || 'Novo cargo',
      }] : []);
      return { id: textOf(batch.id) || String(index), date, promotions };
    }).filter(batch => batch.promotions.length).sort((a, b) => b.date - a.date);
  }
  function readProposals() {
    return cached('proposals', async () => normalizeProposals((await request(functionsUrl + 'getTransparenciaPropostas')).data));
  }
  function readPromotions() {
    return cached('promotions', async () => normalizePromotions((await request(functionsUrl + 'getRecentPromotions')).data));
  }
  function parseCsv(source) {
    const input = String(source).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n';
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let index = 0; index < input.length; index++) {
      const char = input[index];
      if (quoted && char === '"') {
        if (input[index + 1] === '"') { field += '"'; index++; }
        else quoted = false;
      } else if (!quoted && char === '"' && !field) quoted = true;
      else if (!quoted && (char === ',' || char === '\n')) {
        row.push(field.trim());
        field = '';
        if (char === '\n') {
          if (row.some(Boolean)) rows.push(row);
          row = [];
        }
      } else field += char;
    }
    return rows;
  }

  async function publicCollection(name, orderBy, pageSize) {
    if (!['public_members', 'muralPhotos'].includes(name)) throw new Error('Coleção não disponível.');
    const params = new URLSearchParams({ pageSize, orderBy });
    const { data } = await request(`${FIRESTORE}/${name}?${params}`);
    return list(data.documents).map(item => fieldsOf(item));
  }

  function loadHomeData() {
    function section(id, loader, render, empty, failure = empty) {
      const target = app.querySelector('#' + id);
      target.setAttribute('aria-busy', 'true');
      void Promise.resolve().then(loader).then(data => render(data) || empty).catch(() => failure).then(html => {
        if (!target.isConnected) return;
        target.innerHTML = html;
        target.setAttribute('aria-busy', 'false');
      });
    }
    section('home-promotions', readPromotions, batches => batches[0]?.promotions.slice(0, 4).map(promotionMarkup).join(''),
      '<p class="home-section-empty">Nenhuma promoção recente publicada.</p>',
      '<p class="home-section-empty">Resumo indisponível. Consulte a transparência completa.</p>');
    section('home-proposals', readProposals, items => items.filter(item => item.status === 'approved')
      .sort((a,b) => b.time - a.time || b.order - a.order).slice(0, 3).map(item => `<a class="home-approved-proposal" href="#propostas/${item.order}">
        <span class="home-approved-proposal-order">#${item.order}</span><span class="home-approved-proposal-copy"><strong>${escape(item.title)}</strong>
        <small>${escape([item.author, item.batch].filter(Boolean).join(' · '))}</small></span><span aria-hidden="true">↗</span></a>`).join(''),
      '<p class="home-approved-proposals-empty">Nenhuma proposta aprovada disponível.</p>',
      '<p class="home-approved-proposals-empty">As propostas estão temporariamente indisponíveis.</p>');
    section('home-arrivals', () => cached('arrivals', () => publicCollection('public_members', 'dataEntrada desc', 30)),
      members => members.map(item => ({ nick: item.name || item.nick, role: item.cargo, date: dateTime(item.dataEntrada), status: item.status }))
        .filter(item => item.nick && item.date && ['ativo', 'active'].includes(normalized(item.status)))
        .sort((a,b) => b.date - a.date).slice(0, 3).map((item, index) => `<article class="cta-item impact-step arrival-card"><span class="cta-number">0${index+1}</span>
        <div class="arrival-portrait arrival-portrait--ready"><img class="arrival-avatar" src="${habboAvatar(item.nick)}" alt="" loading="lazy"></div>
        <div class="cta-copy arrival-copy"><small class="arrival-label">Nova entrada</small><a class="cta-main-text arrival-name" href="${SITE}/membros/${encodeURIComponent(item.nick)}">${escape(item.nick)}</a>
        <p class="cta-subtext arrival-role">${escape(item.role || 'Professor(a)')}</p></div></article>`).join(''),
      `<p class="home-section-empty">${external(LINKS[2][1], 'Consultar lista de membros no fórum')}</p>`);
    const rankingUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSg-G30fjmZzff9mksRHRAlziHupJrTsDrB0MJZcHGcFCOFr8QKghTFXHxr6cyil8T1I3d5KxwUMAkf/pub?gid=658708908&single=true&output=csv';
    section('home-ranking', () => cached('ranking', async () => parseCsv((await request(rankingUrl, {}, 'text')).data)),
      rows => rows.slice(1).map(row => ({ position: Number(String(row[1] || '').replace(/\D/g, '')), nick: row[2], points: row[3] }))
        .filter(item => item.position >= 1 && item.position <= 3 && item.nick).sort((a, b) => a.position - b.position)
        .slice(0, 3).sort((a, b) => [2, 1, 3].indexOf(a.position) - [2, 1, 3].indexOf(b.position))
        .map(item => `<a class="home-ranking-card home-ranking-card--${['gold', 'silver', 'bronze'][item.position-1]}" href="${SITE}/membros/${encodeURIComponent(item.nick)}">
        <small>${item.position}º lugar</small><img src="${habboAvatar(item.nick)}" alt="" loading="lazy"><strong>${escape(item.nick)}</strong><b>${escape(item.points)} pts</b></a>`).join(''),
      '<p class="home-section-empty">Ranking indisponível no momento.</p>');
    const highlights = [
      ['Professores','AKfycby8sG2Yysd5tQmq_1ZgtKbjlkVGy2Mp-89bfhUnCGEhcVZJTP28zd2tGvg6YnPYv-c3'],
      ['Coordenadores','AKfycbxGZ_q9epwqbn9L5KkLLwUMwEt3RsSKF7B7w8cvrcISpLMf7G-EFoCdxU-9JXLPYr1u'],
      ['Graduadores','AKfycbwfhg0tybxhtQXu2O0SWwHUngJ3j93Z89kLB7H_pXUlPi7kY66h1zcZ-tW9N1yWOjDPLg'],
    ];
    section('home-highlights', () => Promise.allSettled(highlights.map(([, id]) =>
      cached(id, async () => (await request(`https://script.google.com/macros/s/${id}/exec?output=json`)).data))),
      results => results.map((result, index) => {
        const data = result.value;
        const people = list(data?.destaques).filter(item => textOf(item.nick)).slice(0, index ? 1 : 2);
        return `<section class="home-highlight-group"><header class="home-highlight-heading"><strong>${highlights[index][0]}</strong>
          <small>${escape([data?.startDate, data?.endDate].filter(Boolean).join(' a '))}</small></header><div class="home-highlight-people">
          ${people.map(member => `<a class="home-highlight-person" href="${SITE}/membros/${encodeURIComponent(member.nick)}">
            <span class="home-highlight-portrait"><img src="${habboAvatar(member.nick)}" alt="" loading="lazy"></span><strong>${escape(member.nick)}</strong></a>`).join('') || '<p>Destaques indisponíveis.</p>'}</div></section>`;
      }).join(''), '<p class="home-section-empty">Destaques indisponíveis.</p>');
    section('home-photos', () => cached('photos', () => publicCollection('muralPhotos', 'timestamp desc', 12)),
      items => items.filter(item => safeUrl(item.imageUrl)).slice(0, 6).map(item => `<article class="photo-card"><img src="${safeUrl(item.imageUrl)}"
        alt="${escape(item.description || 'Memória da Companhia')}" loading="lazy"><div class="photo-overlay"><p class="photo-description">
        ${escape(item.description || 'Memória da Companhia')}</p><div class="photo-meta">${escape(item.authorUsername)}</div></div></article>`).join(''),
      '<p class="home-section-empty">O mural ainda não tem fotos.</p>', '<p class="home-section-empty">Mural indisponível no momento.</p>');
  }

  const LINKS = [
    ['Requerimentos', FORUM + '/t32243-prof-requerimentos-da-companhia'],
    ['Ouvidoria', FORUM + '/t35734-prof-ouvidoria'],
    ['Lista de membros', FORUM + '/t35035-prof-lista-de-membros'],
    ['Inscrições departamentais', FORUM + '/t34765-prof-inscricoes-departamentais'],
    ['Weekly', SITE + '/weekly'],
    ['Subfórum da Companhia', FORUM + '/f6-professores-da-rcc'],
    ['RCCSystem', 'https://www.rccsystem.com.br'],
  ];
  const MANUALS = [
    { id: 10, title: 'Manual do Professor', href: 'https://sites.google.com/view/profr5654456/manual', public: true },
    { id: 458, title: 'Manual do Coordenador', href: SITE + '/companhia/coordenadores/manual' },
    { id: 231, title: 'Manual do Graduador', href: SITE + '/companhia/graduadores/manual' },
  ];
  const PAGES = {
    inicio: 'Início', scripts: 'Scripts de aula', documentos: 'Documentos', propostas: 'Transparência de propostas',
    promocoes: 'Transparência de promoções', companhia: 'Companhia', subgrupos: 'Subgrupos',
    atalhos: 'Atalhos oficiais', perfil: 'Meu perfil',
  };
  const HOME_ANCHORS = new Set(['mural', 'atalhos-oficiais', 'tour-start']);
  const officialDocumentUrl = item => `${SITE}/documentos/${item.id.replaceAll(' ', '-')}`;
  const scriptRoute = item => '#scripts/' + encodeURIComponent(item.id);
  const docRoute = item => '#documentos/' + encodeURIComponent(item.id.replaceAll(' ', '-'));
  function routeFor(hash) {
    let parts;
    try { parts = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); }
    catch { return { view: 'inicio' }; }
    const [name, key] = parts;
    if (parts.length > 2 || parts.length === 2 && !key) return { view: 'inicio' };
    if (name === 'scripts' && key) {
      const script = SCRIPTS.find(item => item.id === key);
      return script ? { view: 'script', script } : { view: 'scripts' };
    }
    if (name === 'documentos' && key) {
      const document = DOCUMENTS.find(item => item.id === key || item.id.replaceAll(' ', '-') === key);
      return document ? { view: 'documento', document } : { view: 'documentos' };
    }
    if (name === 'propostas' && key) return /^\d+$/.test(key) && Number.isSafeInteger(Number(key)) ? { view: 'proposta', order: Number(key) } : { view: 'propostas' };
    if (HOME_ANCHORS.has(name) && !key) return { view: 'inicio', anchor: name };
    if (name === 'catalogo-cursos' && !key) return { view: 'scripts', anchor: name };
    return { view: !key && Object.hasOwn(PAGES, name) ? name : 'inicio' };
  }
  function searchIndex(groups = []) {
    return [
      ...Object.entries(PAGES).map(([id, title]) => ({ href: '#' + id, title, detail: 'Página' })),
      ...DOCUMENTS.map(item => ({ href: docRoute(item), title: item.title, detail: 'Documento oficial', keywords: item.description })),
      ...SCRIPTS.map(item => ({ href: scriptRoute(item), title: `${item.code} · ${item.title}`, detail: `Roteiro · ${item.audience}`, keywords: item.description })),
      ...MANUALS.map(({ title, href }) => ({ href, title, detail: 'Manual' })),
      ...LINKS.map(([title, href]) => ({ href, title, detail: 'Link oficial' })),
      ...SUBGROUPS.map(group => ({ href: '#subgrupos', title: `${group.code} · ${group.name}`, detail: 'Subgrupo' })),
      ...groups.map(group => ({ href: group.path, title: group.cargo ?? group.name, detail: 'Grupo no fórum' })),
    ];
  }
  function external(href, label, className = '') {
    return `<a class="${className}" href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(label)} <span aria-hidden="true">↗</span></a>`;
  }
  function pagePanel(title, description, content) {
    return `<section class="nf-panel"><header class="nf-panel-heading"><h1>${escape(title)}</h1><p>${escape(description)}</p></header>${content}</section>`;
  }
  function renderExtra() {
    switch (state.view) {
      case 'propostas':
        return pagePanel(PAGES.propostas, 'Consulte as decisões, os pareceres e os lotes publicados pelo Conselho.',
          `<div class="nf-tools"><label>Pesquisar propostas<input id="nf-proposal-search" type="search" placeholder="Número, título ou autor"></label>
          <label>Resultado<select id="nf-proposal-filter"><option value="">Todos</option>${Object.entries(statuses).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
          <label>Lote<select id="nf-proposal-batch"><option value="">Todos</option></select></label></div><div id="nf-data" aria-live="polite" aria-busy="true">Carregando propostas…</div>`);
      case 'proposta':
        return pagePanel(`Proposta #${state.order}`, 'Arquivo de deliberações do Conselho.',
          '<p><a href="#propostas">← Todas as propostas</a></p><div id="nf-data" aria-live="polite" aria-busy="true">Carregando proposta…</div>');
      case 'promocoes':
        return pagePanel(PAGES.promocoes, 'Acompanhe os novos cargos da Companhia por data de publicação.',
          `<div id="nf-data" aria-live="polite" aria-busy="true">Carregando promoções…</div><p>${external(SITE + '/transparencia/promocoes', 'Abrir no NEXUS oficial')}</p>`);
      case 'atalhos':
        return pagePanel(PAGES.atalhos, 'Acesse os tópicos e serviços da Companhia.', `<div class="nf-grid">${LINKS.map(([title, href]) => external(href, title, 'nf-tile')).join('')}</div>`);
      case 'subgrupos':
        return pagePanel(PAGES.subgrupos, 'Conheça os departamentos e consulte os vínculos confirmados pelo fórum.', '<div id="nf-group-cards" class="nf-grid"></div>');
      case 'companhia': {
        const currentIds = new Set(state.groups.map(group => group.id));
        return pagePanel(PAGES.companhia, 'Áreas e manuais da Companhia dos Professores.',
          `<div class="nf-grid">${state.groups.map(group => external(FORUM + group.path, group.cargo, 'nf-tile')).join('')}
          <a class="nf-tile" href="#scripts">Cursos e scripts de aula</a><a class="nf-tile" href="#subgrupos">Subgrupos</a></div>
          <h2>Manuais</h2><div class="nf-grid">${MANUALS.map(({ id, title, href, public: publicLink }) => `<article class="nf-tile"><strong>${title}</strong>
          ${external(href, publicLink ? 'Consultar manual' : 'Abrir no NEXUS oficial')}
          ${currentIds.has(id) ? '<small>Grupo confirmado no fórum</small>' : ''}</article>`).join('')}</div>`);
      }
      case 'perfil': {
        const { rank } = permissions(state.groups);
        return pagePanel(PAGES.perfil, 'Sua conta e seus vínculos no fórum.',
          `<div class="nf-profile"><img src="${habboAvatar(state.user.nick)}" alt=""><div><h2>${escape(state.user.nick)}</h2><p>${escape(rank.cargo)}</p>
          ${external(FORUM + '/u' + state.user.id, 'Abrir perfil no fórum')}</div></div>
          <h2>Grupos confirmados</h2><div class="nf-grid">${state.groups.map(group => external(FORUM + group.path, group.cargo, 'nf-tile')).join('')}</div>
          <h2>Subgrupos</h2><div id="nf-group-cards" class="nf-grid"></div>`);
      }
      default: return '';
    }
  }

  function updateGroupCards() {
    const target = app.querySelector('#nf-group-cards');
    if (!target) return;
    target.innerHTML = SUBGROUPS.map(group => {
      const member = state.subgroups.find(item => item.code === group.code);
      return `<article class="nf-tile nf-group"><img src="${ASSET + group.image}" alt="" loading="lazy">
        <strong>${escape(group.name)}</strong><p>${escape(group.description)}</p>
        ${member ? external(FORUM + member.path, 'Abrir meu grupo no fórum')
          : external(LINKS[3][1], 'Ver inscrições departamentais')}</article>`;
    }).join('');
  }
  function navGroup(label, entries) {
    return `<li><details class="nf-nav-dropdown"><summary>${label} <span aria-hidden="true">⌄</span></summary>
      <ul>${entries.map(id => `<li><a href="#${id}">${PAGES[id]}</a></li>`).join('')}</ul></details></li>`;
  }
  function isChristmasSeason(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo', month: 'numeric', day: 'numeric',
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
    return values.month === 12 && values.day >= 1 && values.day <= 26;
  }
  function seasonalSnow() {
    if (!isChristmasSeason()) return '';
    const flakes = Array.from({ length: 28 }, (_, index) => {
      const drift = (index % 2 ? 1 : -1) * (18 + index % 52);
      return `<span style="left:${(index * 37 + 11) % 100}%;--snow-size:${2 + index % 4}px;--snow-duration:${11 + index % 9}s;--snow-delay:${-index * 2.7}s;--snow-drift:${drift}px;--snow-opacity:${0.34 + (index % 4) * 0.12}"></span>`;
    }).join('');
    return `<div class="nexus-seasonal-snow${document.hidden ? ' is-paused' : ''}" aria-hidden="true">${flakes}</div>`;
  }
  function renderShell() {
    app.innerHTML = `<div class="page nf-page"><a class="nf-skip" href="#main-content" data-action="skip">Pular para o conteúdo</a>
      <header class="desktop-header nexus-header-horizon" aria-label="Cabeçalho principal"><div class="nexus-horizon-shell">
      <a href="#inicio" class="nexus-horizon-brand" aria-label="NEXUS · Página inicial"><span class="nexus-pixel-mark"><img src="${ASSET}logo-n.png" alt=""></span><span class="nexus-horizon-brand-copy"><strong>NEXUS</strong><small>Conhecimento em movimento</small></span></a>
      <nav id="nf-menu" class="top-nav-menu nexus-horizon-nav" aria-label="Navegação principal"><ul>
      <li><a href="#inicio">Início</a></li>${navGroup('Central', ['scripts','companhia','subgrupos'])}
      ${navGroup('Diário Oficial', ['documentos','propostas','promocoes'])}<li><a href="#atalhos">Atalhos oficiais</a></li></ul></nav>
      <div class="nexus-horizon-actions">
      <button type="button" data-action="search" title="Buscar (Ctrl+K)" aria-label="Busca global"><svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button>
      <button type="button" data-action="font" aria-label="Tamanho do texto">Aa</button>
      <a class="nexus-forum-user" href="#perfil" aria-label="Meu perfil no fórum"><span class="nexus-forum-avatar" aria-hidden="true">${escape(state.user.nick.slice(0,1).toUpperCase())}</span><span><strong>${escape(state.user.nick)}</strong><small>${escape(permissions(state.groups).rank.cargo)}</small></span></a></div>
      <button class="menu-toggle nexus-horizon-toggle" type="button" data-action="menu" aria-label="Menu principal" aria-controls="nf-menu" aria-expanded="false"><span></span><span></span><span></span></button></div></header>
      ${state.partial ? '<p class="nf-partial">Alguns grupos estão indisponíveis. A página usa os vínculos confirmados. <button type="button" data-action="session">Conferir novamente</button></p>' : ''}
      <main id="main-content" class="content" tabindex="-1"></main>${footer()}
      <dialog id="nf-dialog" aria-labelledby="nf-dialog-title"></dialog>${seasonalSnow()}<p class="nf-copy-status" role="status"></p></div>`;
  }
  function closeMenu() {
    app.querySelector('#nf-menu')?.classList.remove('active');
    const button = app.querySelector('[data-action="menu"]');
    button?.classList.remove('active');
    button?.setAttribute('aria-expanded', 'false');
    app.querySelectorAll('.nf-nav-dropdown[open]').forEach(menu => { menu.open = false; });
  }
  function navigate(hash) {
    if (location.hash === hash) renderRoute(true);
    else location.hash = hash;
  }
  function renderRoute(focus = false) {
    if (!state.user) return;
    const route = routeFor(location.hash);
    const main = app.querySelector('#main-content');
    const previousView = state.view;
    const sameAnchorPage = route.anchor && route.view === previousView && main.childElementCount;
    document.body.classList.toggle('nexus-v3-page', route.view === 'inicio');
    Object.assign(state, { script: null, document: null, order: null }, route);
    closeMenu();
    for (const link of app.querySelectorAll('#nf-menu a, .nexus-forum-user')) {
      const active = link.getAttribute('href') === '#' + ({ script: 'scripts', documento: 'documentos', proposta: 'propostas' }[state.view] || state.view);
      link.toggleAttribute('data-current', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (!sameAnchorPage) {
      main.className = `content${['inicio','scripts'].includes(state.view) ? ' content-home' : ''}${state.view === 'inicio' ? ' home-v3' : ''}`;
      main.innerHTML = body();
      if (state.view === 'inicio') loadHomeData();
      if (state.view === 'documento') void loadReading('documentos', state.document);
      if (state.view === 'script') void loadReading('scripts_aulas', state.script);
      if (['propostas', 'proposta', 'promocoes'].includes(state.view)) void loadTransparency();
      updateGroupCards();
    }
    if (route.anchor) {
      const target = document.getElementById(route.anchor);
      if (target?.tagName === 'DETAILS') target.open = true;
      jumpTo(target);
    } else if (focus) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  }

  function jumpTo(target) {
    if (!target || !app.contains(target)) return;
    for (let parent = target.parentElement; parent && parent !== app; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }
  function readingTools(content) {
    const headings = [...content.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(item => item.textContent.trim());
    const search = app.querySelector('#nf-reading-search');
    const results = app.querySelector('#nf-reading-results');
    const blocks = [...content.querySelectorAll('p,li,blockquote,td,h1,h2,h3,h4,h5,h6')];
    let index = 0;
    function link(node, label) {
      if (!node.id) node.id = 'nf-section-' + ++index;
      return `<li><a href="#${node.id}" data-action="reading-jump" data-value="${node.id}">${escape(label)}</a></li>`;
    }
    const toc = app.querySelector('#nf-toc');
    if (headings.length && toc) toc.innerHTML = `<details><summary>Sumário</summary><ol>${headings.map(node => link(node, node.textContent.trim())).join('')}</ol></details>`;
    if (!search || !results) return;
    search.disabled = false;
    search.addEventListener('input', () => {
      const query = search.value.trim();
      const hits = query ? blocks.filter(node => matchesSearch(node.textContent, query)) : [];
      results.innerHTML = !query ? '' : hits.length ? `<p>${hits.length} ${hits.length === 1 ? 'ocorrência' : 'ocorrências'}</p><ol>${hits.slice(0, 20).map(node => link(node, node.textContent.trim().slice(0, 160))).join('')}</ol>` : '<p>Nenhuma ocorrência.</p>';
    });
  }
  function copyText(content) {
    const copy = content.cloneNode(true);
    copy.querySelectorAll('[hidden], button, summary svg').forEach(child => child.remove());
    copy.querySelectorAll('br').forEach(child => child.replaceWith('\n'));
    copy.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6,blockquote,tr,summary').forEach(child => child.append('\n'));
    return copy.textContent.split('\n').map(line => line.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const copyIcons = '<svg class="nf-copy-icon" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="7" y="6" width="9" height="11" rx="1.6"/><path d="M12.5 6V4.5A1.5 1.5 0 0 0 11 3H5.5A1.5 1.5 0 0 0 4 4.5V12a1.5 1.5 0 0 0 1.5 1.5H7"/></svg>'
    + '<svg class="nf-copy-check" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="m4.5 10 3.5 3.5 7.5-7.5"/></svg>';

  function addCopyButtons(content) {
    const explicit = '[data-nf-block="copy"], [data-nf-block="code"]';
    const blockChildren = 'article, aside, button, details, div, h1, h2, h3, h4, h5, h6, ol, p, pre, section, table, ul, [data-nf-block]';
    for (const line of content.querySelectorAll(explicit + ', p, li, div')) {
      const type = line.dataset.nfBlock;
      const declared = line.matches(explicit);
      const parentBlock = line.parentElement.closest('[data-nf-block]');
      if (parentBlock || line.closest('summary, button, a') || line.textContent.trim().length < 2) continue;
      if (!declared && (type || line.querySelector(blockChildren))) continue;
      if (line.querySelector('button')) continue;
      const button = content.ownerDocument.createElement('button');
      const label = type === 'code' ? 'Copiar código' : 'Copiar';
      button.type = 'button';
      button.className = 'nf-copy-button';
      button.dataset.action = 'copy-line';
      button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = copyIcons;
      line.classList.add('nf-copy-line');
      line.append(button);
    }
  }

  const copyTimers = new WeakMap();
  async function copyLine(button) {
    const line = button.parentElement;
    const text = line.dataset.nfBlock === 'code' ? line.innerText.trim() : copyText(line);
    if (!text) return;
    let copied = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const input = document.createElement('textarea');
      input.value = text;
      input.className = 'nf-copy-buffer';
      input.setAttribute('aria-label', 'Texto para copiar');
      input.readOnly = true;
      app.append(input);
      input.select();
      input.setSelectionRange(0, input.value.length);
      try { copied = Boolean(document.execCommand?.('copy')); } catch { /* O navegador bloqueou a cópia. */ }
      input.remove();
      button.focus({ preventScroll: true });
    }
    if (!button.isConnected) return;
    const originalLabel = button.getAttribute('aria-label');
    const status = app.querySelector('.nf-copy-status');
    status.textContent = copied ? 'Texto copiado.' : 'Não foi possível copiar. Tente novamente.';
    button.dataset.copyState = copied ? 'copied' : 'error';
    button.title = status.textContent;
    clearTimeout(copyTimers.get(button));
    copyTimers.set(button, setTimeout(() => {
      delete button.dataset.copyState;
      button.title = originalLabel;
      status.textContent = '';
    }, 1800));
  }
  function fail(target, message, link = '') {
    target.setAttribute('aria-busy', 'false');
    target.innerHTML = `<div class="nf-error"><p>${escape(message)}</p><button type="button" data-action="retry">Tentar novamente</button> ${link}</div>`;
  }
  async function loadReading(collection, item) {
    const script = collection === 'scripts_aulas';
    const content = app.querySelector(script ? '#script-content' : '#public-document-content');
    try {
      const fields = await readContent(collection, item.id);
      if (!content.isConnected) return;
      content.setAttribute('aria-busy', 'false');
      content.innerHTML = fields.conteudo ? safeContent(fields.conteudo, script) : '';
      if (!content.textContent.trim() && !content.querySelector('img')) content.innerHTML = '<p>Este conteúdo ainda não foi publicado.</p>';
      if (script) {
        app.querySelector('.forum-script-heading h1').textContent = fields.titulo || item.title;
        app.querySelector('#script-subtitle').textContent = fields.subtitulo || '';
        const hour = Number(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
        content.querySelectorAll('[data-nf-greeting]').forEach(node => { node.textContent = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'; });
        addCopyButtons(content);
      } else readingTools(content);
    } catch (error) {
      if (content.isConnected) fail(content, [403, 404].includes(error.status) ? 'Este conteúdo está indisponível na fonte pública.' : 'A consulta não foi concluída.',
        script ? '' : external(officialDocumentUrl(item), 'Abrir no NEXUS oficial'));
    }
  }
  function proposalMarkup(item) {
    return `<a href="#propostas/${item.order}" class="nf-tile nf-proposal"><span>#${item.order} · ${formatDate(item.date)}</span>
      <strong>${escape(item.title)}</strong><small>${escape([item.author, item.type, item.batch].filter(Boolean).join(' · '))}</small>
      <span class="nf-badge" data-status="${item.status}">${escape(item.label)}</span></a>`;
  }
  function filterProposals(items, query = '', status = '', batch = '') {
    return items.filter(item => (!status || item.status === status) && (!batch || item.batch === batch)
      && matchesSearch([item.order, '#' + item.order, item.title, item.author, item.type, item.batch, item.label].join(' '), query));
  }
  function proposalList(target, items) {
    const search = app.querySelector('#nf-proposal-search');
    const filter = app.querySelector('#nf-proposal-filter');
    const batches = app.querySelector('#nf-proposal-batch');
    for (const name of [...new Set(items.map(item => item.batch).filter(Boolean))]) batches.add(new Option(name, name));
    let limit = 24;
    const display = () => {
      const visible = filterProposals(items, search.value, filter.value, batches.value);
      target.innerHTML = `<p>${visible.length} ${visible.length === 1 ? 'proposta encontrada' : 'propostas encontradas'}</p>
        <div class="nf-grid">${visible.slice(0, limit).map(proposalMarkup).join('')}</div>
        ${visible.length > limit ? '<button type="button" data-more>Mostrar mais propostas</button>' : ''}`;
      target.querySelector('[data-more]')?.addEventListener('click', () => {
        const next = limit;
        limit += 24;
        display();
        target.querySelectorAll('.nf-proposal')[next]?.focus();
      });
    };
    for (const element of [search, filter, batches]) element.addEventListener('input', () => { limit = 24; display(); });
    display();
  }
  function promotionMarkup(item) {
    return `<article class="forum-promotion-card"><img src="${habboAvatar(item.nickname)}" alt="" loading="lazy">
      <div><strong>${escape(item.nickname)}</strong><span>${escape(item.previousRole)} → ${escape(item.nextRole)}</span></div></article>`;
  }
  async function loadTransparency() {
    const target = app.querySelector('#nf-data');
    const { view, order } = state;
    try {
      const items = await (view === 'promocoes' ? readPromotions() : readProposals());
      if (!target.isConnected) return;
      target.setAttribute('aria-busy', 'false');
      if (view === 'propostas') proposalList(target, items);
      if (view === 'proposta') {
        const item = items.find(record => record.order === order);
        target.innerHTML = item ? `<article class="nf-tile"><span class="nf-badge" data-status="${item.status}">${escape(item.label)}</span>
          <h2>${escape(item.title)}</h2><p>${escape([item.author, item.type, item.batch, formatDate(item.date)].filter(Boolean).join(' · '))}</p>
          <div class="public-document-content">${safeContent(item.content || 'Síntese indisponível.')}</div>
          <details><summary>Pareceres (${item.votes.length})</summary>${item.votes.map(vote => `<article class="nf-vote">
          <strong>${escape(vote.nick || 'Membro')}</strong><span>${escape(vote.verdict)}</span><p>${escape(vote.comment)}</p></article>`).join('')}</details></article>` : '<p>Esta proposta não foi encontrada no arquivo publicado.</p>';
      }
      if (view === 'promocoes') target.innerHTML = items.length ? items.map((batch, index) => `<details class="nf-promotion-batch"${index === 0 ? ' open' : ''}>
        <summary>${formatDate(batch.date)} · ${batch.promotions.length} ${batch.promotions.length === 1 ? 'promoção' : 'promoções'}</summary>
        <div class="nf-grid">${batch.promotions.map(promotionMarkup).join('')}</div></details>`).join('') : '<p>Nenhuma promoção recente publicada.</p>';
    } catch {
      if (target.isConnected) fail(target, view === 'promocoes' ? 'O resumo público de promoções está indisponível.' : 'O arquivo de propostas está indisponível.');
    }
  }

  const fontOptions = [['padrao', 'Padrão'], ['grande', 'Grande'], ['maior', 'Muito grande']];
  function setFont(value) {
    if (!fontOptions.some(([key]) => key === value)) return;
    state.font = value;
    app.dataset.nfFont = value;
    document.documentElement.dataset.nfFont = value;
    try { localStorage.setItem('nexusforum:font', value); } catch { /* Preferência válida para a aba atual. */ }
  }
  function showDialog(kind, opener) {
    const dialog = app.querySelector('#nf-dialog');
    if (dialog.open) return;
    const search = kind === 'search';
    dialog.innerHTML = `<header><h2 id="nf-dialog-title">${search ? 'Busca global' : 'Tamanho do texto'}</h2>
      <button type="button" data-action="close-dialog" aria-label="Fechar">×</button></header>
      ${search ? '<label>Pesquisar no Nexus<input id="nf-search" type="search" placeholder="Documentos, scripts, páginas ou links" autofocus></label><div id="nf-search-results"></div>'
        : `<fieldset><legend>Tamanho da fonte</legend>${fontOptions.map(([key, label]) => `<label><input type="radio" name="nf-font" value="${key}" ${state.font === key ? 'checked' : ''}> ${label}</label>`).join('')}</fieldset>`}`;
    delete dialog.dataset.followedLink;
    dialog.addEventListener('close', () => { if (!dialog.hasAttribute('data-followed-link') && opener?.isConnected) opener.focus(); }, { once: true });
    if (!search) dialog.querySelector('fieldset').addEventListener('change', event => setFont(event.target.value));
    dialog.showModal();
    if (search) {
      const input = dialog.querySelector('#nf-search');
      const results = dialog.querySelector('#nf-search-results');
      const entries = searchIndex([...state.groups, ...state.subgroups]);
      const update = () => {
        const query = input.value.trim();
        const items = query ? entries.filter(item => matchesSearch(`${item.title} ${item.detail} ${item.keywords || ''}`, query)).slice(0, 20) : entries.slice(1, 7);
        results.innerHTML = items.length ? `<ul>${items.map(item => `<li><a href="${escape(item.href)}" ${item.href.startsWith('#') ? '' : 'target="_blank" rel="noopener noreferrer"'}><strong>${escape(item.title)}</strong><small>${escape(item.detail)}</small></a></li>`).join('')}</ul>` : '<p role="status">Nenhum resultado encontrado.</p>';
      };
      input.addEventListener('input', update);
      input.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector('a')?.focus(); }
        if (event.key === 'Enter') { event.preventDefault(); results.querySelector('a')?.click(); }
      });
      update();
    }
  }
  const actions = {
    menu(button) {
      const open = app.querySelector('#nf-menu').classList.toggle('active');
      button.classList.toggle('active', open);
      button.setAttribute('aria-expanded', String(open));
    },
    skip() { jumpTo(app.querySelector('main')); },
    search(button) { showDialog('search', button); },
    font(button) { showDialog('font', button); },
    'close-dialog'() { app.querySelector('#nf-dialog').close(); },
    'script-filter'(button) {
      state.scriptFilter = button.dataset.value;
      app.querySelector('#main-content').innerHTML = renderCourses();
      app.querySelector(`[data-action="script-filter"][data-value="${state.scriptFilter}"]`)?.focus({ preventScroll: true });
    },
    'script-choice'(button) {
      const content = button.closest('#script-content');
      const choice = button.dataset.value;
      content.querySelectorAll('[data-action="script-choice"]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      content.querySelectorAll('[data-nf-lesson]').forEach(panel => { panel.hidden = panel.dataset.nfLesson !== choice; });
      content.querySelectorAll('[data-nf-final]').forEach(panel => { panel.hidden = false; });
    },
    'copy-line'(button) { void copyLine(button); },
    'reading-jump'(button) { jumpTo(document.getElementById(button.dataset.value)); },
    retry() { renderRoute(true); },
    session() { void boot(); },
  };

  async function boot() {
    state.user = null;
    document.body.classList.remove('nexus-v3-page');
    state.groups = [];
    state.subgroups = [];
    app.innerHTML = '<main class="nf-access" aria-busy="true"><h1>NEXUS</h1><p role="status">Conferindo acesso pelo fórum…</p></main>';
    try {
      await identify();
      renderShell();
      try { setFont(localStorage.getItem('nexusforum:font') || 'padrao'); } catch { /* O navegador pode bloquear armazenamento. */ }
      renderRoute(false);
    } catch (error) {
      app.innerHTML = `<main class="nf-access"><h1>NEXUS</h1><p role="alert">${escape(error.message)}</p>
        <button type="button" data-action="session">Tentar novamente</button>
        ${location.origin === FORUM ? '<a href="/login?redirect=%2Fh486-nexus-companhia-dos-professores">Entrar no fórum</a>'
          : external(FORUM + '/h486-nexus-companhia-dos-professores', 'Abrir no fórum')}</main>`;
    }
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { GROUPS, SCRIPTS, DOCUMENTS, field, sessionFrom, forumSession, groupAddress, userLinks, inGroup,
      permissions, findGroups, checkGroups, matchesSearch, routeFor, searchIndex, formatText, lessonChoice,
      safeContent, fieldsOf, readContent, readProposals, readPromotions, normalizeProposals, normalizePromotions,
      parseCsv, filterProposals, getUrl, dateTime, cached, copyText, addCopyButtons, isChristmasSeason };
  }
  if (!app) return;

  app.addEventListener('click', event => {
    const clickedDropdown = event.target.closest('.nf-nav-dropdown');
    app.querySelectorAll('.nf-nav-dropdown[open]').forEach(menu => { if (menu !== clickedDropdown) menu.open = false; });
    const action = event.target.closest('[data-action]');
    if (action && Object.hasOwn(actions, action.dataset.action)) {
      if (action.tagName === 'A' && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
      event.preventDefault();
      actions[action.dataset.action](action);
      return;
    }
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const dialog = app.querySelector('#nf-dialog');
    if (dialog?.open) {
      dialog.dataset.followedLink = '';
      dialog.close();
    }
    navigate(link.getAttribute('href'));
  });
  document.addEventListener('visibilitychange', () => {
    app.querySelector('.nexus-seasonal-snow')?.classList.toggle('is-paused', document.hidden);
  });
  window.addEventListener('hashchange', () => renderRoute(true));
  document.addEventListener('keydown', event => {
    if (!state.user) return;
    if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      showDialog('search', document.activeElement);
    }
    if (event.key === 'Escape' && !app.querySelector('#nf-dialog').open) {
      const dropdown = app.querySelector('.nf-nav-dropdown[open]');
      const mobile = app.querySelector('[data-action="menu"][aria-expanded="true"]');
      closeMenu();
      (dropdown?.querySelector('summary') || mobile)?.focus();
    }
  });
  void boot();
})();
