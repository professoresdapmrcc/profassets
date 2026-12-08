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
    { id: 'regimento', title: 'Regimento Interno' },
    { id: 'grupos internos', title: 'Grupos Internos e Normas' },
    { id: 'codigo penal', title: 'Código Penal' },
  ];
  const ASSET = 'https://nexusprof.netlify.app/imgs/';
  const SITE = 'https://nexusprof.netlify.app';
  const SUBGROUPS = [
    { name: 'Departamento de Aplicação', code: 'DA', image: 'da-imagem.png', label: 'INTEGRAÇÃO', description: 'A porta de entrada para novas trajetórias.' },
    { name: 'Serviço de Proteção dos Professores', code: 'SPP', image: 'spp-imagem.png', label: 'PROTEÇÃO', description: 'Confiança e segurança para quem ensina.' },
    { name: 'Comissão de Desenvolvimento Cultural', code: 'CDC', image: 'cdc-imagem.png', label: 'CULTURA', description: 'Ideias e histórias que aproximam pessoas.' },
  ];
  const app = document.getElementById('app');
  const state = { user: null, groups: [], view: 'inicio', script: null, scriptFilter: 'all', mobileOpen: false, document: null };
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
  function homeSections() {
    return `<section class="cta-banner impact-sequence new-arrivals-section"><div class="impact-panel new-arrivals-panel"><div class="impact-heading new-arrivals-heading"><span>Tripulação recém-chegada</span><h2>Novos professores.<br><strong>Já em órbita.</strong></h2><p class="new-arrivals-intro">As entradas mais recentes da Companhia, conectadas diretamente à nossa lista de membros.</p></div><div class="impact-flow new-arrivals-grid" id="home-arrivals">Consultando a lista de membros…</div></div></section>
    <section class="home-approved-proposals"><div class="home-approved-proposals-shell"><header class="home-approved-proposals-heading"><span>Conselho em pauta</span><h2>Últimas propostas aprovadas</h2></header><div class="home-approved-proposals-list" id="home-proposals">Consultando propostas…</div><a class="home-approved-proposals-all" href="${SITE}/transparencia/propostas" target="_blank" rel="noopener noreferrer">Ver todas ↗</a></div></section>
    <section class="home-ranking-section"><div class="home-ranking-shell"><article class="home-ranking-panel home-ranking-panel--podium"><header><span>Companhia dos Professores</span><h2>Ranking interno</h2><p>Os três primeiros do Professor do Mês.</p></header><div class="home-ranking-podium" id="home-ranking">Consultando ranking…</div></article><article class="home-ranking-panel home-ranking-panel--highlights"><header><span>Professores · Coordenadores · Graduadores</span><h2>Destaques da semana</h2><p>Quem se destacou nas abas de cada cargo.</p></header><div class="home-highlight-list" id="home-highlights">Consultando destaques…</div></article></div></section>
    <section class="promotion-showcase"><div class="promotion-showcase-shell"><header class="promotion-showcase-heading"><p class="eyebrow">Ascensão da semana</p><h2><span>Novos cargos.</span><br><em>Novas órbitas.</em></h2><p>Quem avançou na última transparência e assumiu uma nova missão na Companhia.</p><div class="promotion-showcase-actions"><a href="${SITE}/transparencia/promocoes" target="_blank" rel="noopener noreferrer">Ver transparência completa ↗</a></div><small class="promotion-showcase-signature">NEXUS / PROMOVIDOS</small></header><div class="promotion-showcase-track" id="home-promotions">As promoções estão disponíveis na transparência completa.</div></div></section>
    <section id="tour-start" class="valores-section"><div class="container"><div class="section-heading section-heading--center"><p class="eyebrow">Nossa constelação</p><h2 class="section-title">O que nos mantém em <em>órbita</em></h2><p class="section-intro">Três forças diferentes, conectadas pelo mesmo propósito: fazer o conhecimento chegar mais longe.</p></div><div class="values-constellation"><div class="constellation-orbit constellation-orbit--outer"></div><div class="constellation-orbit constellation-orbit--inner"></div><div class="values-core"><img src="${ASSET}logo.png" alt="Símbolo NEXUS"><small>Nosso propósito</small><strong>Conhecimento</strong></div>${[['Compromisso','Assumimos cada missão como parte de algo maior e construímos impacto real juntos.'],['Excelência','Cuidamos dos detalhes e colocamos intenção, qualidade e paixão em tudo que fazemos.'],['Inclusão','Criamos espaço para cada voz, reconhecendo que diferenças tornam a Companhia mais forte.']].map(([name,description],i)=>`<article class="value-node value-node--${['commitment','excellence','inclusion'][i]}"><span class="value-node-index">0${i+1}</span><div><h3>${name}</h3><p>${description}</p></div></article>`).join('')}</div></div></section>
    <section class="mascote-section"><div class="mascote-content"><div class="mascote-stage"><div class="pixel-grid"></div><span class="mascote-stamp">NEXUS<br>CHARACTER<br>FILE #01</span><div class="mascote-image"><img src="${ASSET}grifo-image.png" alt="UVA, mascote dos Professores"><span class="mascote-name">UVA</span></div><div class="mascote-status">Guardião em missão</div></div><div class="mascote-text"><p class="eyebrow">Arquivo do guardião</p><h2>Força de leão.<br>Visão de águia.<br>Alma de <em>professor.</em></h2><p class="mascote-lead">UVA é o grifo que protege o maior tesouro da Companhia: o conhecimento.</p><div class="dossier-facts"><div><span>Espécie</span><strong>Grifo real</strong></div><div><span>Virtude</span><strong>Sabedoria</strong></div><div><span>Missão</span><strong>Inspirar</strong></div></div><p>Com olhos atentos e asas que atravessam horizontes, ele representa a coragem de explorar, a generosidade de ensinar e a curiosidade de nunca parar de aprender.</p><div class="mascote-quote"><span>Aprender é uma aventura.<br><strong>Ensinar é uma missão.</strong></span></div></div></div></section>
    <section class="grupos-section"><div class="grupos-container"><div class="grupos-heading"><div class="section-heading"><p class="eyebrow">Arquitetura da Companhia</p><h2 class="section-title">Três subgrupos.<br><em>Um só propósito.</em></h2></div><p class="section-intro">Três especialidades que operam de formas diferentes e avançam na mesma direção.</p></div><div class="subgroups-clean-grid">${SUBGROUPS.map((group,i)=>`<a class="grupo-item subgroup-clean-card subgroup-clean-card--${['application','protection','culture'][i]}" href="${SITE}/grupos?tipo=sub" target="_blank" rel="noopener noreferrer"><span class="subgroup-card-top"><small>0${i+1}</small><strong>${group.label}</strong></span><span class="subgroup-monogram">${group.code}</span><span class="subgroup-emblem"><img src="${ASSET+group.image}" alt="Emblema de ${group.name}" class="grupo-emblema"></span><span class="subgroup-card-copy"><strong class="grupo-titulo">${group.name}</strong><small>${group.description}</small></span><span class="grupo-action">Explorar →</span></a>`).join('')}</div><div class="subgroups-unity"><span>TRÊS FRENTES</span><i><b></b></i><strong>CONHECIMENTO EM MOVIMENTO</strong></div></div></section>
    <section id="mural" class="mural-section"><div class="container"><div class="mural-header"><div class="mural-title-wrapper"><p class="eyebrow">Álbum coletivo</p><h2 class="section-title">Memórias que merecem ficar na <em>parede.</em></h2><p class="mural-subtitle">Retratos espontâneos, grandes conquistas e histórias que só quem viveu entende.</p></div></div><div class="mural-board"><div class="board-caption"><span>PROF • MEMÓRIAS</span><strong>Arquivo vivo</strong></div><div class="photo-grid" id="home-photos">Consultando mural…</div></div></div></section>
    <details id="atalhos-oficiais" class="subforum-page"><summary class="subforum-hero"><span>CENTRAL DE NAVEGAÇÃO</span><h2>Atalhos oficiais</h2><p>Documentos, ferramentas e links do fórum em um só lugar.</p></summary><nav class="subforum-sections"><a href="https://www.policiarcc.com/t32243-prof-requerimentos-da-companhia">Requerimentos</a><a href="https://www.policiarcc.com/t35734-prof-ouvidoria">Ouvidoria</a><a href="https://www.policiarcc.com/t35035-prof-lista-de-membros">Lista de membros</a></nav></details>`;
  }
  function renderCourses() {
    const visible = SCRIPTS.filter(script => state.scriptFilter === 'all' || script.track === state.scriptFilter);
    const trackName = id => SCRIPT_TRACKS.find(track => track.id === id)?.label || 'Aplicação';
    return `<div class="courses-page forum-courses"><section class="courses-hero"><div class="courses-hero-grid"></div><div class="courses-hero-inner"><div class="courses-hero-copy"><p class="courses-kicker"><span></span>Central NEXUS / Cursos</p><h1>Conhecimento em<br><strong>modo de aplicação.</strong></h1><p>Scripts e graduações organizados pela função que aplica cada conteúdo.</p><a class="forum-courses-jump" href="#catalogo-cursos">Ver scripts <i class="fa-solid fa-arrow-down" aria-hidden="true"></i></a></div><div class="forum-courses-board"><span>ACADEMIA NEXUS</span><strong>${SCRIPTS.length}</strong><small>roteiros em cinco áreas</small><div>${SCRIPT_TRACKS.slice(1).map(track => `<span>${track.label}<b>${SCRIPTS.filter(script => script.track === track.id).length.toString().padStart(2,'0')}</b></span>`).join('')}</div></div></div></section><section class="courses-catalog" id="catalogo-cursos"><div class="courses-catalog-inner"><header class="courses-section-heading"><div><p class="courses-eyebrow">Scripts de aula</p><h2>Escolha o roteiro.</h2></div><p>Filtre por cargo ou veja todos os conteúdos.</p></header><div class="course-filters" role="group" aria-label="Filtrar scripts por cargo">${SCRIPT_TRACKS.map(track => `<button type="button" class="course-filter${state.scriptFilter === track.id ? ' is-active' : ''}" data-action="script-filter" data-value="${track.id}" aria-pressed="${state.scriptFilter === track.id}">${track.label}</button>`).join('')}</div><div class="course-grid">${visible.map(script => `<button type="button" class="course-card course-card--${script.track === 'professores' ? 'prof' : script.track === 'coordenadores' ? 'coord' : script.track === 'graduadores' ? 'grad' : 'da'}" data-action="script" data-value="${script.id}"><span class="course-code">${script.code}</span><i class="fa-solid ${script.icon} course-icon" aria-hidden="true"></i><span class="course-card-copy"><small>Trilha ${trackName(script.track)}</small><strong>${escape(script.title)}</strong><span>${escape(script.description)}</span></span><span class="course-audience">${escape(script.audience)}</span><i class="fa-solid fa-arrow-up-right-from-square course-arrow" aria-hidden="true"></i></button>`).join('')}</div></div></section></div>`;
  }
  function body() {
    if (state.view === 'scripts') return renderCourses();
    if (state.view === 'documentos') return `<div class="documents-page"><section class="documents-hero"><div class="documents-hero-copy"><span class="documents-kicker">ARQUIVO OFICIAL</span><h1>Documentações</h1><p>Consulte os documentos oficiais da Companhia dos Professores em um só lugar.</p></div></section><div class="documents-toolbar"><strong>Documentos oficiais</strong><p>Conteúdo oficial atualizado diretamente no Firebase.</p></div><section class="documents-grid">${DOCUMENTS.map(d => `<button class="document-card" type="button" data-action="documento" data-value="${escape(d.id)}"><span class="document-card-copy"><span>COMPANHIA DOS PROFESSORES</span><strong>${escape(d.title)}</strong><small>Consultar documento</small></span><span class="document-card-action">Ler documento ↗</span></button>`).join('')}</section></div>`;
    if (state.view === 'documento') return `<div class="documents-page"><section class="documents-hero"><div class="documents-hero-copy"><span class="documents-kicker">DOCUMENTO OFICIAL</span><h1>${escape(state.document?.title || 'Documento')}</h1><p>Conteúdo publicado pela Companhia dos Professores.</p></div></section><div class="documents-toolbar"><button class="action" data-action="nav" data-value="documentos">Voltar aos documentos</button></div><article class="public-document-content" id="public-document-content" aria-live="polite">Carregando documento…</article></div>`;
    if (state.view === 'script') return `<div class="forum-script-page"><div class="forum-script-heading"><button class="forum-back-link" data-action="nav" data-value="scripts"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Todos os scripts</button><span>${escape(state.script?.code || '')} · ${escape(SCRIPT_TRACKS.find(track => track.id === state.script?.track)?.label || '')}</span><h1>${escape(state.script?.title || 'Script')}</h1><p id="script-subtitle"></p></div><div class="forum-script-paper" id="script-content" aria-live="polite">Carregando script…</div></div>`;
    return `<section class="hero-section"><div class="hero-glow one"></div><div class="hero-glow two"></div><div class="hero-content"><div class="hero-copy"><p class="eyebrow">Companhia dos Professores • RCC</p><h1>Conhecimento que <em>conecta.</em><br>Pessoas que transformam.</h1><p class="hero-lead">Um espaço feito para compartilhar saberes, desenvolver talentos e fortalecer quem ensina e aprende todos os dias.</p><div class="hero-actions"><a class="hero-primary" href="#tour-start">Explorar o NEXUS ↓</a><button class="hero-secondary" data-action="nav" data-value="scripts">Explorar cursos</button></div></div><div class="hero-visual" aria-label="Identidade visual NEXUS"><div class="hero-orbit"></div><div class="hero-logo-card"><span>NEXUS</span><img src="${ASSET}logo.png" alt="Logo NEXUS"><small>Conhecimento em movimento</small></div><img class="hero-character" src="${ASSET}personagem-hero.png" alt="Personagem em pixel art"><img class="hero-star" src="${ASSET}estrela-hero.png" alt=""><div class="hero-note"><strong>Ensinar inspira.</strong> Aprender transforma.</div></div></div></section>${homeSections()}`;
  }
  function footer() {
    return `<footer class="nexus-site-footer" aria-label="Rodapé do site"><div class="nexus-footer-inner"><div class="nexus-footer-brandbar"><a href="#inicio" class="nexus-footer-identity" data-action="nav" data-value="inicio" aria-label="NEXUS - Página inicial"><span class="nexus-footer-identity-mark"><img src="${ASSET}logo-n.png" alt=""></span><span class="nexus-footer-identity-copy"><strong>NEXUS</strong><small>Conhecimento em movimento</small></span></a><a href="#atalhos-oficiais" class="nexus-footer-primary-action"><span>Atalhos oficiais</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></div><div class="nexus-footer-reference-grid"><div class="nexus-footer-about"><span class="nexus-footer-about-label">Companhia dos Professores</span><p>O NEXUS é o ponto de encontro da Companhia dos Professores: um espaço para compartilhar conhecimento, acompanhar projetos e fortalecer conexões que transformam aprendizado em movimento.</p></div><nav aria-label="Acesso rápido"><h3 class="nexus-footer-column-title">Acesso rápido</h3><ul class="nexus-footer-link-list"><li><a href="#inicio" data-action="nav" data-value="inicio">Início</a></li><li><a href="${SITE}/companhia" target="_blank" rel="noopener noreferrer">Companhia</a></li><li><a href="${SITE}/grupos?tipo=sub" target="_blank" rel="noopener noreferrer">Subgrupos</a></li><li><a href="${SITE}/weekly" target="_blank" rel="noopener noreferrer">Weekly</a></li><li><a href="#mural">Mural</a></li></ul></nav><div aria-label="Redes sociais"><h3 class="nexus-footer-column-title">Redes sociais</h3><ul class="nexus-footer-social-list"><li><a href="http://bit.ly/dcprof" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-discord"></i><span>Discord</span></a></li><li><a href="https://instagram.com/PoliceRCC" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-instagram"></i><span>Instagram</span></a></li><li><a href="https://facebook.com/PoliciaRCC" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-facebook-f"></i><span>Facebook</span></a></li><li><a href="https://twitter.com/PoliceRCC" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-x-twitter"></i><span>X / Twitter</span></a></li></ul></div></div><div class="nexus-footer-bottom nexus-footer-reference-bottom"><div class="nexus-footer-legal-block"><p class="nexus-footer-copyright">© ${new Date().getFullYear()} NEXUS - conhecimento em movimento.</p><nav class="nexus-footer-legal" aria-label="Informações legais"><a href="${SITE}/privacidade" target="_blank" rel="noopener noreferrer">Privacidade</a><a href="${SITE}/termos" target="_blank" rel="noopener noreferrer">Termos</a><a href="${SITE}/contato" target="_blank" rel="noopener noreferrer">Contato</a></nav></div><div class="nexus-footer-credits"><p>Idealizado por <strong>,Novembro</strong></p><i aria-hidden="true"></i><p>Desenvolvido por <strong>Sr.Gabriel</strong></p><i aria-hidden="true"></i><p>Design por <strong>.Brendon</strong></p></div></div></div></footer>`;
  }
  function homeSet(id, html) {
    const element = state.view === 'inicio' && document.getElementById(id);
    if (element) element.innerHTML = html;
  }
  const valueOf = value => value?.stringValue ?? value?.integerValue ?? value?.timestampValue ?? '';
  function safeDocumentHtml(source) {
    const template = document.createElement('template');
    template.innerHTML = String(source || '');
    const allowed = new Set(['P','BR','B','STRONG','I','EM','U','S','H1','H2','H3','H4','H5','H6','UL','OL','LI','BLOCKQUOTE','TABLE','THEAD','TBODY','TR','TH','TD','DIV','SPAN','A','HR']);
    const walk = node => {
      for (const child of [...node.children]) {
        if (!allowed.has(child.tagName)) { child.remove(); continue; }
        const originalHref = child.getAttribute('href');
        for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
        if (child.tagName === 'A' && originalHref) {
          try {
            const href = new URL(originalHref, location.href);
            if (['https:', 'http:'].includes(href.protocol)) {
              child.href = href.href;
              child.rel = 'noopener noreferrer';
              child.target = '_blank';
            }
          } catch { /* Endereço inválido permanece sem link. */ }
        }
        walk(child);
      }
    };
    walk(template.content);
    return template.innerHTML;
  }
  function safeScriptHtml(source) {
    const template = document.createElement('template');
    template.innerHTML = String(source || '');
    const allowed = new Set(['P','BR','B','STRONG','I','EM','U','S','H1','H2','H3','H4','H5','H6','UL','OL','LI','BLOCKQUOTE','TABLE','THEAD','TBODY','TR','TH','TD','DIV','SPAN','A','HR','IMG','SMALL','DETAILS','SUMMARY','BUTTON']);
    const walk = node => {
      for (const child of [...node.children]) {
        if (!allowed.has(child.tagName)) { child.remove(); continue; }
        const href = child.getAttribute('href');
        const src = child.getAttribute('src');
        const alt = child.getAttribute('alt');
        const choice = child.getAttribute('onclick')?.match(/^alternarAula\(['"](slide|habbo)['"]\)$/)?.[1];
        const className = child.getAttribute('class');
        const id = child.getAttribute('id');
        const hidden = /display\s*:\s*none/i.test(child.getAttribute('style') || '');
        for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
        if (className) child.className = className.replace(/[^\w\s-]/g, '');
        if (id) child.id = id.replace(/[^\w-]/g, '');
        if (hidden) child.hidden = true;
        if (choice && child.tagName === 'BUTTON') { child.type = 'button'; child.dataset.action = 'script-choice'; child.dataset.value = choice; }
        if (child.tagName === 'A' && href) {
          try { const url = new URL(href, location.href); if (['http:', 'https:'].includes(url.protocol)) { child.href = url.href; child.target = '_blank'; child.rel = 'noopener noreferrer'; } } catch { /* Link inválido. */ }
        }
        if (child.tagName === 'IMG' && src) {
          try { const url = new URL(src, location.href); if (url.protocol === 'https:') { child.src = url.href; child.loading = 'lazy'; child.alt = alt || ''; } else child.remove(); } catch { child.remove(); }
        }
        walk(child);
      }
    };
    walk(template.content);
    return template.innerHTML;
  }
  const safeUrl = value => /^https:\/\//i.test(String(value || '')) ? escape(value) : '';
  const habboAvatar = nick => `https://www.habbo.com.br/habbo-imaging/avatarimage?user=${encodeURIComponent(nick)}&direction=2&head_direction=3&gesture=sml&size=l`;
  async function publicCollection(name, pageSize = 100) {
    const response = await fetch(`${FIRESTORE}/${name}?pageSize=${pageSize}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Não foi possível consultar ${name}.`);
    const data = await response.json();
    return Array.isArray(data.documents) ? data.documents.map(item => ({ id: item.name?.split('/').pop() || '', fields: item.fields || {} })) : [];
  }
  async function loadHomeData() {
    void fetch('https://us-central1-nexusprof.cloudfunctions.net/getRecentPromotions', { cache: 'no-store' })
      .then(response => { if (!response.ok) throw new Error('Resumo indisponível'); return response.json(); })
      .then(data => {
        const members = (data.batches || []).flatMap(batch => (batch.promotions || []).map(item => ({ ...item, date: batch.promotedAt }))).slice(0, 4);
        homeSet('home-promotions', members.length ? members.map(item => `<article class="forum-promotion-card"><img src="${habboAvatar(item.nickname)}" alt="Habbo de ${escape(item.nickname)}" loading="lazy"><div><strong>${escape(item.nickname)}</strong><span>${escape(item.previousRole)} → ${escape(item.nextRole)}</span></div></article>`).join('') : '<p class="home-section-empty">Nenhuma promoção recente.</p>');
      }).catch(() => homeSet('home-promotions', '<p class="home-section-empty">Consulte as promoções na transparência completa.</p>'));
    void publicCollection('public_members', 300).then(members => {
      const arrivals = members.map(({ fields }) => ({ nick: valueOf(fields.name) || valueOf(fields.nick), cargo: valueOf(fields.cargo), date: valueOf(fields.dataEntrada), status: valueOf(fields.status) }))
        .filter(item => item.nick && item.date && String(item.status).toLowerCase() === 'ativo')
        .sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0,3);
      homeSet('home-arrivals', arrivals.length ? arrivals.map((member,i)=>`<article class="cta-item impact-step arrival-card"><span class="cta-number">0${i+1}</span><div class="arrival-portrait arrival-portrait--ready"><img class="arrival-avatar" src="${habboAvatar(member.nick)}" alt="Habbo de ${escape(member.nick)}"></div><div class="cta-copy arrival-copy"><small class="arrival-label">Nova entrada</small><a class="cta-main-text arrival-name" href="${SITE}/membros/${encodeURIComponent(member.nick)}">${escape(member.nick)}</a><p class="cta-subtext arrival-role">${escape(member.cargo || 'Professor(a)')}</p></div></article>`).join('') : '<p class="home-section-empty">Nenhuma nova entrada disponível para consulta.</p>');
    }).catch(() => homeSet('home-arrivals', '<p class="home-section-empty">Novas entradas indisponíveis no momento.</p>'));
    void fetch('https://us-central1-nexusprof.cloudfunctions.net/getTransparenciaPropostas', { cache: 'no-store' }).then(r => r.json()).then(data => {
      const records = (data.backups || []).flatMap(batch => (batch.data?.propostas || []).filter(p => /aprovad|aprovou/i.test(String(p.resultadoFinal || p.statusFinal || ''))).map(p => ({ ...p, batch: batch.data?.nome_backup || '', timestamp: new Date(batch.data?.timestamp || 0).getTime() }))).sort((a,b) => b.timestamp-a.timestamp || Number(b.ordem)-Number(a.ordem)).slice(0,3);
      homeSet('home-proposals', records.length ? records.map(item => `<a class="home-approved-proposal" href="${SITE}/transparencia/propostas/${encodeURIComponent(item.ordem)}"><span class="home-approved-proposal-order">#${escape(item.ordem)}</span><span class="home-approved-proposal-copy"><strong>${escape(item.titulo)}</strong><small>${escape(item.autor)} · ${escape(item.batch)}</small></span><i class="fa-solid fa-arrow-up-right-from-square"></i></a>`).join('') : '<p class="home-approved-proposals-empty">Nenhuma proposta aprovada foi encontrada.</p>');
    }).catch(() => homeSet('home-proposals', '<p class="home-approved-proposals-empty">As propostas estão temporariamente indisponíveis.</p>'));
    void fetch('https://docs.google.com/spreadsheets/d/e/2PACX-1vSg-G30fjmZzff9mksRHRAlziHupJrTsDrB0MJZcHGcFCOFr8QKghTFXHxr6cyil8T1I3d5KxwUMAkf/pub?gid=658708908&single=true&output=csv').then(r => r.text()).then(csv => {
      const rows = csv.trim().split(/\r?\n/).slice(1).map(line => { const c=line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.replace(/^"|"$/g,'').trim()); return { position:Number(String(c[1]||'').replace(/\D/g,'')),nick:c[2],points:c[3] }; }).filter(x=>x.position&&x.nick).sort((a,b)=>a.position-b.position).slice(0,3);
      homeSet('home-ranking', rows.length ? [rows[1],rows[0],rows[2]].filter(Boolean).map((member,i)=>`<a class="home-ranking-card home-ranking-card--${['silver','gold','bronze'][i]}" href="${SITE}/membros/${encodeURIComponent(member.nick)}"><small>${member.position}º lugar</small><img src="${habboAvatar(member.nick)}" alt="Habbo de ${escape(member.nick)}"><strong>${escape(member.nick)}</strong><b>${escape(member.points)} pts</b></a>`).join('') : '<p class="home-section-empty">Ranking indisponível no momento.</p>');
    }).catch(() => homeSet('home-ranking', '<p class="home-section-empty">Ranking indisponível no momento.</p>'));
    const highlights = [
      ['Professores','AKfycby8sG2Yysd5tQmq_1ZgtKbjlkVGy2Mp-89bfhUnCGEhcVZJTP28zd2tGvg6YnPYv-c3'],
      ['Coordenadores','AKfycbxGZ_q9epwqbn9L5KkLLwUMwEt3RsSKF7B7w8cvrcISpLMf7G-EFoCdxU-9JXLPYr1u'],
      ['Graduadores','AKfycbwfhg0tybxhtQXu2O0SWwHUngJ3j93Z89kLB7H_pXUlPi7kY66h1zcZ-tW9N1yWOjDPLg'],
    ];
    void Promise.all(highlights.map(async ([label,id],i)=>{ try { const data=await fetch(`https://script.google.com/macros/s/${id}/exec?output=json`).then(r=>r.json()); return `<section class="home-highlight-group"><header class="home-highlight-heading"><span class="home-highlight-number">0${i+1}</span><strong>${label}</strong><small>${escape(data.startDate || '')}${data.endDate ? ' a '+escape(data.endDate):''}</small></header><div class="home-highlight-people">${(data.destaques||[]).slice(0,i?1:2).map(member=>`<a class="home-highlight-person" href="${SITE}/membros/${encodeURIComponent(member.nick)}"><span class="home-highlight-portrait"><img src="${habboAvatar(member.nick)}" alt=""></span><strong>${escape(member.nick)}</strong></a>`).join('') || '<p>Destaques indisponíveis.</p>'}</div></section>`; } catch { return `<section class="home-highlight-group"><header class="home-highlight-heading"><span class="home-highlight-number">0${i+1}</span><strong>${label}</strong></header><p class="home-highlight-state">Destaques indisponíveis no momento.</p></section>`; } })).then(items=>homeSet('home-highlights',items.join('')));
    void publicCollection('muralPhotos', 30).then(items=>{
      const photos=items.filter(item=>safeUrl(valueOf(item.fields.imageUrl))).slice(0,6);
      homeSet('home-photos',photos.length?photos.map(item=>`<article class="photo-card"><img src="${safeUrl(valueOf(item.fields.imageUrl))}" alt="${escape(valueOf(item.fields.description)||'Memória da Companhia')}" loading="lazy"><div class="photo-overlay"><p class="photo-description">${escape(valueOf(item.fields.description)||'Memória da Companhia')}</p><div class="photo-meta">${escape(valueOf(item.fields.authorUsername))}</div></div></article>`).join(''):'<p class="home-section-empty">Nenhuma memória foi pendurada ainda.</p>');
    }).catch(()=>homeSet('home-photos','<p class="home-section-empty">Mural indisponível no momento.</p>'));
  }
  function render() {
    const rank = state.groups.filter(g => g.id !== 9 && g.id !== 721 && g.id !== 110).at(-1) || state.groups[0];
    app.innerHTML = `<div class="page"><header class="desktop-header nexus-header-horizon" aria-label="Cabeçalho principal"><div class="nexus-horizon-shell"><a href="#inicio" class="nexus-horizon-brand" data-action="nav" data-value="inicio" aria-label="NEXUS - Página inicial"><span class="nexus-pixel-mark"><img src="${ASSET}logo-n.png" alt=""></span><span class="nexus-horizon-brand-copy"><strong>NEXUS</strong><small>Conhecimento em movimento</small></span></a><nav class="top-nav-menu nexus-horizon-nav${state.mobileOpen ? ' active' : ''}" aria-label="Navegação principal"><ul><li><a href="#inicio" data-action="nav" data-value="inicio" class="${state.view === 'inicio' ? 'is-current' : ''}"><span>Início</span></a></li><li class="dropdown"><a href="#central"><span>Central</span><i class="fa-solid fa-chevron-down dropdown-icon" aria-hidden="true"></i></a><ul class="dropdown-menu"><li><a href="#scripts" data-action="nav" data-value="scripts">Scripts de aula</a></li><li><a href="${SITE}/companhia" target="_blank" rel="noopener noreferrer">Companhia</a></li><li><a href="${SITE}/grupos" target="_blank" rel="noopener noreferrer">Central de Grupos</a></li></ul></li><li class="dropdown"><a href="#diario"><span>Diário Oficial</span><i class="fa-solid fa-chevron-down dropdown-icon" aria-hidden="true"></i></a><ul class="dropdown-menu"><li><a href="#documentos" data-action="nav" data-value="documentos">Documentos</a></li><li><a href="${SITE}/transparencia/propostas" target="_blank" rel="noopener noreferrer">Transparência de Propostas</a></li><li><a href="${SITE}/transparencia/promocoes" target="_blank" rel="noopener noreferrer">Transparência de Promoções</a></li></ul></li><li><a href="#atalhos-oficiais" data-action="atalhos">Atalhos oficiais</a></li></ul></nav><div class="nexus-horizon-actions"><a href="${SITE}/busca" target="_blank" rel="noopener noreferrer" aria-label="Pesquisar membro"><i class="fa-solid fa-magnifying-glass"></i></a><span class="nexus-forum-user"><span class="nexus-forum-avatar">${escape(state.user.nick.slice(0,1).toUpperCase())}</span><span><strong>${escape(state.user.nick)}</strong><small>${escape(rank.cargo)}</small></span></span></div><button class="menu-toggle nexus-horizon-toggle${state.mobileOpen ? ' active' : ''}" type="button" data-action="menu" aria-label="${state.mobileOpen ? 'Fechar' : 'Abrir'} menu" aria-expanded="${state.mobileOpen}"><span></span><span></span><span></span></button></div></header><main id="main-content" class="content ${['inicio','scripts'].includes(state.view) ? 'content-home' : ''} ${state.view === 'inicio' ? 'home-v3' : ''}">${body()}</main>${footer()}</div>`;
    if (state.view === 'script') void loadScript(state.script.id);
    if (state.view === 'documento') void loadDocument(state.document.id);
    if (state.view === 'inicio') void loadHomeData();
  }
  async function loadDocument(id) {
    const content = document.getElementById('public-document-content');
    try {
      const response = await fetch(`${FIRESTORE}/documentos/${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Documento indisponível no momento.');
      const fields = (await response.json()).fields || {};
      if (state.view !== 'documento' || state.document?.id !== id) return;
      content.innerHTML = safeDocumentHtml(valueOf(fields.conteudo) || 'Este documento ainda não possui conteúdo.');
    } catch (error) { content.textContent = error.message; content.classList.add('error'); }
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
      content.innerHTML = safeScriptHtml(fields.conteudo?.stringValue || 'Este script ainda não possui conteúdo.');
    } catch (error) { content.textContent = error.message; content.classList.add('error'); }
  }
  app.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    event.preventDefault();
    if (target.dataset.action === 'menu') { state.mobileOpen = !state.mobileOpen; render(); return; }
    if (target.dataset.action === 'script-filter') { state.scriptFilter = target.dataset.value; render(); document.getElementById('catalogo-cursos')?.scrollIntoView(); return; }
    if (target.dataset.action === 'script-choice') {
      const choice = target.dataset.value;
      for (const button of app.querySelectorAll('[data-action="script-choice"]')) button.setAttribute('aria-pressed', String(button === target));
      for (const panel of app.querySelectorAll('#conteudo-slide, #conteudo-habbo')) panel.hidden = panel.id !== `conteudo-${choice}`;
      const finalSection = app.querySelector('#secao-final');
      if (finalSection) finalSection.hidden = false;
      return;
    }
    if (target.dataset.action === 'atalhos') { state.view = 'inicio'; state.mobileOpen = false; render(); document.getElementById('atalhos-oficiais')?.scrollIntoView(); return; }
    if (target.dataset.action === 'documento') { state.document = DOCUMENTS.find(d => d.id === target.dataset.value); state.view = 'documento'; }
    if (target.dataset.action === 'script') { state.script = SCRIPTS.find(s => s.id === target.dataset.value); state.view = 'script'; }
    if (target.dataset.action === 'nav') { state.view = target.dataset.value; state.mobileOpen = false; }
    render();
  });
  app.innerHTML = '<div class="status" style="text-align:center">Conferindo acesso pelo fórum…</div>';
  identify().then(render).catch(error => { app.innerHTML = `<main class="status" style="max-width:650px;margin:auto;padding:60px 24px"><h1>Nexus</h1><p class="error">${escape(error.message)}</p></main>`; });
})();
