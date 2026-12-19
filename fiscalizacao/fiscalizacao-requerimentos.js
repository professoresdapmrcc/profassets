(function (root) {
  'use strict';
  const TOPICO = 32243;
  const BACKUP_URL = 'https://script.google.com/macros/s/AKfycbzzEUQN5twPDbTAbUQA27ysVi-PAwbgoQe1w8BQwY2f8_jzlhI2NPvYpETkYgfe5qdl/exec';
  let promise;
  let data;
  const $ = id => typeof document === 'undefined' ? null : document.getElementById(id);

  function status(text, phase) {
    const element = document.getElementById('fc-requirements-state');
    if (!element) return;
    element.textContent = text;
    element.dataset.state = phase;
  }

  function visibleEvents() {
    if (!data) return [];
    const query = $('fc-requirements-search')?.value.trim().toLocaleLowerCase('pt-BR') || '';
    const type = $('fc-requirements-type')?.value || '';
    return data.events.filter(event => (!type || event.tipo === type) && (!query || [event.nick, event.nickAntigo, event.nickNovo].some(value => String(value || '').toLocaleLowerCase('pt-BR').includes(query))));
  }

  function render() {
    const list = $('fc-requirements-list');
    if (!list) return;
    const events = visibleEvents();
    $('fc-requirements-results').textContent = `${events.length} registro${events.length === 1 ? '' : 's'} exibido${events.length === 1 ? '' : 's'}`;
    list.replaceChildren();
    if (!events.length) { const empty = document.createElement('p'); empty.className = 'fc-requirements-empty'; empty.textContent = data ? 'Nenhum requerimento corresponde aos filtros.' : 'A leitura ainda não terminou.'; list.append(empty); return; }
    for (const event of events) {
      const row = document.createElement('a');
      row.className = 'fc-requirements-row';
      row.href = event.url || `https://www.policiarcc.com/t${TOPICO}-`;
      row.target = '_blank'; row.rel = 'noopener noreferrer';
      const name = document.createElement('strong'); name.textContent = event.nick;
      const details = document.createElement('span'); details.textContent = `${data.nucleo.NOME_TIPO[event.tipo] || event.tipo} · ${data.nucleo.fmtDia(event.dia)}`;
      const arrow = document.createElement('span'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗';
      row.append(name, details, arrow); list.append(row);
    }
  }

  function publish() {
    const open = $('fc-open-requirements');
    if (open) { open.innerHTML = 'Ver registros <span id="fc-requirements-count"></span>'; open.disabled = false; }
    const count = $('fc-requirements-count');
    if (count) count.textContent = String(data.events.length);
    const download = $('fc-download-requirements');
    if (download) download.disabled = !data.events.length;
    const range = $('fc-requirements-range');
    if (range) range.textContent = `Tópico consultado: ${data.range}. ${data.scanned} mensagens examinadas. ${data.backupNote}${data.partial ? ` O tópico só forneceu dados desde ${data.firstAvailable || 'data incerta'}; confira a cobertura anterior.` : ''}`;
    const select = $('fc-requirements-type');
    if (select) {
      select.replaceChildren(new Option('Todos os tipos', ''));
      for (const type of [...new Set(data.events.map(event => event.tipo))].sort()) select.add(new Option(data.nucleo.NOME_TIPO[type] || type, type));
    }
    render();
  }

  function downloadCsv() {
    if (!data) return;
    const escape = value => {
      const text = String(value ?? '');
      return `"${(/^[\s]*[=+\-@]/.test(text) ? "'" : '') + text.replaceAll('"', '""')}"`;
    };
    const rows = [['Data', 'Tipo', 'Nickname', 'Cargo', 'Link'], ...visibleEvents().map(event => [data.nucleo.fmtDia(event.dia), data.nucleo.NOME_TIPO[event.tipo] || event.tipo, event.nick, event.cargo || event.cargoNovo || '', event.url || ''])];
    const blob = new Blob(['\ufeff' + rows.map(row => row.map(escape).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'requerimentos-fiscalizacao.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('fc-open-requirements')?.addEventListener('click', () => { if (!data) { ler().catch(() => {}); return; } render(); $('fc-requirements-dialog').showModal(); });
  $('fc-close-requirements')?.addEventListener('click', () => $('fc-requirements-dialog').close());
  $('fc-requirements-dialog')?.addEventListener('click', event => { if (event.target === $('fc-requirements-dialog')) event.target.close(); });
  $('fc-requirements-search')?.addEventListener('input', render);
  $('fc-requirements-type')?.addEventListener('change', render);
  $('fc-download-requirements')?.addEventListener('click', downloadCsv);

  function localDay(nucleo, date) {
    return nucleo.dia(date.getFullYear(), date.getMonth(), date.getDate());
  }

  async function lerBackup() {
    const response = await fetch(`${BACKUP_URL}?action=GET_REQUIREMENTS`, { cache: 'no-store' });
    if (!response.ok) throw new Error('A planilha não respondeu.');
    const payload = await response.json();
    if (!payload.success || !Array.isArray(payload.eventos)) throw new Error(payload.message || 'A ação GET_REQUIREMENTS ainda não está publicada.');
    return payload.eventos.filter(event => event && typeof event.id === 'string' && Number.isInteger(event.dia));
  }

  async function salvarBackup(eventos, anteriores) {
    const pendentes = eventos.filter(event => Number.isInteger(event.dia)
      && JSON.stringify(anteriores.get(event.id)) !== JSON.stringify(event));
    for (let i = 0; i < pendentes.length; i += 100) {
      const lote = pendentes.slice(i, i + 100).map(event => ({
        id: event.id, post: String(event.post), dia: event.dia, tipo: event.tipo, json: JSON.stringify(event)
      }));
      await fetch(BACKUP_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'SAVE_REQUIREMENTS', eventos: lote }) });
    }
    if (pendentes.length) {
      const confirmados = new Map((await lerBackup()).map(event => [event.id, event]));
      const faltando = pendentes.find(event => JSON.stringify(confirmados.get(event.id)) !== JSON.stringify(event));
      if (faltando) throw new Error('A planilha não confirmou todos os requerimentos.');
    }
    return pendentes.length;
  }

  async function ler() {
    if (data) return data;
    if (promise) return promise;
    status('Lendo o histórico salvo de requerimentos…', 'loading');
    promise = (async () => {
      const source = root.ContabilidadeRequerimentos;
      if (!source) throw new Error('Leitor de requerimentos indisponível.');
      let historico = [];
      let falhaBackup = '';
      try { historico = await lerBackup(); }
      catch (error) { falhaBackup = error.message; }
      const today = new Date();
      const first = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      const start = localDay(source.nucleo, first);
      const end = localDay(source.nucleo, today);
      status('Histórico consultado. Lendo o tópico dos meses recentes…', 'loading');
      source.forum.esquecer();
      let falhaTopico = '';
      let result;
      try {
        result = await source.forum.mensagensEntre(TOPICO, start, end, progress => {
          status(progress.fase === 'busca'
            ? `Localizando o período no tópico: ${progress.consultadas} página${progress.consultadas === 1 ? '' : 's'} consultada${progress.consultadas === 1 ? '' : 's'}…`
            : `Lendo páginas do tópico: ${progress.lidas} página${progress.lidas === 1 ? '' : 's'} carregada${progress.lidas === 1 ? '' : 's'}…`, 'loading');
        });
      } catch (error) {
        falhaTopico = error.message;
        result = { mensagens: [], inicioTopico: null, semData: 0 };
      }
      if (!result.mensagens.length && !historico.length) throw new Error(falhaTopico || 'Nenhuma mensagem foi lida do tópico 32243.');
      const recentes = result.mensagens.flatMap(message => source.nucleo.eventosDaMensagem(message));
      const recentesBrutos = recentes.map(event => JSON.parse(JSON.stringify(event)));
      const anteriores = new Map(historico.map(event => [event.id, event]));
      const todos = new Map(anteriores);
      recentes.forEach(event => todos.set(event.id, event));
      const events = [...todos.values()];
      source.nucleo.marcarCancelamentos(events);
      source.nucleo.movimentos(events);
      let novos = 0;
      if (!falhaBackup) {
        status('Conferindo a gravação dos novos requerimentos na planilha…', 'loading');
        try { novos = await salvarBackup(recentesBrutos, anteriores); }
        catch (error) { falhaBackup = error.message; }
      }
      const diasPreservados = [...historico, ...recentesBrutos].filter(event => Number.isInteger(event.dia)).map(event => event.dia);
      const cobertura = diasPreservados.length ? source.nucleo.fmtDia(diasPreservados.reduce((menor, dia) => Math.min(menor, dia), Infinity)) : 'data incerta';
      const backupNote = falhaBackup
        ? `Backup não confirmado (${falhaBackup}). Confira licenças antigas antes de qualquer medida.`
        : `${historico.length + recentesBrutos.filter(event => Number.isInteger(event.dia) && !anteriores.has(event.id)).length} eventos preservados na planilha desde ${cobertura}; ${novos} novo${novos === 1 ? '' : 's'} ou atualizado${novos === 1 ? '' : 's'} nesta leitura.`;
      const topicNote = falhaTopico ? ` Tópico indisponível (${falhaTopico}); dados recentes podem estar ausentes.` : '';
      data = {
        nucleo: source.nucleo,
        events: events.filter(e => e.chave && e.dia != null && e.dia <= end && !e.cancelado && !e.riscado && e.situacao !== 'repetido'),
        scanned: result.mensagens.length,
        range: `${source.nucleo.fmtDia(start)} a ${source.nucleo.fmtDia(end)}`,
        backupNote: backupNote + topicNote,
        backupConfirmed: !falhaBackup,
        topicAvailable: !falhaTopico,
        partial: Boolean(falhaTopico) || (result.mensagens.length > 0 &&
          (result.inicioTopico == null || result.inicioTopico > start || result.semData > 0)),
        firstAvailable: result.inicioTopico == null ? '' : source.nucleo.fmtDia(result.inicioTopico)
      };
      publish();
      status(`${data.scanned} mensage${data.scanned === 1 ? 'm examinada' : 'ns examinadas'} · ${data.events.length} requerimento${data.events.length === 1 ? '' : 's'} encontrado${data.events.length === 1 ? '' : 's'}. ${data.backupNote}`, falhaBackup || data.partial ? 'partial' : 'ready');
      return data;
    })().catch(error => {
      promise = null;
      status('Falha na leitura dos requerimentos: ' + error.message, 'error');
      const open = $('fc-open-requirements');
      if (open) { open.disabled = false; open.textContent = 'Tentar novamente'; }
      throw error;
    });
    return promise;
  }

  function atualizar() {
    data = null;
    promise = null;
    return ler();
  }

  function passagemAtual(source, nick) {
    const { nucleo, events } = source;
    const raiz = nucleo.apelidos(events);
    const key = raiz(nucleo.chaveNick(nick));
    const history = events.filter(event => event.chave && raiz(event.chave) === key)
      .sort((a, b) => a.dia - b.dia || Number(a.post || 0) - Number(b.post || 0));
    const movements = history.filter(event => (event.grupo === 'entrada' || event.grupo === 'saida') && event.situacao === 'conta');
    const lastMovement = movements.at(-1);
    return { key, raiz, events: lastMovement?.grupo === 'entrada' ? history.slice(history.indexOf(lastMovement)) : history };
  }

  function licencaAtiva(source, nick) {
    const { nucleo } = source;
    const { key, raiz, events } = passagemAtual(source, nick);
    const related = events.filter(e => e.grupo === 'licenca' && raiz(e.chave) === key);
    if (!related.length) return null;
    const intervals = nucleo.licencasDe(events, raiz).get(key)?.intervalos || [];
    const today = localDay(nucleo, new Date());
    return intervals.some(i => today >= i.ini && today < i.fim);
  }

  function fimUltimaLicenca(source, nick) {
    const { nucleo } = source;
    const { key, raiz, events } = passagemAtual(source, nick);
    const intervalos = nucleo.licencasDe(events, raiz).get(key)?.intervalos || [];
    const ultima = intervalos.at(-1);
    return ultima && !ultima.semInicio && Number.isInteger(ultima.fim) ? ultima.fim : null;
  }

  function diasOfflineAposLicenca(ultimoAcesso, fimLicencaDia, agora = new Date()) {
    const diasDesdeAcesso = Math.floor((agora - new Date(ultimoAcesso)) / 864e5);
    const diaAtual = Math.round(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()) / 864e5);
    return Number.isInteger(fimLicencaDia) && fimLicencaDia <= diaAtual
      ? Math.min(diasDesdeAcesso, diaAtual - fimLicencaDia)
      : diasDesdeAcesso;
  }

  function cargoCompativel(nucleo, cargoPlanilha, cargoRequerimento) {
    const planilha = nucleo.norm(cargoPlanilha);
    const requerimento = nucleo.norm(cargoRequerimento);
    if (planilha === requerimento) return true;
    // A área do conselho é um complemento do cargo, não uma graduação diferente.
    return /^conselheiro\(a\) d(?:a|as|o|os)\s+/.test(planilha) && requerimento === 'conselheiro(a)';
  }

  function chaveTransferencia(nucleo, event) {
    return `${nucleo.chaveNick(event.nickAntigo)}>${nucleo.chaveNick(event.nickNovo)}`;
  }

  async function classificarTransferenciasForum(source, oficiais, nicksForum, consultarId) {
    const { nucleo, events } = source;
    const atuais = new Set(oficiais.map(m => nucleo.chaveNick(m.nick)));
    const noForum = new Set(nicksForum.map(nucleo.chaveNick));
    const raiz = nucleo.apelidos(events);
    const raizesAtuais = new Set([...atuais].map(raiz));
    const cache = new Map();
    const id = nick => {
      const key = nucleo.chaveNick(nick);
      if (!cache.has(key)) cache.set(key, Promise.resolve().then(() => consultarId(nick)).catch(() => null));
      return cache.get(key);
    };
    const transferencias = events.filter(e => e.tipo === 'transferencia' && e.nickAntigo && e.nickNovo
      && noForum.has(nucleo.chaveNick(e.nickAntigo))
      && !atuais.has(nucleo.chaveNick(e.nickAntigo))
      && raizesAtuais.has(raiz(nucleo.chaveNick(e.nickNovo))));
    return (await Promise.all(transferencias.map(async event => {
      const [antigoId, novoId] = await Promise.all([id(event.nickAntigo), id(event.nickNovo)]);
      return { event, chave: chaveTransferencia(nucleo, event), situacao: antigoId && novoId
        ? antigoId === novoId ? 'mesma' : 'outra'
        : 'incerta', consulta: antigoId && novoId ? 'completa' : antigoId ? 'novo-indisponivel' : novoId ? 'antigo-indisponivel' : 'indisponivel' };
    })));
  }

  function resolverNickForum(source, oficiais, transferenciasConfirmadas = new Set()) {
    const { nucleo, events } = source;
    const raiz = nucleo.apelidos(events.filter(e => e.tipo !== 'transferencia' || transferenciasConfirmadas.has(chaveTransferencia(nucleo, e))));
    const atuais = new Set(oficiais.map(m => nucleo.chaveNick(m.nick)));
    const porRaiz = new Map();
    const ambiguos = new Set();
    for (const atual of atuais) {
      const key = raiz(atual);
      if (porRaiz.has(key) && porRaiz.get(key) !== atual) ambiguos.add(key);
      else porRaiz.set(key, atual);
    }
    return nick => {
      const key = nucleo.chaveNick(nick);
      if (atuais.has(key)) return key;
      const root = raiz(key);
      return ambiguos.has(root) ? key : porRaiz.get(root) || key;
    };
  }

  function entradaRecente(source, nick, janelaDias = 7) {
    const { nucleo, events } = source;
    const raiz = nucleo.apelidos(events);
    const chave = raiz(nucleo.chaveNick(nick));
    const hoje = nucleo.hoje();
    const movimentos = events.filter(e => (e.grupo === 'entrada' || e.grupo === 'saida')
      && e.chave && raiz(e.chave) === chave && e.dia != null
      && !e.cancelado && !e.riscado && e.situacao !== 'repetido' && e.situacao !== 'cancelado');
    movimentos.sort((a, b) => a.dia - b.dia || Number(a.post || 0) - Number(b.post || 0));
    const ultimo = movimentos.at(-1);
    return ultimo?.grupo === 'entrada' && hoje - ultimo.dia >= 0 && hoje - ultimo.dia <= janelaDias ? ultimo : null;
  }

  function conciliar(source, { oficiais, system, inativos, graduacao, offline, perfisIrregulares }) {
    const { nucleo, events } = source;
    const rootNick = nucleo.apelidos(events);
    const key = nick => rootNick(nucleo.chaveNick(nick));
    const today = localDay(nucleo, new Date());
    const byRoot = new Map();
    for (const event of events) {
      const k = key(event.nick);
      if (!byRoot.has(k)) byRoot.set(k, []);
      byRoot.get(k).push(event);
    }
    for (const list of byRoot.values()) list.sort((a, b) => a.dia - b.dia || String(a.post).localeCompare(String(b.post), undefined, { numeric: true }));
    const systemByRoot = new Map();
    for (const nick of system) systemByRoot.set(key(nick), nick);
    const blocked = new Set();
    const aliases = new Set();
    const reviews = [];
    const review = (member, message, event) => {
      blocked.add(nucleo.chaveNick(member.nick));
      reviews.push({ nick: member.nick, cargo: member.cargo, motivo: message, url: event?.url || '' });
    };

    if (source.backupConfirmed === false || source.topicAvailable === false) {
      for (const member of offline) review(member, 'Histórico de licenças incompleto: backup ou tópico indisponível. Confira os requerimentos antes de contar os dias offline.', null);
    }

    for (const member of oficiais) {
      const k = key(member.nick);
      const history = byRoot.get(k) || [];
      const movements = history.filter(e => (e.grupo === 'entrada' || e.grupo === 'saida') && e.situacao === 'conta');
      const lastMovement = movements.at(-1);
      // Uma nova entrada inicia outra passagem pela companhia. Cargo, licença e
      // transferência da passagem anterior não descrevem o membro atual.
      const currentHistory = lastMovement?.grupo === 'entrada'
        ? history.slice(history.indexOf(lastMovement)) : history;
      const transfer = currentHistory.filter(e => e.tipo === 'transferencia' && e.nickAntigo && e.nickNovo).at(-1);
      const systemNick = systemByRoot.get(k);
      const cargoChange = currentHistory.filter(e => e.tipo === 'mudanca' && e.cargoNovo).at(-1);
      const license = (nucleo.licencasDe(currentHistory, rootNick).get(k)?.intervalos || []).at(-1);
      const oldNick = transfer && nucleo.chaveNick(member.nick) === nucleo.chaveNick(transfer.nickAntigo);

      if (oldNick) {
        aliases.add(nucleo.chaveNick(member.nick));
        aliases.add(nucleo.chaveNick(transfer.nickNovo));
        review(member, `A planilha usa ${member.nick}, mas o requerimento informa a troca para ${transfer.nickNovo}.`, transfer);
      } else if (systemNick && nucleo.chaveNick(systemNick) !== nucleo.chaveNick(member.nick)) {
        aliases.add(nucleo.chaveNick(member.nick));
        aliases.add(nucleo.chaveNick(systemNick));
        review(member, `Nick divergente: planilha ${member.nick}; System ${systemNick}.`, transfer);
      }
      if (lastMovement?.grupo === 'saida') review(member, `Saída já registrada em ${nucleo.fmtDia(lastMovement.dia)}; confira a planilha antes de agir.`, lastMovement);
      else if (lastMovement?.grupo === 'entrada' && !systemNick && today - lastMovement.dia <= 7) review(member, `Entrada recente em ${nucleo.fmtDia(lastMovement.dia)}; confira a sincronização com o System.`, lastMovement);
      if (cargoChange && !cargoCompativel(nucleo, member.cargo, cargoChange.cargoNovo)) review(member, `Cargo divergente: planilha ${member.cargo}; requerimento ${cargoChange.cargoNovo}.`, cargoChange);
      if (member.estaLicenciado && !license) review(member, 'A planilha marca licença, mas o requerimento não foi localizado no período lido. Confira manualmente.', null);
      if (member.estaLicenciado && (license?.retorno || license?.retornoTarde)) review(member, 'Há retorno registrado, mas a planilha ainda marca licença. Atualize a planilha antes de agir.', license.retorno || license.retornoTarde);

      if (license && today >= license.ini && today < license.fim) blocked.add(nucleo.chaveNick(member.nick));
    }
    const available = list => list.filter(member => !blocked.has(nucleo.chaveNick(member.nick)));
    return {
      inativos: available(inativos), graduacao: available(graduacao), offline: available(offline),
      perfisIrregulares: available(perfisIrregulares), reviews, aliases
    };
  }

  root.FiscalRequerimentos = { ler, atualizar, conciliar, licencaAtiva, fimUltimaLicenca, diasOfflineAposLicenca, resolverNickForum, classificarTransferenciasForum, entradaRecente };
  if (typeof module === 'object' && module.exports) module.exports = { conciliar, licencaAtiva, fimUltimaLicenca, diasOfflineAposLicenca, resolverNickForum, classificarTransferenciasForum, entradaRecente };
})(typeof window === 'undefined' ? globalThis : window);
