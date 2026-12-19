/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                           ║
 * ║   🔍 FISCALIZAÇÃO DE MEMBROS - LOGGING SYSTEM                             ║
 * ║                                                                           ║
 * ║   Sistema de registro unificado via JSON Logs                             ║
 * ║   Atualizado para suportar histórico visual no site                       ║
 * ║                                                                           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

const CONFIG = {
  // ID da planilha (substitua pelo ID real se necessário, mas o script geralmente pega a ativa)
  SPREADSHEET_ID: '1zPFqb5rBoGCMRvEwB2bPtExkeIDfGfcgfnz_LBmfYsE',
  SHEET_LOGS: 'Logs',
  SHEET_SYSTEM: 'System',
  SHEET_REQUIREMENTS: 'Requerimentos'
};

function doPost(e) {
  try {
    const dados = JSON.parse(e.postData.contents);
    const acao = dados.action || 'SAVE_LOG';

    if (acao === 'SAVE_LOG') {
      return salvarLog(dados);
    } else if (acao === 'GET_LOGS') { // Fallback para POST se necessário
      return listarLogs(dados);
    } else if (acao === 'SAVE_REQUIREMENTS') {
      return salvarRequerimentos(dados);
    } else {
      return criarResposta(false, 'Ação desconhecida: ' + acao);
    }

  } catch (erro) {
    return criarResposta(false, 'Erro no servidor: ' + erro.message);
  }
}

function doGet(e) {
  const acao = e.parameter.action;

  if (acao === 'GET_LOGS') {
    return listarLogs();
  } else if (acao === 'GET_LOG_DETAILS') {
    return obterDetalhesLog(e.parameter.id);
  } else if (acao === 'GET_REQUIREMENTS') {
    try {
      return listarRequerimentos();
    } catch (erro) {
      return criarResposta(false, 'Erro ao ler requerimentos: ' + erro.message);
    }
  }

  return HtmlService.createHtmlOutput(`
    <h1>🔍 API de Logs Ativa</h1>
    <p>Use ?action=GET_LOGS para ver a lista.</p>
  `);
}

/**
 * Salva um novo log ou atualiza um existente (se enviarmos ID)
 */
function salvarLog(dados) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG.SHEET_LOGS);

  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_LOGS);
    sheet.appendRow(['ID', 'Data', 'Verificador', 'Resumo', 'JSON_Completo']);
    sheet.setFrozenRows(1);
  }

  const agora = new Date();
  const idLog = dados.id || Utilities.getUuid();
  const dataFormatada = Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss');
  const conteudoJson = JSON.stringify(dados.estado); // O estado completo da tela (checkboxes, listas)

  // Se já tem ID, tenta atualizar (simplificação: por enquanto, sempre cria novo ou assume append)
  // Para um log "vivo", o ideal é buscar pelo ID.

  if (dados.id) {
    const textFinder = sheet.createTextFinder(dados.id).matchEntireCell(true);
    const result = textFinder.findNext();

    if (result) {
      const row = result.getRow();
      // Atualiza JSON e Data
      sheet.getRange(row, 2).setValue(dataFormatada);
      sheet.getRange(row, 3).setValue(dados.verificador);
      sheet.getRange(row, 4).setValue(dados.resumo);
      sheet.getRange(row, 5).setValue(conteudoJson);
      return criarResposta(true, 'Log atualizado', { id: dados.id });
    }
  }

  // Novo Log
  sheet.appendRow([
    idLog,
    dataFormatada,
    dados.verificador,
    dados.resumo, // Ex: "3 Inativos, 2 Graduações"
    conteudoJson
  ]);

  // Atualiza a aba System se vierem nicks
  if (dados.nicksSystem) {
      atualizarAbaSystem(ss, dados.nicksSystem);
  }

  return criarResposta(true, 'Log salvo com sucesso', { id: idLog });
}

function listarLogs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_LOGS);

  if (!sheet) return criarResposta(true, 'Nenhum log encontrado', { logs: [] });

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return criarResposta(true, 'Nenhum log encontrado', { logs: [] });

  // Pega apenas as colunas ID, Data, Verificador, Resumo (evita o JSON pesado na lista)
  const range = sheet.getRange(2, 1, lastRow - 1, 4);
  const values = range.getValues();

  // Inverte para mostrar mais recentes primeiro
  const logs = values.map(row => ({
    id: row[0],
    data: row[1],
    verificador: row[2],
    resumo: row[3]
  })).reverse();

  return criarResposta(true, 'Logs listados', { logs: logs });
}

function obterDetalhesLog(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_LOGS);

  if (!sheet) return criarResposta(false, 'Aba de logs não encontrada');

  const textFinder = sheet.createTextFinder(id).matchEntireCell(true);
  const result = textFinder.findNext();

  if (!result) return criarResposta(false, 'Log não encontrado');

  const row = result.getRow();
  const jsonRaw = sheet.getRange(row, 5).getValue();

  return criarResposta(true, 'Detalhes recuperados', {
    id: id,
    estado: JSON.parse(jsonRaw)
  });
}

const CABECALHO_REQUERIMENTOS = ['ID', 'Postagem', 'Dia', 'Tipo', 'Evento_JSON', 'Atualizado_em'];

function abaRequerimentos() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET_REQUIREMENTS);
  if (!sheet) throw new Error('A aba Requerimentos não foi encontrada.');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(CABECALHO_REQUERIMENTOS);
    sheet.setFrozenRows(1);
  } else {
    const cabecalho = sheet.getRange(1, 1, 1, CABECALHO_REQUERIMENTOS.length).getValues()[0];
    if (cabecalho.some((valor, indice) => valor !== CABECALHO_REQUERIMENTOS[indice])) {
      throw new Error('A aba Requerimentos já contém outro formato. Nenhum dado foi alterado.');
    }
  }
  return sheet;
}

function validarRequerimento(item) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' ||
      !/^\d+:\d+(?::\d+)?$/.test(item.id) || !/^\d+$/.test(String(item.post)) ||
      !item.id.startsWith(String(item.post) + ':') || !Number.isInteger(item.dia) ||
      typeof item.tipo !== 'string' || typeof item.json !== 'string' || item.json.length > 45000) {
    throw new Error('Evento de requerimento inválido.');
  }
  const evento = JSON.parse(item.json);
  if (evento.id !== item.id || String(evento.post) !== String(item.post) || evento.dia !== item.dia || evento.tipo !== item.tipo) {
    throw new Error('O resumo do evento não confere com o JSON.');
  }
  return evento;
}

function salvarRequerimentos(dados) {
  if (!Array.isArray(dados.eventos) || dados.eventos.length > 100) {
    return criarResposta(false, 'Envie até 100 requerimentos por vez.');
  }
  const eventos = dados.eventos.map(item => { validarRequerimento(item); return item; });
  if (new Set(eventos.map(item => item.id)).size !== eventos.length) {
    return criarResposta(false, 'O lote contém IDs de requerimento repetidos.');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = abaRequerimentos();
    const ultimaLinha = sheet.getLastRow();
    const antigos = ultimaLinha > 1 ? sheet.getRange(2, 1, ultimaLinha - 1, 5).getValues() : [];
    const posicoes = new Map();
    antigos.forEach((linha, indice) => { if (linha[0]) posicoes.set(String(linha[0]), { numero: indice + 2, json: String(linha[4]) }); });
    const novos = [];
    let atualizados = 0;
    const agora = new Date();
    for (const item of eventos) {
      const anterior = posicoes.get(item.id);
      if (anterior) {
        if (anterior.json === item.json) continue;
        sheet.getRange(anterior.numero, 2, 1, 5).setValues([[item.post, item.dia, item.tipo, item.json, agora]]);
        atualizados++;
      } else {
        novos.push([item.id, item.post, item.dia, item.tipo, item.json, agora]);
        posicoes.set(item.id, { numero: ultimaLinha + novos.length, json: item.json });
      }
    }
    if (novos.length) sheet.getRange(sheet.getLastRow() + 1, 1, novos.length, 6).setValues(novos);
    SpreadsheetApp.flush();
    return criarResposta(true, 'Requerimentos arquivados', { novos: novos.length, atualizados });
  } finally {
    lock.releaseLock();
  }
}

function listarRequerimentos() {
  const sheet = abaRequerimentos();
  const ultimaLinha = sheet.getLastRow();
  const linhas = ultimaLinha > 1 ? sheet.getRange(2, 1, ultimaLinha - 1, 5).getValues() : [];
  const eventos = linhas.filter(linha => linha[0] && linha[4]).map(linha => JSON.parse(String(linha[4])));
  return criarResposta(true, 'Histórico de requerimentos', { eventos });
}

// --- Funções Auxiliares Mantidas ---

function atualizarAbaSystem(ss, nicksString) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_SYSTEM);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_SYSTEM);
    sheet.appendRow(['Nick']);
  } else {
      sheet.getRange(2, 1, sheet.getLastRow(), 1).clearContent();
  }

  const nicks = nicksString.split('\n')
    .map(linha => linha.split('[')[0].trim().split('\t')[0].trim())
    .filter(n => n.length > 0);

  if (nicks.length === 0) return;

  const dados = nicks.map(nick => [nick]);
  sheet.getRange(2, 1, dados.length, 1).setValues(dados);
  sheet.getRange(1, 1).setValue(`📋 SYSTEM (${dados.length} membros)`);
}

function criarResposta(sucesso, mensagem, extra = {}) {
  return ContentService
    .createTextOutput(JSON.stringify({
      success: sucesso,
      message: mensagem,
      ...extra
    }))
    .setMimeType(ContentService.MimeType.JSON);
}
