(() => {
  'use strict';
  if (!document.getElementById('accounting-app')) return;
  const assetBase = new URL('.', document.currentScript?.src || location.href);

  const CONFIG = Object.freeze({
    workerProxy: 'https://nexus.nexusdevrcc.workers.dev/',
    requirementsTopicId: '32243',
    nexusApi: 'https://script.google.com/macros/s/AKfycbxwJPauO1fizPCgI5zfkpZSP58KSNJEVbFdX0-w8J4ZtOisV6cleL4J3Ep_gW432JyhmQ/exec',
    warningTopicId: '32246',
    warningSubject: '[PROF] Advertência Interna por Meta Negativa LEIA!',
    awardsEndpoint: 'https://script.google.com/macros/s/AKfycbzD07rAdy0LrZRC_gG-T9DSuz9uU-CRGZtvuaAxmr7A5F9OBy3EL6bnOwZZgdIh_SYCVQ/exec',
    awardsToken: 'abacateMelancia',
    awardsType: 'companhias_semana',
    awardsCompany: 'Professores',
    postIntervalMs: 3500,
    storageKey: 'CONTABILIDADE_PROF_V1',
    sendStorageKey: 'CONTABILIDADE_PROF_ENVIOS_V1',
    themeKey: 'CONTABILIDADE_PROF_THEME'
  });

  const ROLE_CONFIG = Object.freeze({
    professores: {
      label: 'Professores', cargo: 'Professor(a)', icon: 'ti-school',
      description: 'Analise CRO, CAC, CAP e ACL com os mesmos pesos da planilha da Contabilidade.',
      columns: ['Nick', 'CRO', 'CAC', 'CAP', 'ACL', 'Total (%)', 'Status', 'Motivo'],
      inputColumns: ['Nick', 'CRO', 'CAC', 'CAP', 'ACL'],
      help: 'Ordem aceita: Nick, CRO, CAC, CAP e ACL. Se a origem trouxer Total (%), o valor original será preservado.',
      placeholder: 'Nick\tCRO\tCAC\tCAP\tACL'
    },
    coordenadores: {
      label: 'Coordenadores', cargo: 'Coordenador(a)', icon: 'ti-user-star',
      description: 'Registre a Carta de Auxílio e as atividades de acompanhamento, orientação, COP e CDA.',
      columns: ['Nick', 'Carta de Auxílio', 'Acompanhamentos', 'Orientações', 'COP', 'CDA', 'Total (%)', 'Status', 'Motivo'],
      inputColumns: ['Nick', 'Carta de Auxílio', 'Acompanhamentos', 'Orientações', 'COP', 'CDA'],
      help: 'Ordem aceita: Nick, Carta de Auxílio, Acompanhamentos, Orientações, COP e CDA.',
      placeholder: 'Nick\tCarta de Auxílio\tAcompanhamentos\tOrientações\tCOP\tCDA'
    },
    graduadores: {
      label: 'Graduadores', cargo: 'Graduador(a)', icon: 'ti-certificate',
      description: 'Some Graduação I e Graduação II, destacando o maior resultado do período.',
      columns: ['Nick', 'Grad. I', 'Grad. II', 'Total', 'Status', 'Motivo'],
      inputColumns: ['Nick', 'Grad. I', 'Grad. II'],
      help: 'Ordem aceita: Nick, Grad. I e Grad. II. O maior total elegível recebe o status Melhor.',
      placeholder: 'Nick\tGrad. I\tGrad. II'
    }
  });

  const state = {
    nick: '', nexusRows: new Map(), nexusHeaders: [], nexusReady: false, nexusPhase:'idle', loadingSources:false,
    results: { professores: [], coordenadores: [], graduadores: [] },
    raw: { professores: '', coordenadores: '', graduadores: '' },
    warnings: [], reviewIds: [], posting: false,
    highlightCandidates: [], highlightPosting: false,
    bootToken: 0, nexusToken: 0, confirmedTransfers:new Map(), pendingTransfer:null,
    requirements: { phase:'idle', events:[], scanned:0, archived:0, saved:0, backupError:'', topicError:'', key:'', error:'', partial:false, token:0, manualKey:'', byRoot:new Map(), licenses:new Map(), root:null, nickKey:null }
  };

  const $ = id => document.getElementById(id);
  const clean = value => String(value ?? '').trim();
  const low = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const normalize = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('pt-BR');
  const key = value => normalize(value).replace(/[^A-Z0-9]/g, '');
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[character]));
  const sleep = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));
  const avatar = nick => `https://www.habbo.com.br/habbo-imaging/avatarimage?user=${encodeURIComponent(nick)}&direction=2&head_direction=3&gesture=sml&size=m&headonly=1`;

  function toast(message, type = 'info') {
    const labels = { success:'Sucesso', error:'Erro', warning:'Atenção', info:'Informação' };
    const icons = { success:'ti-circle-check', error:'ti-circle-x', warning:'ti-alert-triangle', info:'ti-info-circle' };
    const element = document.createElement('div');
    element.className = 'toast'; element.dataset.type = type;
    element.innerHTML = `<i class="ti ${icons[type] || icons.info}"></i><div><strong>${labels[type] || labels.info}</strong><span>${esc(message)}</span></div>`;
    $('toast-container').append(element);
    window.setTimeout(() => element.remove(), type === 'error' ? 7200 : 5000);
  }

  function setBusy(button, enabled, label = 'Processando…') {
    if (!button) return;
    if (enabled) {
      button.dataset.original = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="button-loader"></span>${esc(label)}`;
    } else {
      button.disabled = false;
      if (button.dataset.original) button.innerHTML = button.dataset.original;
      delete button.dataset.original;
    }
  }

  function persist() {
    try {
      sessionStorage.setItem(CONFIG.storageKey, JSON.stringify({
        raw: state.raw, results: state.results,
        periodStart: $('period-start').value, periodEnd: $('period-end').value
      }));
    } catch (_) {}
  }

  function loadPersisted() {
    try {
      const data = JSON.parse(sessionStorage.getItem(CONFIG.storageKey) || '{}');
      if (data.raw) state.raw = { ...state.raw, ...data.raw };
      if (data.results) state.results = { ...state.results, ...data.results };
      $('period-start').value = clean(data.periodStart);
      $('period-end').value = clean(data.periodEnd);
    } catch (_) {}
  }

  function sentStates() {
    try { return JSON.parse(sessionStorage.getItem(CONFIG.sendStorageKey) || '{}') || {}; }
    catch (_) { return {}; }
  }

  function saveWarningState(warning) {
    const saved = sentStates();
    saved[warning.id] = { topicSent: warning.topicSent, privateSent: warning.privateSent, attachment: warning.attachment };
    sessionStorage.setItem(CONFIG.sendStorageKey, JSON.stringify(saved));
  }

  function defaultPeriod() {
    if ($('period-start').value && $('period-end').value) return;
    const now = new Date(), day = now.getDay(), end = new Date(now);
    end.setDate(now.getDate() - ((day + 1) % 7));
    const start = new Date(end); start.setDate(end.getDate() - 6);
    const iso = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    $('period-start').value = iso(start); $('period-end').value = iso(end);
  }

  function historyPeriod() {
    const start = parseDate($('period-start').value), end = parseDate($('period-end').value);
    if (!start || !end || start > end) return null;
    const first = new Date(end.getFullYear(), end.getMonth() - 1, 1, 12);
    const monthEnd = new Date(end.getFullYear(), end.getMonth() + 1, 0, 12);
    const todayParts = new Intl.DateTimeFormat('en-US', { timeZone:'America/Sao_Paulo', year:'numeric', month:'numeric', day:'numeric' }).formatToParts(new Date());
    const part = type => Number(todayParts.find(item => item.type === type)?.value);
    const today = new Date(part('year'), part('month') - 1, part('day'), 12);
    if (start > today) return null;
    const iso = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const last = monthEnd < today ? monthEnd : today;
    return { start:first, end:last, key:`${iso(start)}|${iso(end)}`, startText:iso(first), endText:iso(last) };
  }

  function buildSettingsView() {
    window.ContabilidadeInterface.mountExtras(CONFIG.requirementsTopicId);
  }

  function renderRequirements() {
    const info = state.requirements, period = historyPeriod();
    const status = $('requirements-status'), log = $('requirements-log');
    $('requirements-window').textContent = period ? `${period.startText} a ${period.endText}` : 'Confira as datas do período';
    const messages = {
      idle: 'A leitura começa automaticamente ao abrir a ferramenta.',
      loading: 'Lendo o histórico da planilha e as páginas recentes do tópico…',
      ready: `${info.archived} eventos da planilha nesta janela · ${info.scanned} mensagens recentes · ${info.events.length} eventos reunidos.`,
      partial: `${info.events.length} eventos reunidos. ${info.backupError ? `Histórico da planilha indisponível: ${info.backupError} ` : ''}${info.topicError ? `Tópico indisponível: ${info.topicError} ` : ''}${info.earlyMissing && info.firstAvailable ? `Dados coletados a partir de ${info.firstAvailable}; verifique manualmente os anteriores.` : 'Confira a cobertura antes de gerar a consulta.'}`,
      error: `Não foi possível conferir os requerimentos: ${info.error}`
    };
    status.dataset.state = info.phase;
    status.textContent = messages[info.phase] || messages.idle;
    $('requirements-manual').checked = Boolean(period && info.manualKey === period.key);
    const relevant = info.events.filter(event => event.nick && ['entrada','saida','cargo','conta','licenca'].includes(event.grupo) && !event.cancelado && !event.riscado);
    log.innerHTML = relevant.sort((a,b) => (b.dia ?? -Infinity) - (a.dia ?? -Infinity)).slice(0,12).map(event => `<a href="${esc(event.url || `/t${CONFIG.requirementsTopicId}-`)}" target="_blank" rel="noopener"><span>${esc(event.nick)} <small>${esc(event.tipo)}</small></span><time>${esc(event.dayText || '')}</time></a>`).join('') || (info.phase === 'ready' ? '<p>Nenhuma movimentação identificada neste intervalo.</p>' : '');
    renderRequirementsBrowser();
  }

  const numericDay = day => {
    if (day == null) return '';
    const date = new Date(day * 86400000);
    return `${String(date.getUTCDate()).padStart(2,'0')}/${String(date.getUTCMonth()+1).padStart(2,'0')}/${date.getUTCFullYear()}`;
  };
  let browserLimit = 50;

  function renderRequirementsBrowser() {
    const info = state.requirements, button = $('requirements-browser-button');
    const identified = info.events.filter(event => event.nick && !['nota','desconhecido'].includes(event.tipo));
    const stateName = info.phase === 'partial' ? 'error' : info.phase;
    button.dataset.state = stateName;
    button.querySelector('i').className = `ti ${info.phase === 'loading' ? 'ti-loader-2' : info.phase === 'ready' ? 'ti-circle-check' : 'ti-alert-circle'}`;
    $('requirements-browser-label').textContent = info.phase === 'ready' ? `${identified.length} identificados` : info.phase === 'partial' ? `${identified.length} · leitura parcial` : info.phase === 'error' ? 'Leitura indisponível' : 'Lendo histórico…';
    const summary = $('requirements-browser-summary');
    summary.dataset.state = info.phase;
    summary.textContent = info.phase === 'ready'
      ? `${info.archived} eventos dos últimos dois meses recuperados da planilha; ${info.scanned} mensagens recentes examinadas; ${identified.length} requerimentos com nickname identificados.`
      : info.phase === 'partial' ? `Leitura parcial: ${info.backupError || info.topicError || (info.earlyMissing && info.firstAvailable ? `dados coletados a partir de ${info.firstAvailable}; verifique manualmente os anteriores` : 'algumas datas não puderam ser confirmadas; confira manualmente')}.`
      : info.phase === 'error' ? `Leitura indisponível: ${info.error}` : 'Aguardando a leitura do histórico e do tópico.';
    const type = $('requirements-browser-type'), selected = type.value;
    const types = [...new Set(identified.map(event => event.tipo))].sort((a,b) => a.localeCompare(b,'pt-BR'));
    const names = window.ContabilidadeRequerimentos?.nucleo?.NOME_TIPO || {};
    type.innerHTML = '<option value="">Todos os tipos</option>' + types.map(value => `<option value="${esc(value)}">${esc(names[value] || value)}</option>`).join('');
    type.value = types.includes(selected) ? selected : '';
    const search = low($('requirements-browser-search').value);
    const from = $('requirements-browser-from').value ? Date.parse(`${$('requirements-browser-from').value}T00:00:00Z`) / 86400000 : -Infinity;
    const to = $('requirements-browser-to').value ? Date.parse(`${$('requirements-browser-to').value}T00:00:00Z`) / 86400000 : Infinity;
    const filtered = identified.filter(event =>
      (!search || low([event.nick,event.nickAntigo,event.nickNovo].join(' ')).includes(search)) &&
      (!type.value || event.tipo === type.value) &&
      (event.dia == null ? from === -Infinity && to === Infinity : event.dia >= from && event.dia <= to)
    ).sort((a,b) => (b.dia ?? -Infinity) - (a.dia ?? -Infinity) || String(b.post).localeCompare(String(a.post),undefined,{numeric:true}));
    $('requirements-browser-count').textContent = `${filtered.length} resultado${filtered.length === 1 ? '' : 's'}`;
    $('requirements-browser-results').innerHTML = filtered.slice(0,browserLimit).map(event => {
      const post = String(event.post || '').replace(/\D/g,'');
      const url = post ? `/viewtopic?p=${post}#p${post}` : `/t${CONFIG.requirementsTopicId}-`;
      const status = event.cancelado ? 'Cancelado' : event.riscado ? 'Riscado' : event.situacao === 'repetido' ? 'Repetido' : '';
      return `<a class="requirements-browser-item" href="${url}" target="_blank" rel="noopener"><span><strong>${esc(event.nickAntigo && event.nickNovo ? `${event.nickAntigo} → ${event.nickNovo}` : event.nick)}</strong><small>${esc(names[event.tipo] || event.tipo)}${status ? ` · ${esc(status)}` : ''}</small></span><time>${esc(event.dayText || 'Sem data')} <i class="ti ti-external-link"></i></time></a>`;
    }).join('') || '<p class="requirements-browser-empty">Nenhum requerimento corresponde aos filtros.</p>';
    $('requirements-browser-more').hidden = filtered.length <= browserLimit;
  }

  let readerPromise;
  let backupReaderPromise;
  function loadRequirementsReader() {
    if (window.ContabilidadeRequerimentos) return Promise.resolve(window.ContabilidadeRequerimentos);
    if (!readerPromise) readerPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('contabilidade-requerimentos.js', assetBase).href;
      script.onload = () => window.ContabilidadeRequerimentos ? resolve(window.ContabilidadeRequerimentos) : reject(new Error('Leitor de requerimentos indisponível.'));
      script.onerror = () => reject(new Error('Não foi possível carregar o leitor de requerimentos.'));
      document.head.append(script);
    }).catch(error => { readerPromise = null; throw error; });
    return readerPromise;
  }

  function loadBackupReader() {
    if (window.ContabilidadeHistorico) return Promise.resolve(window.ContabilidadeHistorico);
    if (!backupReaderPromise) backupReaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('contabilidade-historico.js', assetBase).href;
      script.onload = () => window.ContabilidadeHistorico ? resolve(window.ContabilidadeHistorico) : reject(new Error('Leitor do histórico indisponível.'));
      script.onerror = () => reject(new Error('Não foi possível carregar o leitor do histórico.'));
      document.head.append(script);
    }).catch(error => { backupReaderPromise = null; throw error; });
    return backupReaderPromise;
  }

  async function syncRequirements() {
    const period = historyPeriod(), info = state.requirements;
    const token = ++info.token;
    if (!period || period.end < period.start) { info.phase = 'error'; info.error = 'período inválido ou futuro'; renderRequirements(); updateWarningCounts(); return; }
    info.phase = 'loading'; info.events = []; info.scanned = 0; info.archived = 0; info.saved = 0; info.backupError = ''; info.topicError = '';
    info.key = period.key; info.error = ''; info.byRoot = new Map(); info.licenses = new Map(); info.root = null;
    renderRequirements(); updateWarningCounts();
    const button = $('sync-requirements'); if (!button.disabled) setBusy(button, true, 'Lendo…');
    try {
      if (!/(^|\.)policiarcc\.com$/i.test(location.hostname)) throw new Error('Abra a ferramenta dentro do fórum Polícia RCC.');
      const { nucleo, forum } = await loadRequirementsReader();
      const day = date => nucleo.dia(date.getFullYear(), date.getMonth(), date.getDate());
      const startDay = day(period.start), endDay = day(period.end);
      let backup = null, archived = [], archiveStart = Infinity;
      try {
        backup = await loadBackupReader();
        const allArchived = await backup.read();
        archived = backup.within(allArchived, startDay, endDay);
        archiveStart = allArchived.reduce((first, event) => Math.min(first, event.dia), Infinity);
      }
      catch (error) { info.backupError = error.message || String(error); }
      if (token !== info.token) return;
      forum.esquecer();
      let result;
      try { result = await forum.mensagensEntre(CONFIG.requirementsTopicId, startDay, endDay); }
      catch (error) { info.topicError = error.message || String(error); result = { mensagens:[], inicioTopico:null, semData:0 }; }
      if (token !== info.token) return;
      if (!result.mensagens.length && !archived.length && info.backupError) throw new Error(info.topicError || info.backupError);
      const recent = result.mensagens.flatMap(message => nucleo.eventosDaMensagem(message));
      const recentRaw = recent.map(event => JSON.parse(JSON.stringify(event)));
      if (backup && !info.backupError) {
        try { info.saved = await backup.save(recentRaw, archived); }
        catch (error) { info.backupError = error.message || String(error); }
      }
      if (token !== info.token) return;
      const events = backup ? backup.combine(archived, recent) : [...new Map([...archived, ...recent].map(event => [event.id, event])).values()];
      nucleo.marcarCancelamentos(events);
      nucleo.movimentos(events);
      events.forEach(event => { event.dayText = numericDay(event.dia); });
      const active = events.filter(event => !event.cancelado && !event.riscado && event.situacao !== 'repetido');
      info.root = nucleo.apelidos(active); info.nickKey = nucleo.chaveNick;
      info.licenses = nucleo.licencasDe(active, info.root);
      info.byRoot = new Map();
      active.forEach(event => {
        if (!event.chave || event.dia == null) return;
        const root = info.root(event.chave);
        if (!info.byRoot.has(root)) info.byRoot.set(root, []);
        info.byRoot.get(root).push(event);
      });
      info.byRoot.forEach(list => list.sort((a,b) => ((a.dataCampo ?? a.dia) - (b.dataCampo ?? b.dia)) || String(a.post).localeCompare(String(b.post), undefined, { numeric:true })));
      info.events = events; info.scanned = result.mensagens.length; info.archived = archived.length;
      const first = Math.min(archiveStart, result.inicioTopico ?? Infinity);
      info.firstAvailable = Number.isFinite(first) ? numericDay(first) : '';
      info.earlyMissing = !Number.isFinite(first) || first > startDay;
      info.partial = Boolean(info.backupError || info.topicError || info.earlyMissing || result.semData > 0);
      info.phase = info.partial ? 'partial' : 'ready';
      if (info.partial) toast('A leitura dos requerimentos está incompleta. Confira as movimentações antes de gerar a consulta.', 'warning');
    } catch (error) {
      if (token !== info.token) return;
      info.phase = 'error'; info.error = error.message || String(error);
      toast(info.error, 'warning');
    } finally {
      if (token === info.token) { setBusy(button, false); renderRequirements(); updateWarningCounts(); }
    }
  }

  function historyReady() {
    const period = historyPeriod();
    return Boolean(period && state.requirements.phase === 'ready' && state.requirements.key === period.key);
  }

  function historyUsable() {
    const period = historyPeriod();
    return Boolean(period && ['ready','partial'].includes(state.requirements.phase) && state.requirements.key === period.key);
  }

  function sourcesReady() {
    const period = historyPeriod();
    return Boolean(period && !state.loadingSources && ((historyReady() && state.nexusReady) || state.requirements.manualKey === period.key));
  }

  function updateSourceControls() {
    const ready = sourcesReady();
    const reason = state.loadingSources ? 'Aguarde a leitura das fontes.'
      : !historyPeriod() ? 'Confira as datas do período em Configurações.'
      : !historyReady() && state.requirements.manualKey !== historyPeriod().key ? 'Requerimentos incompletos. Confira a cobertura em Configurações.'
      : !state.nexusReady && state.requirements.manualKey !== historyPeriod().key ? 'NexusList indisponível. Confira as fontes em Configurações.' : '';
    document.querySelectorAll('.process-role').forEach(button => {
      button.disabled = !ready;
      const note = button.parentElement.querySelector('.source-gate-note');
      if (note) { note.hidden = ready; note.textContent = reason; }
    });
    document.querySelectorAll('.publish-highlights').forEach(button => { button.disabled = !ready || weeklyHighlightCandidates().length < 2; });
    updateWarningCounts();
    const nexus = $('requirements-nexus-status');
    nexus.dataset.state = state.nexusPhase;
    nexus.textContent = { idle:'NexusList: aguardando a leitura dos requerimentos.', loading:'NexusList: sincronizando dados funcionais.', ready:`NexusList: ${state.nexusRows.size} membros carregados.`, error:'NexusList: sincronização indisponível.' }[state.nexusPhase];
    $('requirements-manual').disabled = state.loadingSources;
  }

  async function initializeSources(force = false) {
    const token = ++state.bootToken;
    ++state.nexusToken;
    state.nexusReady = false; state.nexusPhase = 'idle'; state.loadingSources = true;
    state.confirmedTransfers.clear(); state.pendingTransfer = null;
    if ($('nickname-transfer-dialog').open) $('nickname-transfer-dialog').close();
    Object.keys(ROLE_CONFIG).forEach(role => { state.results[role] = []; renderRole(role); });
    rebuildWarnings(); updateSummaries();
    updateSourceControls();
    await syncRequirements();
    if (token !== state.bootToken) return;
    if (!historyPeriod()) { state.loadingSources = false; updateSourceControls(); return; }
    await syncNexus(force);
    if (token !== state.bootToken) return;
    state.loadingSources = false;
    updateSourceControls();
    Object.keys(ROLE_CONFIG).forEach(updateNicknameNotice);
    if (sourcesReady()) Object.keys(ROLE_CONFIG).forEach(role => { if (clean(state.raw[role])) processRole(role, { quiet:true }); });
  }

  function roleFromHistory(value) {
    const role = normalize(value);
    if (!role) return '';
    if (role.includes('COORDENADOR')) return 'coordenadores';
    if (role.includes('GRADUADOR')) return 'graduadores';
    if (role.includes('PROFESSOR')) return 'professores';
    return 'outro';
  }

  function historyDecision(nick) {
    if (!historyUsable()) return null;
    const info = state.requirements, period = historyPeriod();
    const root = info.root(info.nickKey(nick));
    const events = info.byRoot.get(root) || [];
    if (!events.length) return null;
    const cutoff = date => Math.floor(date.getTime() / 86400000);
    const endDay = cutoff(period.end), periodEnd = cutoff(parseDate($('period-end').value));
    const dated = events.filter(event => (event.dataCampo ?? event.dia) <= endDay);
    const movements = dated.filter(event => ['entrada','saida'].includes(event.grupo));
    const atPeriod = movements.filter(event => (event.dataCampo ?? event.dia) <= periodEnd).at(-1);
    const current = movements.at(-1);
    const changes = dated.filter(event => event.grupo === 'cargo');
    const lastBefore = changes.filter(event => (event.dataCampo ?? event.dia) <= periodEnd).at(-1);
    const firstAfter = changes.find(event => (event.dataCampo ?? event.dia) > periodEnd);
    const role = roleFromHistory(lastBefore?.cargoNovo || firstAfter?.cargoAtual || current?.cargo || '');
    const enteredAfterPeriod = !atPeriod && current?.grupo === 'entrada' && (current.dataCampo ?? current.dia) > periodEnd;
    const leftAtPeriod = atPeriod?.grupo === 'saida';
    const startDate = parseDate($('period-start').value), startDay = cutoff(startDate);
    const entry = movements.filter(event => event.grupo === 'entrada' && (event.dataCampo ?? event.dia) <= periodEnd).at(-1);
    const license = info.licenses.get(root);
    const licensed = Boolean(license?.intervalos.some(interval => interval.ini <= periodEnd && interval.fim > startDay));
    return { role, enteredAfterPeriod, leftAtPeriod, exitedAtPeriod:leftAtPeriod || enteredAfterPeriod, exitedNow:current?.grupo === 'saida', exit:current?.grupo === 'saida' ? current : leftAtPeriod ? atPeriod : null, entryDay:entry?.dataCampo ?? entry?.dia, licensed };
  }

  function identityKey(nick) {
    const info = state.requirements;
    return historyUsable() ? info.root(info.nickKey(nick)) : normalize(nick);
  }

  function nickForPeriod(nick) {
    if (!historyUsable()) return nick;
    const info = state.requirements, events = info.byRoot.get(identityKey(nick)) || [];
    const cutoff = Math.floor(parseDate($('period-end').value).getTime() / 86400000);
    const transfers = events.filter(event => event.tipo === 'transferencia' && event.nickAntigo && event.nickNovo);
    const before = transfers.filter(event => (event.dataCampo ?? event.dia) <= cutoff).at(-1);
    if (before) return before.nickNovo;
    const after = transfers.find(event => (event.dataCampo ?? event.dia) > cutoff);
    if (after) return after.nickAntigo;
    const current = [...state.nexusRows.values()].find(record => identityKey(field(record,['NICKNAME','NICK','USUARIO'])) === identityKey(nick));
    return current ? clean(field(current,['NICKNAME','NICK','USUARIO'])) : nick;
  }

  function transfersForRows(rows) {
    if (!historyUsable()) return [];
    const identities = new Set(rows.map(row => identityKey(row.nick)));
    return [...identities].flatMap(id => (state.requirements.byRoot.get(id) || []).filter(event => event.tipo === 'transferencia' && event.nickAntigo && event.nickNovo));
  }

  function nicknameDivergences(rows, role) {
    if (!historyUsable()) return [];
    const exact = rows.flatMap(row => {
      const transfers = transfersForRows([row]);
      if (!transfers.length) return [];
      const expected = nickForPeriod(row.nick);
      if (normalize(row.nick) === normalize(expected)) return [];
      const alsoListed = rows.some(other => other !== row && identityKey(other.nick) === identityKey(row.nick) && normalize(other.nick) === normalize(expected));
      return [{ ranking:row.nick, expected, alsoListed, event:transfers.at(-1) }];
    });
    if (!state.nexusReady) return exact;
    const closeNick = (left, right) => {
      const a = normalize(left), b = normalize(right);
      const firstLetter = value => value.replace(/^[^A-Z0-9]+/,'')[0];
      if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1 || firstLetter(a) !== firstLetter(b) || a === b) return false;
      if (a.length === b.length) {
        const positions = [...a].map((character,index) => character === b[index] ? -1 : index).filter(index => index >= 0);
        return positions.length === 1 || (positions.length === 2 && positions[1] === positions[0] + 1 && a[positions[0]] === b[positions[1]] && a[positions[1]] === b[positions[0]]);
      }
      const [shorter,longer] = a.length < b.length ? [a,b] : [b,a];
      for (let index = 0; index < longer.length; index++) if (longer.slice(0,index) + longer.slice(index+1) === shorter) return true;
      return false;
    };
    const official = [...state.nexusRows.values()].map(record => {
      const nick = clean(field(record,['NICKNAME','NICK','USUARIO']));
      const expected = nickForPeriod(nick);
      const events = state.requirements.byRoot.get(identityKey(nick)) || [];
      const event = events.find(item => !item.cancelado && !item.riscado && (normalize(item.nick) === normalize(expected) || normalize(item.nickNovo) === normalize(expected)));
      const validRole = currentRoleReason(field(record,['CARGO','FUNCAO']),ROLE_CONFIG[role].cargo) === '' || historyDecision(nick)?.role === role;
      return { nick, expected, event:validRole ? event : null };
    }).filter(item => item.nick && item.event);
    const possible = rows.flatMap(row => {
      if (state.nexusRows.has(normalize(row.nick)) || state.requirements.byRoot.has(identityKey(row.nick))) return [];
      const matches = official.filter(item => closeNick(row.nick,item.expected));
      return matches.length === 1 ? [{ ranking:row.nick, expected:matches[0].expected, event:matches[0].event, possible:true }] : [];
    });
    return [...exact,...possible];
  }

  function nicknameDivergenceMessage(item) {
    if (item.possible) return `Possível divergência de nickname: no requerimento e na NexusList consta ${item.expected}; no ranking está ${item.ranking}. Verifique o membro e corrija o nickname no texto colado antes de gerar a consulta.`;
    return item.alsoListed
      ? `No requerimento, o nick para esta semana é ${item.expected}, mas o ranking também contém ${item.ranking}. Apague a linha do nick anterior no texto colado e confira a produção e a porcentagem na linha de ${item.expected}.`
      : `No requerimento, o nick para esta semana é ${item.expected}; no ranking está ${item.ranking}. Corrija o nickname no texto colado para ${item.expected} antes de gerar a consulta.`;
  }

  function transferSignature(role, raw, transfers) {
    return JSON.stringify([role, historyPeriod()?.key, raw, transfers.map(event => [event.id,event.post,event.nickAntigo,event.nickNovo])]);
  }

  function updateNicknameNotice(role) {
    const view = $(`view-${role}`), note = view.querySelector('.nickname-transfer-note');
    const rows = parseRoleRows(role, view.querySelector('.role-input').value);
    const transfers = transfersForRows(rows);
    const differences = nicknameDivergences(rows,role);
    note.hidden = transfers.length === 0 && differences.length === 0;
    if (differences.length) {
      const item = differences[0], post = String(item.event.post || '').replace(/\D/g,'');
      const source = post ? `/viewtopic?p=${post}#p${post}` : `/t${CONFIG.requirementsTopicId}-`;
      note.innerHTML = `<i class="ti ti-alert-triangle"></i><span><strong>Divergência de nickname</strong><small>${esc(nicknameDivergenceMessage(item))}</small><a href="${source}" target="_blank" rel="noopener">Ver requerimento <i class="ti ti-external-link"></i></a></span>`;
    } else if (transfers.length) note.innerHTML = `<i class="ti ti-arrows-exchange"></i><span><strong>Troca de nickname encontrada</strong><small>${transfers.map(event => `${esc(event.nickAntigo)} → ${esc(event.nickNovo)}`).join(' · ')}. Confira o requerimento antes de gerar a consulta.</small></span>`;
  }

  function openTransferReview(role, raw, transfers, signature) {
    state.pendingTransfer = { role, signature };
    $('nickname-transfer-list').innerHTML = transfers.map(event => {
      const post = String(event.post || '').replace(/\D/g,'');
      const source = post ? `/viewtopic?p=${post}#p${post}` : `/t${CONFIG.requirementsTopicId}-`;
      return `<article class="nickname-transfer-item"><div><small>Transferência · ${esc(event.dayText || 'Data a conferir')}</small><strong>${esc(event.nickAntigo)} <i class="ti ti-arrow-right"></i> ${esc(event.nickNovo)}</strong><span>Nick para a semana analisada: <b>${esc(nickForPeriod(event.nickAntigo))}</b></span></div><a href="${source}" target="_blank" rel="noopener">Ver requerimento <i class="ti ti-external-link"></i></a></article>`;
    }).join('');
    $('nickname-transfer-dialog').showModal();
  }

  function buildRoleViews() {
    const template = $('role-view-template');
    Object.entries(ROLE_CONFIG).forEach(([role, config]) => {
      const view = $(`view-${role}`), fragment = template.content.cloneNode(true);
      fragment.querySelector('.role-title').textContent = `${config.label}.`;
      fragment.querySelector('.role-description').textContent = config.description;
      fragment.querySelector('.role-eyebrow').textContent = `Consulta de eficiência · ${config.label}`;
      fragment.querySelector('.input-label').textContent = `Dados de ${config.label} *`;
      fragment.querySelector('.input-help').textContent = config.help;
      fragment.querySelector('.role-input').placeholder = config.placeholder;
      fragment.querySelector('.role-input').value = state.raw[role] || '';
      const transferNote = document.createElement('div');
      transferNote.className = 'nickname-transfer-note'; transferNote.hidden = true;
      fragment.querySelector('.input-help').after(transferNote);
      fragment.querySelector('.result-title').textContent = `Tabela de ${config.label}`;
      fragment.querySelector('.process-role').dataset.role = role;
      fragment.querySelector('.copy-table').dataset.role = role;
      const highlightsButton = fragment.querySelector('.publish-highlights');
      highlightsButton.hidden = role !== 'professores';
      highlightsButton.dataset.role = role;
      fragment.querySelector('.role-input').dataset.role = role;
      fragment.querySelector('.result-table').dataset.role = role;
      view.append(fragment);
    });
  }

  function navigate(view) {
    const target = $(`view-${view}`) ? view : 'inicio';
    document.querySelectorAll('.view').forEach(section => { section.hidden = section.id !== `view-${target}`; });
    document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === target));
    const labels = { inicio:'Visão geral', professores:'Eficiência · Professores', coordenadores:'Eficiência · Coordenadores', graduadores:'Eficiência · Graduadores', advertencias:'Advertências', configuracoes:'Configurações' };
    $('page-label').textContent = labels[target];
    location.hash = target;
    $('sidebar').classList.remove('open');
    document.querySelector('.stage').scrollTop = 0;
  }

  function setTheme(theme, save = false) {
    const value = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = value;
    $('theme-button').innerHTML = `<i class="ti ${value === 'dark' ? 'ti-sun' : 'ti-moon'}"></i>`;
    document.querySelector('meta[name=theme-color]').content = value === 'dark' ? '#0f0512' : '#821f88';
    if (save) localStorage.setItem(CONFIG.themeKey, value);
  }

  function validNick(value) {
    const nick = clean(value);
    return nick && !['CONVIDADO','GUEST','ANONYMOUS','ANONIMO'].includes(normalize(nick)) ? nick : '';
  }

  function decodeForumValue(value) {
    const decoded = clean(value).replace(/\\x([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex,16))).replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex,16))).replace(/\\(['"\\])/g, '$1');
    const area = document.createElement('textarea'); area.innerHTML = decoded;
    return validNick(area.value);
  }

  async function forumNick() {
    const data = window._userdata || {}, direct = validNick(data.username);
    if (direct && Number(data.session_logged_in) !== 0 && Number(data.user_id) !== -1) return direct;
    const response = await fetch('/forum', { credentials:'same-origin', cache:'no-store' });
    if (!response.ok) throw new Error(`O fórum respondeu com HTTP ${response.status}.`);
    const html = await response.text();
    const patterns = [/_userdata\s*\[\s*['"]username['"]\s*\]\s*=\s*['"]([^'"]+)['"]/i, /_userdata\.username\s*=\s*['"]([^'"]+)['"]/i, /["']username["']\s*:\s*["']([^"']+)["']/i];
    for (const pattern of patterns) { const match = html.match(pattern), nick = match ? decodeForumValue(match[1]) : ''; if (nick) return nick; }
    throw new Error('Não foi possível identificar a conta conectada ao fórum.');
  }

  function workerUrl(target) { const url = new URL(CONFIG.workerProxy); url.searchParams.set('url', target); return url.toString(); }

  async function syncNexus(force = false) {
    const token = ++state.nexusToken;
    state.nexusPhase = 'loading'; updateSourceControls();
    const button = $('sync-nexus'), source = $('nexus-state');
    if (!button.disabled) setBusy(button, true, ''); source.dataset.state = 'loading'; source.querySelector('i').className = 'ti ti-loader-2'; source.querySelector('strong').textContent = 'Sincronizando NexusList';
    try {
      if (!state.nick) state.nick = await forumNick();
      $('current-nick').textContent = state.nick;
      $('current-avatar').src = avatar(state.nick);
      const target = new URL(CONFIG.nexusApi); target.searchParams.set('action', 'bootstrap'); target.searchParams.set('username', state.nick);
      if (force) { target.searchParams.set('force','1'); target.searchParams.set('_',String(Date.now())); }
      const response = await fetch(workerUrl(target.toString()), { cache:'no-store' });
      const payload = await response.json();
      if (token !== state.nexusToken) return;
      if (!response.ok || !payload.ok || !payload.data) throw new Error(payload.error || 'A NexusList não retornou dados válidos.');
      ingestNexus(payload.data);
      if (!state.nexusReady) throw new Error('A NexusList retornou uma lista vazia.');
      state.nexusPhase = 'ready';
      source.dataset.state = 'ready'; source.querySelector('i').className = 'ti ti-circle-check'; source.querySelector('strong').textContent = `${state.nexusRows.size} membros carregados`;
      toast('Dados funcionais e licenças atualizados.', 'success');
    } catch (error) {
      if (token !== state.nexusToken) return;
      state.nexusReady = false;
      state.nexusRows.clear();
      state.nexusPhase = 'error';
      source.dataset.state = 'error'; source.querySelector('i').className = 'ti ti-alert-circle'; source.querySelector('strong').textContent = 'Sincronização indisponível';
      if (!state.nick) { $('current-nick').textContent = 'Sessão não identificada'; }
      toast(`${error.message} Confira as fontes em Configurações antes de gerar a consulta.`, 'warning');
    } finally { if (token === state.nexusToken) { setBusy(button, false); updateSourceControls(); } }
  }

  function ingestNexus(data) {
    state.nexusHeaders = Array.isArray(data.headers) ? data.headers.map(key) : [];
    state.nexusRows.clear();
    (Array.isArray(data.rows) ? data.rows : []).forEach(row => {
      const values = ['values','source','saved'].map(field => row && Array.isArray(row[field]) ? row[field] : null).find(list => list && list.some(value => clean(value))) || [];
      const record = {};
      const valuesByHeader = {};
      state.nexusHeaders.forEach((header,index) => {
        if (!header) return;
        if (!valuesByHeader[header]) valuesByHeader[header] = [];
        valuesByHeader[header].push(values[index]);
        if (record[header] === undefined) record[header] = values[index];
      });
      record.__valuesByHeader = valuesByHeader;
      const nick = field(record, ['NICKNAME','NICK','USUARIO']);
      if (clean(nick)) state.nexusRows.set(normalize(nick), record);
    });
    state.nexusReady = state.nexusRows.size > 0;
  }

  function field(record, candidates) {
    for (const candidate of candidates) {
      const exact = record[key(candidate)]; if (exact !== undefined && clean(exact) !== '') return exact;
      const found = Object.keys(record).find(header => header.includes(key(candidate))); if (found && clean(record[found]) !== '') return record[found];
    }
    return '';
  }

  function fieldValues(record, candidates) {
    const source = record && record.__valuesByHeader ? record.__valuesByHeader : {};
    const candidateKeys = candidates.map(key);
    const values = [];
    Object.entries(source).forEach(([header, headerValues]) => {
      if (!candidateKeys.some(candidate => header === candidate || header.includes(candidate))) return;
      (Array.isArray(headerValues) ? headerValues : [headerValues]).forEach(value => {
        if (clean(value) !== '') values.push(value);
      });
    });
    if (!values.length) {
      const fallback = field(record, candidates);
      if (clean(fallback) !== '') values.push(fallback);
    }
    return values;
  }

  function parseDate(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      const date = new Date(Date.UTC(1899, 11, 30));
      date.setUTCDate(date.getUTCDate() + Math.floor(value));
      return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12);
    }
    const text = clean(value); if (!text) return null;
    const br = text.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); if (br) return new Date(Number(br[3]),Number(br[2])-1,Number(br[1]),12);
    const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (iso) return new Date(Number(iso[1]),Number(iso[2])-1,Number(iso[3]),12);
    const monthNames = { jan:0, fev:1, mar:2, abr:3, mai:4, jun:5, jul:6, ago:7, set:8, out:9, nov:10, dez:11 };
    const written = low(text).replace(/\./g,'').replace(/\s+/g,' ').match(/^(\d{1,2})\s*(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s*(\d{4})$/);
    if (written) return new Date(Number(written[3]),monthNames[written[2]],Number(written[1]),12);
    const parsed = new Date(text); return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function periodDates() {
    return { start:parseDate($('period-start').value), end:parseDate($('period-end').value) };
  }

  function isTrue(value) {
    return value === true || ['TRUE','VERDADEIRO','SIM','1'].includes(normalize(value));
  }

  function isInAdaptation(record, history) {
    const entry = history?.entryDay != null ? new Date(history.entryDay * 86400000) : parseDate(field(record,['ENTRADA','DATA DE ENTRADA']));
    const { start, end } = periodDates();
    if (!entry || !start || !end || entry > end) return false;
    return entry >= start && entry <= end;
  }

  function isLicensedInPeriod(record) {
    const { start:periodStart, end:periodEnd } = periodDates();
    const licenseStart = parseDate(field(record,['INICIO','INÍCIO','INICIO DA LICENCA','LICENCA INICIO']));
    let licenseEnd = parseDate(field(record,['RETORNO','TERMINO','TÉRMINO','FIM DA LICENCA']));
    const licenseDays = Number.parseInt(clean(field(record,['DIAS','DIAS DE LICENCA','DIAS LICENCA'])),10);
    if (!licenseEnd && licenseStart && Number.isFinite(licenseDays) && licenseDays > 0) {
      licenseEnd = new Date(licenseStart); licenseEnd.setDate(licenseEnd.getDate() + licenseDays);
    }
    if (!licenseStart || !periodStart || !periodEnd) return false;
    return licenseStart <= periodEnd && (!licenseEnd || licenseEnd >= periodStart);
  }

  function memberExistedByPeriod(record) {
    const entry = parseDate(field(record,['ENTRADA','DATA DE ENTRADA']));
    const { end } = periodDates();
    return !entry || !end || entry <= end;
  }

  function currentRoleReason(current, expected) {
    const role = normalize(current);
    if (!role) return 'INATIVO';
    if (role.includes(normalize(expected.replace('(a)','')))) return '';
    if (role.includes('COORDENADOR')) return 'COORDENADOR';
    if (role.includes('GRADUADOR')) return 'GRADUADOR';
    if (role.includes('CONSELHEIRO')) return 'CONSELHO';
    if (role.includes('ESTAGIARIO')) return 'ESTAGIÁRIO';
    if (role.includes('LIDER') || role.includes('LIDERANCA')) return 'LIDERANÇA';
    return 'INATIVO';
  }

  function nexusException(nick, role, belowGoal) {
    // Mudanças funcionais posteriores não anulam a produção já feita na semana.
    // Assim como na planilha, exceções só substituem o resultado quando a meta falhou.
    const history = historyDecision(nick);
    if (history?.leftAtPeriod || history?.exitedNow) return history.exit?.tipo === 'expulsao' ? 'EXPULSÃO' : 'SAÍDA';
    if (!belowGoal) return '';
    if (history?.licensed) return 'LICENÇA';
    if (!state.nexusReady) return '';
    const config = ROLE_CONFIG[role], direct = state.nexusRows.get(normalize(nick));
    const record = direct || (historyUsable() ? [...state.nexusRows.entries()].find(([name]) => identityKey(name) === identityKey(nick))?.[1] : null);
    if (!record) return 'INATIVO';
    const mismatch = currentRoleReason(field(record,['CARGO','FUNCAO']), config.cargo);
    if (mismatch && history?.role !== role) return mismatch;
    const graduationValues = fieldValues(record,['GP','GRADUACAO PENDENTE','STATUS GRADUACAO','GRADUACAO']);
    const graduationPending = graduationValues.some(value => isTrue(value) || normalize(value).includes('PENDENTE'));
    const functionalStatus = normalize(fieldValues(record,['STATUS','SITUACAO']).join(' '));
    if (functionalStatus.includes('INATIVO') || functionalStatus.includes('DESLIGADO')) return 'INATIVO';
    if (graduationPending) return 'GRADUAÇÃO PENDENTE';
    if (isLicensedInPeriod(record)) return 'LICENÇA';
    if (isInAdaptation(record, history)) return 'ADAPTAÇÃO';
    return '';
  }

  function splitRows(text) {
    return clean(text).split(/\r?\n/).map(line => {
      if (line.includes('\t')) return line.split('\t').map(clean);
      if (line.includes(';')) return line.split(';').map(clean);
      return line.trim().split(/\s{2,}/).map(clean);
    }).filter(row => row.some(Boolean));
  }

  function headerIndex(headers, names) {
    const normalized = headers.map(key);
    for (const name of names) { const index = normalized.findIndex(header => header === key(name) || header.includes(key(name))); if (index >= 0) return index; }
    return -1;
  }

  function parseNumber(value) {
    const text = clean(value).replace(/%/g,'').replace(/\s/g,'').replace(',','.');
    const number = Number(text); return Number.isFinite(number) ? number : 0;
  }

  function parseRoleRows(role, text) {
    const rows = splitRows(text); if (!rows.length) return [];
    const config = ROLE_CONFIG[role], first = rows[0];
    const hasHeader = first.some(cell => ['NICK','NICKNAME','CRO','CARTADEAUXILIO','GRADI','GRADII'].some(name => key(cell) === name));
    const headers = hasHeader ? first : config.inputColumns;
    const body = hasHeader ? rows.slice(1) : rows;
    const aliases = {
      nick:['NICK','NICKNAME'], cro:['CRO'], cac:['CAC'], cap:['CAP'], acl:['ACL'],
      carta:['CARTA DE AUXÍLIO','CARTA'], acompanhamentos:['ACOMPANHAMENTOS','ACOMPANHAMENTO'], orientacoes:['ORIENTAÇÕES','ORIENTACOES','ORIENTAÇÃO'], cop:['COP'], cda:['CDA'], total:['TOTAL (%)','TOTAL','PORCENTAGEM'],
      grad1:['GRAD. I','GRAD I','GRAD.I','GRADUAÇÃO I'], grad2:['GRAD. II','GRAD II','GRAD.II','GRADUAÇÃO II']
    };
    const index = {}; Object.entries(aliases).forEach(([name,names]) => { index[name] = headerIndex(headers,names); });
    return body.map(cells => {
      const take = name => index[name] >= 0 ? clean(cells[index[name]]) : '';
      const nick = take('nick').replace(/[^a-zA-Z0-9_.:@\-?!,]/g,'');
      if (!nick || normalize(nick) === 'TOTAL') return null;
      const suppliedTotal = take('total'), sourceTotal = suppliedTotal ? (suppliedTotal.includes('%') ? parseNumber(suppliedTotal)/100 : parseNumber(suppliedTotal)) : null;
      if (role === 'professores') return { nick, cro:parseNumber(take('cro')), cac:parseNumber(take('cac')), cap:parseNumber(take('cap')), acl:parseNumber(take('acl')), sourceTotal };
      if (role === 'coordenadores') return { nick, carta:normalize(take('carta')).includes('NAO') ? 'NÃO ENVIADA' : 'ENVIADA', acompanhamentos:parseNumber(take('acompanhamentos')), orientacoes:parseNumber(take('orientacoes')), cop:parseNumber(take('cop')), cda:parseNumber(take('cda')), sourceTotal };
      return { nick, grad1:parseNumber(take('grad1')), grad2:parseNumber(take('grad2')) };
    }).filter(Boolean);
  }

  function classify(role, rows) {
    const preliminary = rows.map(row => {
      if (role === 'professores') {
        const total = Number.isFinite(row.sourceTotal) ? row.sourceTotal : row.cro * .45 + row.cac * .5 + row.cap * .5 + row.acl * .45;
        const baseStatus = total >= 3.5 ? 'EXCELENTE' : total >= 1.55 ? 'ÓTIMO' : total >= 1 ? 'REGULAR' : 'IRREGULAR';
        const reason = nexusException(row.nick, role, total < 1);
        return { ...row, total, status:reason ? 'CASO ESPECIAL' : baseStatus, motivo:reason };
      }
      if (role === 'coordenadores') {
        const total = Number.isFinite(row.sourceTotal) ? row.sourceTotal : (row.acompanhamentos + row.orientacoes + row.cop + row.cda) * .5;
        const failed = total < 1 || row.carta === 'NÃO ENVIADA';
        const baseStatus = !failed ? (total >= 2 ? 'EXCELENTE' : total >= 1.25 ? 'ÓTIMO' : 'REGULAR') : 'IRREGULAR';
        const exception = nexusException(row.nick, role, failed);
        const reason = exception === 'SAÍDA' || exception === 'EXPULSÃO' ? exception : row.carta === 'NÃO ENVIADA' && total >= 1 ? 'CARTA DE AUXÍLIO NÃO ENVIADA' : exception;
        return { ...row, total, status:reason ? 'CASO ESPECIAL' : baseStatus, motivo:reason };
      }
      const total = row.grad1 + row.grad2, reason = nexusException(row.nick, role, total < 2);
      return { ...row, total, status:reason ? 'CASO ESPECIAL' : total >= 2 ? 'REGULAR' : 'IRREGULAR', motivo:reason };
    });
    if (role === 'graduadores') {
      const eligible = preliminary.filter(row => row.status === 'REGULAR');
      const maximum = eligible.length ? Math.max(...eligible.map(row => row.total)) : -1;
      preliminary.forEach(row => { if (row.status === 'REGULAR' && row.total === maximum && maximum >= 2) row.status = 'MELHOR'; });
    }
    const rank = { EXCELENTE:1, MELHOR:1, 'ÓTIMO':2, REGULAR:3, 'CASO ESPECIAL':4, IRREGULAR:5 };
    return preliminary.sort((a,b) => (rank[a.status]-rank[b.status]) || (b.total-a.total) || a.nick.localeCompare(b.nick,'pt-BR'));
  }

  function productionValues(role, row) {
    if (role === 'professores') return [row.cro,row.cac,row.cap,row.acl,row.sourceTotal];
    if (role === 'coordenadores') return [row.carta,row.acompanhamentos,row.orientacoes,row.cop,row.cda,row.sourceTotal];
    return [row.grad1,row.grad2];
  }

  function hasRecordedProduction(role, row) {
    if (Number(row.sourceTotal) > 0) return true;
    const columns = role === 'professores' ? ['cro','cac','cap','acl'] : role === 'coordenadores' ? ['acompanhamentos','orientacoes','cop','cda'] : ['grad1','grad2'];
    return columns.some(column => Number(row[column]) > 0);
  }

  function mergeMemberRoster(role, submittedRows) {
    const config = ROLE_CONFIG[role], byNick = new Map(), firstNick = new Map(), conflicts = [];
    submittedRows.forEach(row => {
      const history = historyDecision(row.nick);
      const departed = history?.leftAtPeriod || history?.exitedNow;
      if (history?.enteredAfterPeriod || (departed && !hasRecordedProduction(role,row)) || (!departed && history?.role && history.role !== role)) return;
      const id = identityKey(row.nick);
      const record = [...state.nexusRows.values()].find(item => identityKey(field(item,['NICKNAME','NICK','USUARIO'])) === id);
      if (state.nexusReady && record && !memberExistedByPeriod(record) && !transfersForRows([row]).length) return;
      const candidate = { ...row, nick:nickForPeriod(row.nick) };
      const previous = byNick.get(id);
      if (!previous) { byNick.set(id, candidate); firstNick.set(id, row.nick); return; }
      const a = productionValues(role, previous), b = productionValues(role, candidate);
      if (JSON.stringify(a) === JSON.stringify(b)) return;
      const empty = values => values.every(value => value === 0 || value == null || value === '' || value === 'NÃO ENVIADA');
      if (empty(a)) { byNick.set(id, candidate); firstNick.set(id, row.nick); return; }
      if (empty(b)) return;
      conflicts.push({ first:firstNick.get(id), second:row.nick, expected:candidate.nick });
    });
    if (conflicts.length) return { rows:[], conflicts };
    if (!state.nexusReady) return { rows:[...byNick.values()], conflicts:[] };
    state.nexusRows.forEach(record => {
      const nick = clean(field(record,['NICKNAME','NICK','USUARIO']));
      const cargo = field(record,['CARGO','FUNCAO']);
      const history = historyDecision(nick);
      const id = identityKey(nick);
      if (!nick || !memberExistedByPeriod(record) || history?.exitedAtPeriod || history?.exitedNow || (history?.role && history.role !== role) || currentRoleReason(cargo,config.cargo) !== '' || byNick.has(id)) return;
      const periodNick = nickForPeriod(nick);
      if (role === 'professores') byNick.set(id,{nick:periodNick,cro:0,cac:0,cap:0,acl:0});
      else if (role === 'coordenadores') byNick.set(id,{nick:periodNick,carta:'NÃO ENVIADA',acompanhamentos:0,orientacoes:0,cop:0,cda:0});
      else byNick.set(id,{nick:periodNick,grad1:0,grad2:0});
    });
    return { rows:[...byNick.values()], conflicts:[] };
  }

  function processRole(role, options = {}) {
    const view = $(`view-${role}`), input = view.querySelector('.role-input');
    const raw = input.value; state.raw[role] = raw;
    if (!sourcesReady()) { if (!options.quiet) { toast('Aguarde a leitura dos requerimentos e da NexusList em Configurações.', 'warning'); navigate('configuracoes'); } return; }
    if (!clean(raw)) { if (!options.quiet) toast(`Cole os dados de ${ROLE_CONFIG[role].label}.`, 'warning'); return; }
    const submitted = parseRoleRows(role,raw), transfers = transfersForRows(submitted);
    const differences = nicknameDivergences(submitted,role);
    if (differences.length) {
      state.results[role] = []; renderRole(role); rebuildWarnings(); updateSummaries();
      updateNicknameNotice(role);
      if (!options.quiet) toast(nicknameDivergenceMessage(differences[0]) + (differences.length > 1 ? ' Há outras divergências no texto colado.' : ''), 'warning');
      return;
    }
    const signature = transferSignature(role,raw,transfers);
    if (transfers.length && state.confirmedTransfers.get(role) !== signature) {
      state.results[role] = []; renderRole(role); rebuildWarnings(); updateSummaries();
      updateNicknameNotice(role);
      if (!options.quiet) openTransferReview(role,raw,transfers,signature);
      return;
    }
    const merged = mergeMemberRoster(role,submitted);
    if (merged.conflicts.length) {
      state.results[role] = []; renderRole(role); rebuildWarnings(); updateSummaries();
      if (!options.quiet) {
        const conflict = merged.conflicts[0];
        const message = normalize(conflict.first) === normalize(conflict.second)
          ? `O nick ${conflict.first} aparece duas vezes com produções diferentes. Confira os valores e a porcentagem; mantenha apenas uma linha.`
          : `A mesma pessoa aparece com dois nicks: ${conflict.first} e ${conflict.second}. Confira a produção, corrija a porcentagem e mantenha só ${conflict.expected} para esta semana; apague a outra linha.`;
        toast(message + (merged.conflicts.length > 1 ? ' Há outros casos para conferir.' : ''), 'warning');
      }
      return;
    }
    const rows = merged.rows;
    if (!rows.length) { if (!options.quiet) toast('Nenhuma linha válida foi identificada. Confira as colunas.', 'error'); return; }
    state.results[role] = classify(role, rows);
    persist(); renderRole(role); rebuildWarnings(); updateSummaries();
    if (!options.quiet) toast(`Consulta de ${ROLE_CONFIG[role].label} gerada com ${rows.length} membro(s).`, 'success');
  }

  function outputRow(role, row) {
    if (role === 'professores') return [row.nick,row.cro,row.cac,row.cap,row.acl,`${Math.round(row.total*100)}%`,row.status,row.status === 'CASO ESPECIAL' ? row.motivo : ''];
    if (role === 'coordenadores') return [row.nick,row.carta,row.acompanhamentos,row.orientacoes,row.cop,row.cda,`${Math.round(row.total*100)}%`,row.status,row.status === 'CASO ESPECIAL' ? row.motivo : ''];
    return [row.nick,row.grad1,row.grad2,row.total,row.status,row.status === 'CASO ESPECIAL' ? row.motivo : ''];
  }

  function statusClass(status) { return normalize(status).toLocaleLowerCase('pt-BR').replace(/\s+/g,'-').normalize('NFD').replace(/[\u0300-\u036f]/g,''); }

  function renderRole(role) {
    const view = $(`view-${role}`), config = ROLE_CONFIG[role], results = state.results[role] || [], table = view.querySelector('.result-table');
    table.querySelector('thead').innerHTML = results.length ? `<tr>${config.columns.map(column => `<th>${esc(column)}</th>`).join('')}</tr>` : '';
    table.querySelector('tbody').innerHTML = results.map(row => `<tr>${outputRow(role,row).map((value,index) => {
      const statusIndex = config.columns.indexOf('Status'), numeric = index > 0 && index < statusIndex;
      return `<td class="${numeric?'numeric':''}">${index === statusIndex ? `<span class="status-pill ${statusClass(value)}">${esc(value)}</span>` : esc(value)}</td>`;
    }).join('')}</tr>`).join('');
    table.hidden = results.length === 0;
    view.querySelector('.empty-table').hidden = results.length > 0;
    view.querySelector('.copy-table').disabled = !results.length;
    const highlightsButton = view.querySelector('.publish-highlights');
    if (highlightsButton && role === 'professores') highlightsButton.disabled = !sourcesReady() || weeklyHighlightCandidates().length < 2;
    const counts = status => results.filter(row => row.status === status).length;
    view.querySelector('.metric-total').textContent = results.length;
    view.querySelector('.metric-best').textContent = role === 'professores' ? weeklyHighlightCandidates().length : counts('EXCELENTE') + counts('MELHOR');
    view.querySelector('.metric-regular').textContent = counts('ÓTIMO') + counts('REGULAR');
    view.querySelector('.metric-special').textContent = counts('CASO ESPECIAL');
    view.querySelector('.metric-irregular').textContent = counts('IRREGULAR');
  }

  async function copyRole(role) {
    const results = state.results[role], config = ROLE_CONFIG[role]; if (!results.length) return;
    const text = [config.columns, ...results.map(row => outputRow(role,row))].map(row => row.join('\t')).join('\n');
    try { await navigator.clipboard.writeText(text); toast('Consulta copiada em colunas para a área de transferência.', 'success'); }
    catch (_) { const area = document.createElement('textarea'); area.value=text; document.body.append(area); area.select(); document.execCommand('copy'); area.remove(); toast('Consulta copiada.', 'success'); }
  }

  function awardDate(value) {
    const date = parseDate(value);
    return date ? `${String(date.getDate()).padStart(2,'0')}/${String(date.getMonth()+1).padStart(2,'0')}/${date.getFullYear()}` : '';
  }

  function awardPeriod() {
    const start = awardDate($('period-start').value), end = awardDate($('period-end').value);
    return start && end ? `${start} a ${end}` : '';
  }

  function weeklyHighlightCandidates() {
    const eligible = new Set(['EXCELENTE','ÓTIMO','REGULAR']);
    return (state.results.professores || []).filter(row => eligible.has(row.status)).slice(0,2);
  }

  function openHighlightsReview() {
    if (!sourcesReady()) { toast('Atualize as fontes antes de confirmar os destaques.', 'warning'); navigate('configuracoes'); return; }
    const start = parseDate($('period-start').value), end = parseDate($('period-end').value);
    if (!start || !end || end.getTime() < start.getTime()) {
      toast('Informe um período válido antes de confirmar os destaques.', 'warning');
      return;
    }
    const candidates = weeklyHighlightCandidates();
    if (candidates.length < 2) {
      toast('A consulta precisa ter pelo menos dois professores elegíveis para enviar os destaques.', 'warning');
      return;
    }
    if (!state.nick) {
      toast('A conta responsável ainda não foi identificada. Sincronize a NexusList e tente novamente.', 'warning');
      return;
    }
    state.highlightCandidates = candidates;
    $('highlights-period').innerHTML = `<i class="ti ti-calendar-week"></i> Semana: <strong>${esc(awardPeriod())}</strong> · Companhia: <strong>${esc(CONFIG.awardsCompany)}</strong>`;
    $('highlights-list').innerHTML = candidates.map((row,index) => `<article class="highlight-candidate"><span>${index+1}º</span><img src="${avatar(row.nick)}" alt="Cabeça de ${esc(row.nick)}"><div><strong>${esc(row.nick)}</strong><small>${Math.round(row.total*100)}% na consulta</small><em>${esc(row.status)}</em></div></article>`).join('');
    $('highlights-dialog').showModal();
  }

  function normalizedAwardValue(value) {
    return normalize(value).replace(/\s+/g,'');
  }

  async function fetchWeeklyAwards() {
    const url = new URL(CONFIG.awardsEndpoint);
    url.searchParams.set('action','list_public');
    url.searchParams.set('tipo',CONFIG.awardsType);
    url.searchParams.set('_',String(Date.now()));
    const response = await fetch(url.toString(),{ method:'GET',cache:'no-store' });
    const payload = await response.json();
    if (!response.ok || !payload.ok) throw new Error(payload.error || 'Não foi possível conferir os destaques já enviados.');
    return Array.isArray(payload.rows) ? payload.rows : [];
  }

  async function appendWeeklyAwards(payload) {
    const response = await fetch(CONFIG.awardsEndpoint,{
      method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({ token:CONFIG.awardsToken,action:'append',payload })
    });
    const text = await response.text();
    let result;
    try { result = JSON.parse(text); }
    catch (_) { throw new Error('O servidor de premiações retornou uma resposta inválida.'); }
    if (!response.ok || !result.ok) throw new Error(result.error || 'Não foi possível registrar os destaques.');
    return result;
  }

  async function sendWeeklyHighlights() {
    if (state.highlightPosting) return;
    if (!sourcesReady()) { toast('As fontes precisam ser conferidas novamente antes do envio.', 'warning'); return; }
    const candidates = state.highlightCandidates;
    if (candidates.length !== 2) { toast('Os destaques precisam ser revisados novamente.', 'warning'); return; }
    const period = awardPeriod();
    if (!period) { toast('O período da consulta não está preenchido.', 'warning'); return; }
    state.highlightPosting = true;
    const button = $('send-highlights'); setBusy(button,true,'Verificando…');
    try {
      const rows = await fetchWeeklyAwards();
      const existing = rows.find(row => normalizedAwardValue(row['Companhia']) === normalizedAwardValue(CONFIG.awardsCompany) && normalizedAwardValue(row['Semana']) === normalizedAwardValue(period));
      if (existing) {
        const sameNicks = normalize(existing['Nick1']) === normalize(candidates[0].nick) && normalize(existing['Nick2']) === normalize(candidates[1].nick);
        throw new Error(sameNicks ? 'Esses destaques já foram enviados para esta semana.' : `Já existe uma postagem de Professores para ${period}. Nenhum dado foi duplicado.`);
      }
      button.innerHTML = '<span class="button-loader"></span>Enviando…';
      await appendWeeklyAwards({
        tipo:CONFIG.awardsType,
        data:new Date().toISOString(),
        nick_responsavel:state.nick,
        companhia:CONFIG.awardsCompany,
        semana:period,
        nick1:candidates[0].nick,
        nick2:candidates[1].nick
      });
      $('highlights-dialog').close();
      state.highlightCandidates = [];
      toast(`Destaques enviados: ${candidates[0].nick} e ${candidates[1].nick}.`, 'success');
    } catch (error) {
      toast(error.message || 'Falha ao enviar os destaques.', 'error');
    } finally {
      state.highlightPosting = false;
      setBusy(button,false);
    }
  }

  function warningId(role, nick) { return `${role}|${normalize(nick)}|${$('period-start').value}|${$('period-end').value}`; }

  function rebuildWarnings() {
    const previous = new Map(state.warnings.map(item => [item.id,item])), saved = sentStates(), warnings = [];
    Object.entries(state.results).forEach(([role,rows]) => rows.filter(row => row.status === 'IRREGULAR').forEach(row => {
      const id = warningId(role,row.nick), old = previous.get(id) || saved[id] || {};
      warnings.push({ id, role, nick:row.nick, cargo:ROLE_CONFIG[role].cargo, attachment:clean(old.attachment), topicSent:old.topicSent===true, privateSent:old.privateSent===true });
    }));
    state.warnings = warnings; renderWarnings();
  }

  function warningStateText(item) {
    if (item.topicSent && item.privateSent) return 'Tópico e MP concluídos';
    if (item.topicSent) return 'Tópico publicado · MP pendente';
    if (item.privateSent) return 'MP enviada · tópico pendente';
    return 'Aguardando print e confirmação';
  }

  function renderWarnings() {
    const grid = $('warning-grid');
    if (!state.warnings.length) grid.innerHTML = '<div class="empty-warnings"><i class="ti ti-shield-check"></i><strong>Nenhum membro irregular</strong><small>As advertências aparecerão aqui após o processamento das consultas.</small></div>';
    else grid.innerHTML = state.warnings.map(item => {
      const complete = item.topicSent && item.privateSent;
      return `<article class="warning-card-item ${complete?'complete':''}" data-warning-id="${esc(item.id)}"><div class="warning-member"><img src="${avatar(item.nick)}" alt="Cabeça de ${esc(item.nick)}"><span><strong>${esc(item.nick)}</strong><small>${esc(item.cargo)} · Não cumpriu a meta semanal</small></span></div><label><span>Link do print comprobatório *</span><input class="warning-attachment" type="url" value="${esc(item.attachment)}" placeholder="https://i.imgur.com/exemplo.png" ${complete?'readonly':''}></label><div class="send-state"><i class="ti ${complete?'ti-circle-check':'ti-clock'}"></i><span>${esc(warningStateText(item))}</span></div><div class="warning-actions"><button class="secondary-button preview-warning" type="button" ${complete?'disabled':''}><i class="ti ti-eye"></i> Revisar envio</button></div></article>`;
    }).join('');
    updateWarningCounts();
  }

  function updateWarningCounts() {
    const pending = state.warnings.filter(item => !(item.topicSent && item.privateSent)).length;
    $('warning-nav-count').textContent = pending; $('warning-hero-count').textContent = `${pending} pendência${pending===1?'':'s'}`;
    $('summary-advertencias').textContent = pending ? `${pending} aguardando revisão` : 'Nenhuma pendência';
    $('review-warnings').disabled = pending === 0 || !sourcesReady();
    document.querySelectorAll('.preview-warning').forEach(button => { button.disabled = button.closest('.warning-card-item').classList.contains('complete') || !sourcesReady(); });
  }

  function updateSummaries() {
    Object.keys(ROLE_CONFIG).forEach(role => {
      const rows = state.results[role], irregular = rows.filter(row => row.status === 'IRREGULAR').length;
      $(`summary-${role}`).textContent = rows.length ? `${rows.length} membros · ${irregular} irregular${irregular===1?'':'es'}` : 'Aguardando dados';
    });
  }

  function validUrl(value) { try { const url = new URL(clean(value)); return ['http:','https:'].includes(url.protocol) ? url.href : ''; } catch (_) { return ''; } }

  function postingDate() { return new Intl.DateTimeFormat('pt-BR',{ timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric' }).format(new Date()); }

  function warningPeriod() {
    const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    const format = value => {
      const date = parseDate(value);
      return date ? `${String(date.getDate()).padStart(2,'0')} ${months[date.getMonth()]} ${date.getFullYear()}` : '';
    };
    const start = format($('period-start').value), end = format($('period-end').value);
    return start && end ? `${start} a ${end}` : start || end || 'período analisado';
  }

  function negativeMedals(cargo) {
    if (normalize(cargo).includes('GRADUADOR')) return 25;
    return 10;
  }

  function warningTopicBBCode(item) {
    return `[font=Poppins][size=18][center][color=#560c7e][b]ADVERTÊNCIA INTERNA[/b][/color][/center][/size]\n\n[justify][b]Cargo e nick do(a) advertido(a):[/b] ${item.cargo} ${item.nick}\n[b]Motivo(s):[/b] Não cumprimento da meta semanal como ${item.cargo}\n[b]Data:[/b] ${postingDate()}\n[b]Permissão:[/b] Conselho da Contabilidade\n[/justify][/font]`;
  }

  function warningPrivateBBCode(item) {
    return `[font=Poppins]<div style="border:1.5rem solid #821F88;border-radius:8px;font-family:Poppins;">[table][tr][td][center][img]https://i.imgur.com/hU7bn8R.gif[/img][/center]\n[table style="color: rgb(0, 0, 0);border-radius:10px; overflow:hidden; border-color: rgb(0, 0, 0);" bgcolor="#821F88" border="1"][tr][td][center][img]https://1.bp.blogspot.com/-B9E3PHlTarQ/WKKCvnOjK_I/AAAAAAAA000/7zCNpKFgyhI8SXCbJsXUIoQalokpydSJwCPcB/s1600/BR889.gif[/img][/center][size=20][font=Poppins][color=white][b]CARTA DE ADVERTÊNCIA INTERNA[/b][/color][/font][/size][/td][/tr][/table]<div style="padding:1.5%;border:1px solid #bdbdbd;border-radius:8px;">[justify]Saudações, [b]${item.nick}[/b].\n\nInforma-se que você [b]recebeu uma advertência interna, resultando na penalidade de ${negativeMedals(item.cargo)} medalhas negativas[/b] pelo seguinte motivo:\n\n[b]Não cumprimento da meta semanal no período ${warningPeriod()}[/b]\n\n[color=#821F88][b]COMENTÁRIOS:[/b][/color] Não cumprimento da meta semanal como ${item.cargo}.\n[color=#821F88][b]ANEXOS:[/b][/color] ${item.attachment}\n\nLeia as documentações que regem a companhia [url=https://sites.google.com/view/nexusprof/documenta%C3%A7%C3%B5es?authuser=3]clicando aqui[/url] e procure manter-se atento para evitar mais punições. Caso queira recorrer da punição recebida, procure a Liderança apresentando argumentos factuais e plausíveis.[/justify]</div>[/td][/tr][/table]</div>[/font]\n[font=Poppins][center]Atentamente,\n[img]https://i.imgur.com/1kZvQHs.png[/img][/center][/font]`;
  }

  function captureAttachments() {
    document.querySelectorAll('[data-warning-id]').forEach(card => {
      const item = state.warnings.find(entry => entry.id === card.dataset.warningId);
      if (item && !(item.topicSent && item.privateSent)) { item.attachment = clean(card.querySelector('.warning-attachment').value); saveWarningState(item); }
    });
  }

  function openReview(ids) {
    if (!sourcesReady()) { toast('Confira as fontes em Configurações antes de revisar advertências.', 'warning'); navigate('configuracoes'); return; }
    captureAttachments();
    const items = state.warnings.filter(item => ids.includes(item.id) && !(item.topicSent && item.privateSent));
    if (!items.length) { toast('Não há advertências pendentes nessa seleção.', 'warning'); return; }
    const invalid = items.find(item => !validUrl(item.attachment));
    if (invalid) { toast(`Informe um link de print válido para ${invalid.nick}.`, 'warning'); return; }
    state.reviewIds = items.map(item => item.id);
    $('review-list').innerHTML = items.map(item => `<article class="review-item"><header><h3>${esc(item.nick)}</h3><span>${esc(item.cargo)}</span></header><details><summary>Ver postagem do tópico</summary><pre>${esc(warningTopicBBCode(item))}</pre></details><details><summary>Ver mensagem privada</summary><pre>${esc(warningPrivateBBCode(item))}</pre></details></article>`).join('');
    $('review-dialog').showModal();
  }

  async function forumSubmit(path, data) {
    if (!/(^|\.)policiarcc\.com$/i.test(location.hostname)) throw new Error('Esta ferramenta realiza envios somente quando aberta dentro do fórum Polícia RCC.');
    const body = new URLSearchParams(); Object.entries(data).forEach(([name,value]) => body.append(name,clean(value)));
    const response = await fetch(path,{ method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:body.toString(),redirect:'follow' });
    if (!response.ok) throw new Error(`O fórum recusou ${path} (HTTP ${response.status}).`);
    return response;
  }

  async function sendWarning(item) {
    if (!item.topicSent) {
      await forumSubmit('/post',{ t:CONFIG.warningTopicId,message:warningTopicBBCode(item),mode:'reply',post:'Enviar' });
      item.topicSent = true; saveWarningState(item); renderWarnings();
      await sleep(900);
    }
    if (!item.privateSent) {
      await forumSubmit('/privmsg',{ folder:'inbox',mode:'post',post:'1','username[]':item.nick,subject:CONFIG.warningSubject,message:warningPrivateBBCode(item) });
      item.privateSent = true; saveWarningState(item); renderWarnings();
    }
  }

  async function sendReviewedWarnings() {
    if (state.posting) return;
    if (!sourcesReady()) { $('review-dialog').close(); toast('A conferência das fontes precisa ser refeita antes do envio.', 'warning'); return; }
    const items = state.reviewIds.map(id => state.warnings.find(item => item.id === id)).filter(Boolean);
    if (!items.length) return;
    state.posting = true; const button = $('send-warnings'); setBusy(button,true,'Enviando…');
    try {
      for (let index=0; index<items.length; index++) {
        const item = items[index]; toast(`Enviando advertência de ${item.nick}…`, 'info');
        await sendWarning(item);
        if (index < items.length-1) await sleep(CONFIG.postIntervalMs);
      }
      $('review-dialog').close();
      toast('Todas as advertências selecionadas foram enviadas ao tópico e por MP.', 'success');
    } catch (error) {
      toast(`${error.message} O progresso concluído foi salvo; tente novamente para continuar do ponto pendente.`, 'error');
    } finally { state.posting=false; setBusy(button,false); renderWarnings(); }
  }

  function bind() {
    document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click',() => navigate(button.dataset.view)));
    $('menu-button').onclick = () => $('sidebar').classList.toggle('open'); $('sidebar-overlay').onclick = () => $('sidebar').classList.remove('open');
    $('theme-button').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark',true);
    $('requirements-browser-button').onclick = () => { browserLimit = 50; renderRequirementsBrowser(); $('requirements-browser-dialog').showModal(); };
    ['requirements-browser-search','requirements-browser-type','requirements-browser-from','requirements-browser-to'].forEach(id => $(id).addEventListener(id === 'requirements-browser-type' || id.endsWith('-from') || id.endsWith('-to') ? 'change' : 'input', () => { browserLimit = 50; renderRequirementsBrowser(); }));
    $('requirements-browser-more').onclick = () => { browserLimit += 50; renderRequirementsBrowser(); };
    $('sync-nexus').onclick = () => { void initializeSources(true); };
    document.querySelectorAll('.process-role').forEach(button => button.onclick = () => processRole(button.dataset.role));
    document.querySelectorAll('.copy-table').forEach(button => button.onclick = () => copyRole(button.dataset.role));
    document.querySelectorAll('.publish-highlights').forEach(button => button.onclick = openHighlightsReview);
    document.querySelectorAll('.role-input').forEach(input => input.addEventListener('input',() => {
      const role = input.dataset.role;
      state.raw[role]=input.value; state.confirmedTransfers.delete(role);
      state.results[role] = []; renderRole(role); rebuildWarnings(); updateSummaries();
      updateNicknameNotice(role); persist();
    }));
    $('confirm-nickname-transfer').onclick = () => {
      const pending = state.pendingTransfer;
      if (!pending || !sourcesReady()) { $('nickname-transfer-dialog').close(); return; }
      const role = pending.role, raw = $(`view-${role}`).querySelector('.role-input').value;
      const transfers = transfersForRows(parseRoleRows(role,raw));
      if (transferSignature(role,raw,transfers) !== pending.signature) { $('nickname-transfer-dialog').close(); toast('A listagem mudou. Confira a transferência novamente.', 'warning'); return; }
      state.confirmedTransfers.set(role,pending.signature);
      state.pendingTransfer = null;
      $('nickname-transfer-dialog').close();
      processRole(role);
    };
    ['period-start','period-end'].forEach(id => $(id).addEventListener('change',() => {
      Object.keys(ROLE_CONFIG).forEach(role => { state.results[role] = []; renderRole(role); });
      persist(); rebuildWarnings(); updateSummaries(); void initializeSources();
    }));
    $('sync-requirements').onclick = () => { void initializeSources(true); };
    $('requirements-manual').onchange = event => {
      const period = historyPeriod();
      state.requirements.manualKey = event.target.checked && period ? period.key : '';
      updateSourceControls();
      if (sourcesReady()) Object.keys(ROLE_CONFIG).forEach(role => { if (clean(state.raw[role])) processRole(role, { quiet:true }); });
    };
    $('warning-grid').addEventListener('input', event => { if (event.target.classList.contains('warning-attachment')) captureAttachments(); });
    $('warning-grid').addEventListener('click', event => { const button=event.target.closest('.preview-warning'); if (!button) return; const card=button.closest('[data-warning-id]'); openReview([card.dataset.warningId]); });
    $('review-warnings').onclick = () => openReview(state.warnings.filter(item => !(item.topicSent&&item.privateSent)).map(item => item.id));
    $('send-warnings').onclick = sendReviewedWarnings;
    $('send-highlights').onclick = sendWeeklyHighlights;
    document.querySelectorAll('[data-close]').forEach(button => button.onclick = () => { if (!state.posting && !state.highlightPosting) $(button.dataset.close).close(); });
    document.querySelectorAll('.dialog').forEach(dialog => dialog.addEventListener('click',event => { if (event.target===dialog && !state.posting && !state.highlightPosting) dialog.close(); }));
  }

  function init() {
    localStorage.removeItem(CONFIG.storageKey);
    localStorage.removeItem(CONFIG.sendStorageKey);
    loadPersisted(); defaultPeriod(); buildSettingsView(); buildRoleViews(); bind();
    setTheme(localStorage.getItem(CONFIG.themeKey) === 'light' ? 'light' : 'dark');
    Object.keys(ROLE_CONFIG).forEach(role => { state.results[role] = []; renderRole(role); }); rebuildWarnings(); updateSummaries(); updateSourceControls();
    navigate(location.hash.slice(1) || 'inicio');
    void initializeSources();
  }

  init();
})();
