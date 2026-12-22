(function (root) {
  'use strict';
  const BACKUP_URL = 'https://script.google.com/macros/s/AKfycbzzEUQN5twPDbTAbUQA27ysVi-PAwbgoQe1w8BQwY2f8_jzlhI2NPvYpETkYgfe5qdl/exec';

  async function read(fetchFn = fetch) {
    const response = await fetchFn(`${BACKUP_URL}?action=GET_REQUIREMENTS`, { cache: 'no-store' });
    if (!response.ok) throw new Error('A planilha de requerimentos não respondeu.');
    const payload = await response.json();
    if (!payload.success || !Array.isArray(payload.eventos))
      throw new Error(payload.message || 'O histórico da planilha está indisponível.');
    return payload.eventos.filter(event => event && typeof event.id === 'string' && Number.isInteger(event.dia));
  }

  function combine(archived, recent) {
    const byId = new Map(archived.map(event => [event.id, event]));
    recent.forEach(event => { if (event?.id) byId.set(event.id, event); });
    return [...byId.values()];
  }

  function within(events, startDay, endDay) {
    return events.filter(event => Number.isInteger(event.dia) && event.dia >= startDay && event.dia <= endDay);
  }

  async function save(recent, archived, fetchFn = fetch) {
    const previous = new Map(archived.map(event => [event.id, event]));
    const pending = recent.filter(event => Number.isInteger(event.dia)
      && JSON.stringify(previous.get(event.id)) !== JSON.stringify(event));
    for (let index = 0; index < pending.length; index += 100) {
      const events = pending.slice(index, index + 100).map(event => ({
        id: event.id, post: String(event.post), dia: event.dia, tipo: event.tipo, json: JSON.stringify(event)
      }));
      await fetchFn(BACKUP_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'SAVE_REQUIREMENTS', eventos: events }) });
    }
    if (pending.length) {
      const confirmed = new Map((await read(fetchFn)).map(event => [event.id, event]));
      if (pending.some(event => JSON.stringify(confirmed.get(event.id)) !== JSON.stringify(event)))
        throw new Error('A planilha não confirmou todos os requerimentos recentes.');
    }
    return pending.length;
  }

  const api = { read, save, combine, within };
  root.ContabilidadeHistorico = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
