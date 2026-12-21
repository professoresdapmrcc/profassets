(function (root) {
  'use strict';
  const SHEET_ID = '154ToDPq8wakIM9W0LIiM_TExwAjunT696pqq0xmP2I8';
  const SOURCES = [
    { name: 'Relatórios dos Graduadores', gid: 230455547 },
    { name: 'Graduações Passadas', gid: 1153256848 }
  ];

  function key(value) {
    return String(value || '').replace(/[\u200B-\u200D\uFEFF]/g, '').normalize('NFC').trim().toLocaleLowerCase('pt-BR');
  }

  function day(value) {
    const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(value || '').trim());
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1])));
    return date.getUTCFullYear() === Number(match[3]) && date.getUTCMonth() === Number(match[2]) - 1
      && date.getUTCDate() === Number(match[1]) ? Math.floor(date.getTime() / 864e5) : null;
  }

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  }

  function parse(valueRanges) {
    if (!Array.isArray(valueRanges) || valueRanges.length !== SOURCES.length) throw new Error('O relatório oficial não retornou as duas abas necessárias.');
    const records = [];
    valueRanges.forEach((range, sourceIndex) => {
      (range.values || []).forEach((row, index) => {
        const nick = String(row[2] || '').trim();
        const date = day(row[0]) ?? day(row[3]);
        const type = normalize(row[4]);
        const status = normalize(row[5]);
        const level = /^graduacao ii\b/.test(type) ? 2 : /^graduacao i\b/.test(type) ? 1 : 0;
        if (!nick || date == null || !level || !/^aprovad[oa]/.test(status)) return;
        records.push({ nick, date, level, url: `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=${SOURCES[sourceIndex].gid}&range=A${index + 1}:F${index + 1}` });
      });
    });
    return records;
  }

  async function load(fetchFn, apiKey) {
    const metadata = await fetchFn(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?fields=properties.title&key=${encodeURIComponent(apiKey)}`);
    if (!metadata.ok) throw new Error('Não foi possível confirmar o período da planilha oficial.');
    const title = normalize((await metadata.json()).properties?.title);
    const period = /\ba\s+(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s+(\d{4})$/.exec(title);
    const months = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
    const end = period && day(`${period[1]}/${months[period[2]]}/${period[3]}`);
    const now = new Date();
    const today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
    if (end == null || today > end) throw new Error('A planilha oficial não cobre o período atual. Confira a planilha nova antes de punir.');
    const params = new URLSearchParams();
    for (const source of SOURCES) params.append('ranges', `'${source.name}'!A:F`);
    params.set('key', apiKey);
    const response = await fetchFn(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values:batchGet?${params}`);
    if (!response.ok) throw new Error(`Relatórios dos graduadores indisponíveis (${response.status}).`);
    const payload = await response.json();
    const records = parse(payload.valueRanges);
    if (!payload.valueRanges.every(range => range.values?.length)) throw new Error('Uma das abas do relatório oficial está vazia ou indisponível.');
    return records;
  }

  function approval(records, nick, reference, level, resolveNick = key) {
    const date = new Date(reference);
    const referenceDay = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    if (!Number.isFinite(referenceDay)) return null;
    const canonical = key(resolveNick(nick));
    return records.filter(record => record.level === level && record.date >= referenceDay
      && key(resolveNick(record.nick)) === canonical).sort((a, b) => b.date - a.date)[0] || null;
  }

  const api = { SHEET_ID, SOURCES, day, parse, load, approval };
  root.FiscalGraduacoes = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
