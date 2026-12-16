(function (root) {
  'use strict';
  const TOPICO = 32243;
  let promise;
  let data;

  function status(text, phase) {
    const element = document.getElementById('fc-requirements-state');
    if (!element) return;
    element.textContent = text;
    element.dataset.state = phase;
  }

  function localDay(nucleo, date) {
    return nucleo.dia(date.getFullYear(), date.getMonth(), date.getDate());
  }

  async function ler() {
    if (data) return data;
    if (promise) return promise;
    status('Lendo requerimentos do mês atual e dos dois anteriores…', 'loading');
    promise = (async () => {
      const source = root.ContabilidadeRequerimentos;
      if (!source) throw new Error('Leitor de requerimentos indisponível.');
      const today = new Date();
      const first = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      const start = localDay(source.nucleo, first);
      const end = localDay(source.nucleo, today);
      source.forum.esquecer();
      const result = await source.forum.mensagensEntre(TOPICO, start, end);
      if (!result.mensagens.length) throw new Error('Nenhuma mensagem foi lida do tópico 32243.');
      const events = result.mensagens.flatMap(message => source.nucleo.eventosDaMensagem(message));
      source.nucleo.marcarCancelamentos(events);
      source.nucleo.movimentos(events);
      data = {
        nucleo: source.nucleo,
        events: events.filter(e => e.chave && e.dia != null && e.dia <= end && !e.cancelado && !e.riscado && e.situacao !== 'repetido'),
        scanned: result.mensagens.length,
        partial: result.inicioTopico == null || result.inicioTopico > start || result.semData > 0,
        firstAvailable: result.inicioTopico == null ? '' : source.nucleo.fmtDia(result.inicioTopico)
      };
      status(`${data.scanned} mensagens lidas${data.partial ? ` · dados desde ${data.firstAvailable || 'data incerta'}; confira os anteriores` : ''}.`, data.partial ? 'partial' : 'ready');
      return data;
    })().catch(error => {
      promise = null;
      status('Falha na leitura dos requerimentos: ' + error.message, 'error');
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
