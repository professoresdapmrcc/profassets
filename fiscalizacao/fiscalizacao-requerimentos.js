(function (root) {
  'use strict';
  const TOPICO = 32243;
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
    if (range) range.textContent = `Período consultado: ${data.range}. ${data.scanned} mensagens examinadas.${data.partial ? ` Dados disponíveis desde ${data.firstAvailable || 'data incerta'}; confira os anteriores manualmente.` : ''}`;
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

  async function ler() {
    if (data) return data;
    if (promise) return promise;
    status('Abrindo o tópico e localizando os meses recentes…', 'loading');
    promise = (async () => {
      const source = root.ContabilidadeRequerimentos;
      if (!source) throw new Error('Leitor de requerimentos indisponível.');
      const today = new Date();
      const first = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      const start = localDay(source.nucleo, first);
      const end = localDay(source.nucleo, today);
      source.forum.esquecer();
      const result = await source.forum.mensagensEntre(TOPICO, start, end, progress => {
        status(progress.fase === 'busca'
          ? `Localizando o período no tópico: ${progress.consultadas} página${progress.consultadas === 1 ? '' : 's'} consultada${progress.consultadas === 1 ? '' : 's'}…`
          : `Lendo páginas do tópico: ${progress.lidas} página${progress.lidas === 1 ? '' : 's'} carregada${progress.lidas === 1 ? '' : 's'}…`, 'loading');
      });
      if (!result.mensagens.length) throw new Error('Nenhuma mensagem foi lida do tópico 32243.');
      const events = result.mensagens.flatMap(message => source.nucleo.eventosDaMensagem(message));
      source.nucleo.marcarCancelamentos(events);
      source.nucleo.movimentos(events);
      data = {
        nucleo: source.nucleo,
        events: events.filter(e => e.chave && e.dia != null && e.dia <= end && !e.cancelado && !e.riscado && e.situacao !== 'repetido'),
        scanned: result.mensagens.length,
        range: `${source.nucleo.fmtDia(start)} a ${source.nucleo.fmtDia(end)}`,
        partial: result.inicioTopico == null || result.inicioTopico > start || result.semData > 0,
        firstAvailable: result.inicioTopico == null ? '' : source.nucleo.fmtDia(result.inicioTopico)
      };
      publish();
      status(`${data.scanned} mensage${data.scanned === 1 ? 'm examinada' : 'ns examinadas'} · ${data.events.length} requerimento${data.events.length === 1 ? '' : 's'} encontrado${data.events.length === 1 ? '' : 's'}${data.partial ? ` · dados desde ${data.firstAvailable || 'data incerta'}` : ''}.`, data.partial ? 'partial' : 'ready');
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

  function licencaAtiva(source, nick) {
    const { nucleo, events } = source;
    const raiz = nucleo.apelidos(events);
    const key = raiz(nucleo.chaveNick(nick));
    const related = events.filter(e => e.grupo === 'licenca' && raiz(e.chave) === key);
    if (!related.length) return null;
    const intervals = nucleo.licencasDe(events, raiz).get(key)?.intervalos || [];
    const today = localDay(nucleo, new Date());
    return intervals.some(i => today >= i.ini && today < i.fim);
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
    const licenses = nucleo.licencasDe(events, rootNick);
    const blocked = new Set();
    const aliases = new Set();
    const reviews = [];
    const expired = [];
    const review = (member, message, event) => {
      blocked.add(nucleo.chaveNick(member.nick));
      reviews.push({ nick: member.nick, cargo: member.cargo, motivo: message, url: event?.url || '' });
    };

    for (const member of oficiais) {
      const k = key(member.nick);
      const history = byRoot.get(k) || [];
      const movements = history.filter(e => (e.grupo === 'entrada' || e.grupo === 'saida') && e.situacao === 'conta');
      const lastMovement = movements.at(-1);
      const transfer = history.filter(e => e.tipo === 'transferencia' && e.nickAntigo && e.nickNovo).at(-1);
      const systemNick = systemByRoot.get(k);
      const cargoChange = history.filter(e => e.tipo === 'mudanca' && e.cargoNovo).at(-1);
      const license = (licenses.get(k)?.intervalos || []).at(-1);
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
      if (cargoChange && nucleo.norm(cargoChange.cargoNovo) !== nucleo.norm(member.cargo)) review(member, `Cargo divergente: planilha ${member.cargo}; requerimento ${cargoChange.cargoNovo}.`, cargoChange);
      if (member.estaLicenciado && !license) review(member, 'A planilha marca licença, mas o requerimento não foi localizado no período lido. Confira manualmente.', null);
      if (member.estaLicenciado && (license?.retorno || license?.retornoTarde)) review(member, 'Há retorno registrado, mas a planilha ainda marca licença. Atualize a planilha antes de agir.', license.retorno || license.retornoTarde);

      if (!license || license.semInicio || !Number.isInteger(license.fim) || license.retorno || license.retornoTarde) continue;
      if (lastMovement?.grupo === 'saida' && lastMovement.dia >= license.ini) continue;
      const laterPenalty = history.some(e => e.dia >= license.fim && (e.grupo === 'saida' || e.grupo === 'entrada' || e.tipo === 'mudanca'));
      if (laterPenalty) continue;
      // fim é exclusivo: o primeiro dia após a licença é fim; o quinto é fim + 4.
      if (today < license.fim + 4) {
        if (today >= license.ini) blocked.add(nucleo.chaveNick(member.nick));
        continue;
      }
      if (!systemNick) {
        review(member, `Licença encerrada em ${nucleo.fmtDia(license.fim - 1)}, mas o membro não aparece no System. Confira antes de aplicar a medida.`, license.eventos.at(-1));
        continue;
      }
      const role = nucleo.norm(member.cargo).replace(/\([ao]\)/g, '').trim();
      const isProfessor = /^professor(?:a)?$/.test(role);
      const type = isProfessor ? 'expulsao' : 'rebaixamento';
      if (!isProfessor && !/(coordenador|graduador|estagiari|conselheir|lider)/.test(role)) {
        review(member, `Licença encerrada em ${nucleo.fmtDia(license.fim - 1)}, mas o cargo precisa ser confirmado.`, license.eventos.at(-1));
        continue;
      }
      if (blocked.has(nucleo.chaveNick(member.nick))) continue;
      expired.push({ ...member, tipo: type, dias: today - license.fim + 1, fimLicenca: nucleo.fmtDia(license.fim - 1), prazoRetorno: nucleo.fmtDia(license.fim + 4), periodoCofre: `${nucleo.fmtDia(license.fim)} a ${nucleo.fmtDia(license.fim + 4)}`, requerimento: license.eventos[0]?.url || '' });
      blocked.add(nucleo.chaveNick(member.nick));
    }
    const available = list => list.filter(member => !blocked.has(nucleo.chaveNick(member.nick)));
    return {
      inativos: available(inativos), graduacao: available(graduacao), offline: available(offline),
      perfisIrregulares: available(perfisIrregulares), expired, reviews, aliases
    };
  }

  root.FiscalRequerimentos = { ler, atualizar, conciliar, licencaAtiva };
  if (typeof module === 'object' && module.exports) module.exports = { conciliar };
})(typeof window === 'undefined' ? globalThis : window);
