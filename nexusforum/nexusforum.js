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
    { id: 'da-teste-admissao', title: 'Teste de Admissão do DA' },
    { id: 'cac', title: 'Curso de Aperfeiçoamento Comunicativo' },
    { id: 'cro', title: 'Curso de Revisão Ortográfica' },
    { id: 'cap', title: 'Curso de Aperfeiçoamento de Praças' },
    { id: 'acl', title: 'Avaliação de Conhecimento Linguístico' },
    { id: 'grad1', title: 'Script de Graduadores I' },
    { id: 'grad2', title: 'Script de Graduadores II' },
    { id: 'acompanhamento', title: 'Acompanhamento' },
    { id: 'orientacao', title: 'Orientação' },
    { id: 'cop', title: 'COP' },
    { id: 'cda', title: 'CDA' },
  ];
  const DOCUMENTS = [
    { title: 'Regimento Interno', path: '/documentos/regimento' },
    { title: 'Grupos Internos e Normas', path: '/documentos/grupos-internos' },
    { title: 'Código Penal', path: '/documentos/codigo-penal' },
  ];
  const app = document.getElementById('app');
  const state = { user: null, groups: [], view: 'inicio', script: null };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const normalized = value => String(value || '').normalize('NFC').trim().toLocaleLowerCase('pt-BR');
  const field = (html, key) => {
    const match = html.match(new RegExp('_userdata\\s*\\[\\s*["\\\']' + key + '["\\\']\\s*\\]\\s*=\\s*("(?:\\\\.|[^"\\\\])*"|\\\'(?:\\\\.|[^\\\'\\\\])*\\\'|[0-9]+)'));
    if (!match) return null;
    if (/^\d+$/.test(match[1])) return Number(match[1]);
    return match[1][0] === '"' ? JSON.parse(match[1]) : match[1].slice(1, -1).replace(/\\'/g, "'");
  };
  async function forumPage(path) {
    if (location.origin !== FORUM) throw new Error('Abra o Nexus dentro do fórum para confirmar sua conta.');
    const url = new URL(path, FORUM);
    if (url.origin !== FORUM) throw new Error('Endereço inválido.');
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok || new URL(response.url).pathname.startsWith('/login')) throw new Error('Não foi possível conferir sua sessão no fórum.');
    return response.text();
  }
  function userLinks(html, url) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const result = new Set();
    for (const row of doc.querySelectorAll('.memberlist tr, #cp-main tr, table.forumline tr, table.table1 tr')) {
      if (!row.querySelector('a[href*="privmsg"],input[name*="member"]')) continue;
      for (const link of row.querySelectorAll('a[href]')) {
        const member = new URL(link.getAttribute('href'), url);
        if (member.origin === FORUM && /^\/u\d+$/.test(member.pathname)) result.add(member.pathname);
      }
    }
    const pages = [...doc.querySelectorAll('a[href]')].map(a => new URL(a.getAttribute('href'), url))
      .filter(u => u.origin === FORUM && new RegExp('^/g' + new URL(url).pathname.match(/^\/g(\d+)/)?.[1] + '(?:p\\d+)?(?:-|$)').test(u.pathname));
    return { members: result, pages };
  }
  async function inGroup(group, userId) {
    const start = new URL(group.path, FORUM);
    const queue = [start];
    const seen = new Set();
    while (queue.length) {
      const url = queue.shift();
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      if (seen.size > 40) throw new Error('A lista de membros do grupo é extensa demais para conferir.');
      const { members, pages } = userLinks(await forumPage(url.pathname + url.search), url);
      if (members.has('/u' + userId)) return true;
      for (const page of pages) if (!seen.has(page.href)) queue.push(page);
    }
    return false;
  }
  async function identify() {
    const html = await forumPage('/forum');
    const id = Number(field(html, 'user_id'));
    const nick = field(html, 'username');
    if (!Number.isSafeInteger(id) || id < 1 || !nick || normalized(nick) === 'anonymous') throw new Error('Entre na sua conta do fórum para abrir o Nexus.');
    const confirmed = [];
    for (const group of GROUPS) {
      if (await inGroup(group, id)) confirmed.push(group);
    }
    if (!confirmed.length) throw new Error('Sua conta não aparece nos grupos com acesso ao Nexus.');
    state.user = { id, nick };
    state.groups = confirmed;
  }
  const card = (title, description, action, value) => `<button class="card" data-action="${action}" data-value="${escape(value)}"><strong>${escape(title)}</strong><span>${escape(description)}</span></button>`;
  function body() {
    if (state.view === 'scripts') return `<div class="courses-page"><section class="courses-hero"><div class="courses-hero-grid"></div><div class="courses-hero-inner"><div class="courses-hero-copy"><p class="courses-kicker"><span></span>Companhia dos Professores</p><h1>Scripts de <strong>aula.</strong></h1><p>Roteiros oficiais publicados para consulta. Escolha um script para ler.</p></div><div class="courses-orbit-map"><div class="courses-orbit courses-orbit--outer"></div><div class="courses-orbit courses-orbit--inner"></div><div class="courses-orbit-core"><img src="https://nexusprof.netlify.app/imgs/logo-n.png" alt=""><strong>NEXUS</strong></div></div></div></section><section class="courses-catalog"><h2>Roteiros disponíveis</h2><div class="grid">${SCRIPTS.map(s => card(s.title, 'Abrir roteiro', 'script', s.id)).join('')}</div></section></div>`;
    if (state.view === 'documentos') return `<div class="documents-page"><section class="documents-hero"><div class="documents-hero-copy"><span class="documents-kicker">ARQUIVO OFICIAL</span><h1>Documentações</h1><p>Consulte os documentos oficiais da Companhia dos Professores em um só lugar.</p></div></section><div class="documents-toolbar"><strong>Documentos oficiais</strong><p>Os documentos protegidos abrem no Nexus atual.</p></div><section class="documents-grid">${DOCUMENTS.map(d => `<a class="document-card" href="https://nexusprof.netlify.app${d.path}" target="_blank" rel="noopener noreferrer"><span class="document-card-copy"><span>COMPANHIA DOS PROFESSORES</span><strong>${escape(d.title)}</strong><small>Abrir no Nexus atual</small></span><span class="document-card-action">Abrir documento ↗</span></a>`).join('')}</section></div>`;
    if (state.view === 'script') return `<div class="script-head"><h1>${escape(state.script?.title || 'Script')}</h1><button class="action" data-action="nav" data-value="scripts">Voltar aos scripts</button></div><p class="lead" id="script-subtitle"></p><div class="script-body" id="script-content" aria-live="polite">Carregando script…</div>`;
    return `<section class="hero-section"><div class="hero-glow one"></div><div class="hero-glow two"></div><div class="hero-content"><div class="hero-copy"><p class="eyebrow">Companhia dos Professores • RCC</p><h1>Conhecimento que <em>conecta.</em><br>Pessoas que transformam.</h1><p class="hero-lead">Um espaço feito para compartilhar saberes, desenvolver talentos e fortalecer quem ensina e aprende todos os dias.</p><div class="hero-actions"><button class="hero-primary" data-action="nav" data-value="scripts">Explorar o NEXUS <span aria-hidden="true">↓</span></button><button class="hero-secondary" data-action="nav" data-value="documentos">Explorar documentos</button></div></div><div class="hero-visual" aria-label="Identidade visual NEXUS"><div class="hero-orbit"></div><div class="hero-logo-card"><span>NEXUS</span><img src="https://nexusprof.netlify.app/imgs/logo.png" alt="Logo NEXUS"><small>Conhecimento em movimento</small></div><img class="hero-character" src="https://nexusprof.netlify.app/imgs/personagem-hero.png" alt="Personagem em pixel art"><img class="hero-star" src="https://nexusprof.netlify.app/imgs/estrela-hero.png" alt=""><div class="hero-note"><strong>Ensinar inspira.</strong> Aprender transforma.</div></div></div></section><section class="home-links"><h2>Explore o Nexus</h2><div class="grid">${card('Scripts de aula','Roteiros publicados para aplicação e consulta.','nav','scripts')}${card('Documentos','Regimento, normas dos grupos e Código Penal.','nav','documentos')}</div></section>`;
  }
  function render() {
    const rank = state.groups.filter(g => g.id !== 9 && g.id !== 721 && g.id !== 110).at(-1) || state.groups[0];
    app.innerHTML = `<div class="page"><header class="top tw-relative"><button class="brand tw-inline-flex tw-items-center" data-action="nav" data-value="inicio"><img src="https://nexusprof.netlify.app/imgs/logo-n.png" alt=""><span><strong>NEXUS</strong><small>CONHECIMENTO EM MOVIMENTO</small></span></button><nav class="nav tw-flex tw-items-center" aria-label="Navegação principal">${[['inicio','Início'],['scripts','Scripts de aula'],['documentos','Documentos']].map(([key,label]) => `<button data-action="nav" data-value="${key}" ${state.view === key || key === 'scripts' && state.view === 'script' ? 'aria-current="page"' : ''}>${label}</button>`).join('')}</nav><div class="user tw-flex tw-items-center"><span class="avatar">${escape(state.user.nick.slice(0,1).toUpperCase())}</span><span><strong>${escape(state.user.nick)}</strong>${escape(rank.cargo)}</span></div></header><main class="content ${['inicio','scripts'].includes(state.view) ? 'content-home' : ''}">${body()}</main><footer class="footer"><p>Desenvolvido por Sr.Gabriel.</p><p>Todos os direitos reservados à Companhia dos Professores</p></footer></div>`;
    if (state.view === 'script') void loadScript(state.script.id);
  }
  async function loadScript(id) {
    const content = document.getElementById('script-content');
    try {
      const response = await fetch(`${FIRESTORE}/scripts_aulas/${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(response.status === 403 ? 'Este script exige autenticação no Nexus atual.' : 'Não foi possível carregar este script.');
      const fields = (await response.json()).fields || {};
      if (state.script?.id !== id) return;
      document.querySelector('.content h1').textContent = fields.titulo?.stringValue || state.script.title;
      document.getElementById('script-subtitle').textContent = fields.subtitulo?.stringValue || '';
      content.textContent = fields.conteudo?.stringValue || 'Este script ainda não possui conteúdo.';
    } catch (error) { content.textContent = error.message; content.classList.add('error'); }
  }
  app.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    if (target.dataset.action === 'script') { state.script = SCRIPTS.find(s => s.id === target.dataset.value); state.view = 'script'; }
    if (target.dataset.action === 'nav') state.view = target.dataset.value;
    render();
  });
  app.innerHTML = '<div class="status" style="text-align:center">Conferindo acesso pelo fórum…</div>';
  identify().then(render).catch(error => { app.innerHTML = `<main class="status" style="max-width:650px;margin:auto;padding:60px 24px"><h1>Nexus</h1><p class="error">${escape(error.message)}</p></main>`; });
})();
