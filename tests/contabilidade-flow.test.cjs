const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');

const html = fs.readFileSync(path.join(__dirname,'..','contabilidade.html'),'utf8');
const dom = new JSDOM(html, { url:'https://www.policiarcc.com/h441-', runScripts:'outside-only' });
const { window } = dom;
window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open',''); };
window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
window._userdata = { username:'Teste', session_logged_in:1, user_id:123 };
window.sessionStorage.setItem('CONTABILIDADE_PROF_V1', JSON.stringify({ periodStart:'2026-12-02', periodEnd:'2026-12-08' }));
let releaseRequirements;
let nexusRows = [{ values:['NovaAna','Professor(a)','03/12/2026'] }];
const calls = [];
const day = (year, month, date) => Math.round(Date.UTC(year, month, date) / 86400000);
window.ContabilidadeRequerimentos = {
  nucleo: {
    dia:day, fmtDia:()=>'01/11/2026', chaveNick:nick=>nick.toUpperCase(),
    eventosDaMensagem:message=>message.events || [], marcarCancelamentos:()=>{}, movimentos:()=>{},
    apelidos:()=>nick=>nick === 'ANA' ? 'NOVAANA' : nick,
    licencasDe:()=>new Map([['NOVAANA',{ intervalos:[{ ini:day(2026,11,2), fim:day(2026,11,9) }] }]])
  },
  forum: {
    esquecer:()=>calls.push('clear'),
    mensagensEntre:(topic,from,to)=>{ calls.push(['requirements',topic,from,to]); return new Promise(resolve=>{releaseRequirements=resolve;}); }
  }
};
let archivedEvents = [];
window.ContabilidadeHistorico = {
  read: async () => archivedEvents,
  within: (events, start, end) => events.filter(item => item.dia >= start && item.dia <= end),
  combine: (archived, recent) => [...archived, ...recent],
  save: async () => 0
};
window.fetch = async url => {
  calls.push('nexus');
  assert.match(String(url), /nexus\.nexusdevrcc\.workers\.dev/);
  return { ok:true, json:async()=>({ ok:true, data:{ headers:['NICKNAME','CARGO','ENTRADA'], rows:nexusRows } }) };
};
window.eval(fs.readFileSync(path.join(__dirname,'..','contabilidade2.js'),'utf8'));
window.eval(fs.readFileSync(path.join(__dirname,'..','contabilidade.js'),'utf8'));
const tick = () => new Promise(resolve=>setTimeout(resolve,0));
const settleSources = async () => {
  for (let attempt = 0; attempt < 30; attempt++) {
    await tick();
    const requirements = window.document.getElementById('requirements-status').dataset.state;
    const nexus = window.document.getElementById('requirements-nexus-status').dataset.state;
    if (requirements !== 'loading' && ['ready','error'].includes(nexus) && !window.document.getElementById('sync-requirements').disabled) return;
  }
  assert.fail('as fontes não terminaram de carregar');
};

(async()=>{
  await tick();
  assert.deepEqual(calls[1].slice(0,2), ['requirements','32243']);
  assert.equal(calls[1][2], day(2026,10,1), 'deve começar em 1º de novembro');
  const todayParts = new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date());
  const part = type => Number(todayParts.find(item=>item.type===type).value);
  const today = day(part('year'),part('month')-1,part('day'));
  assert.equal(calls[1][3], Math.min(day(2026,11,31),today), 'deve ler dezembro até hoje ou o fim do mês');
  assert.equal(calls.includes('nexus'), false, 'NexusList não deve abrir antes dos requerimentos');
  assert.equal(window.document.querySelector('#view-professores .process-role').disabled, true);
  const event = { nick:'Ana', chave:'ANA', grupo:'licenca', tipo:'licenca', dia:day(2026,11,2), post:'123' };
  const transfer = { nick:'Ana', chave:'ANA', grupo:'conta', tipo:'transferencia', nickAntigo:'Ana', nickNovo:'NovaAna', dia:day(2026,11,3), post:'456' };
  releaseRequirements({ mensagens:[{ events:[event,transfer] }], inicioTopico:day(2026,10,1), semData:0 });
  await settleSources();
  assert.equal(calls.includes('nexus'), true);
  assert.equal(window.document.querySelector('#view-professores .process-role').disabled, false);
  const browserButton = window.document.getElementById('requirements-browser-button');
  assert.ok(browserButton.closest('.topbar-actions'),'o aviso deve ficar ao lado da NexusList');
  browserButton.click();
  assert.equal(window.document.getElementById('requirements-browser-dialog').open,true);
  const search = window.document.getElementById('requirements-browser-search');
  search.value = 'NovaAna'; search.dispatchEvent(new window.Event('input'));
  assert.equal(window.document.querySelectorAll('.requirements-browser-item').length,1);
  assert.match(window.document.querySelector('.requirements-browser-item').getAttribute('href'),/p=456/);
  search.value = ''; search.dispatchEvent(new window.Event('input'));
  const type = window.document.getElementById('requirements-browser-type');
  type.value = 'licenca'; type.dispatchEvent(new window.Event('change'));
  assert.equal(window.document.querySelectorAll('.requirements-browser-item').length,1);
  type.value = ''; type.dispatchEvent(new window.Event('change'));
  const from = window.document.getElementById('requirements-browser-from');
  from.value = '2026-12-03'; from.dispatchEvent(new window.Event('change'));
  assert.equal(window.document.querySelectorAll('.requirements-browser-item').length,1,'o filtro de data deve deixar apenas a transferência');
  window.document.getElementById('requirements-browser-dialog').close();
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nAna\t0\t0\t0\t0';
  window.document.querySelector('#view-professores .role-input').dispatchEvent(new window.Event('input'));
  assert.equal(window.document.querySelector('#view-professores .nickname-transfer-note').hidden,false,'o aviso deve aparecer ao colar');
  assert.match(window.document.querySelector('#view-professores .nickname-transfer-note').textContent,/nick.*NovaAna.*ranking.*Ana/i);
  window.document.querySelector('#view-professores .process-role').click();
  assert.equal(window.document.getElementById('nickname-transfer-dialog').open,false,'o nick antigo deve bloquear a consulta antes da confirmação');
  assert.match(window.document.querySelector('#toast-container .toast:last-child span').textContent,/Corrija o nickname no texto colado para NovaAna/);
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nNovaAna\t0\t0\t0\t0';
  window.document.querySelector('#view-professores .role-input').dispatchEvent(new window.Event('input'));
  window.document.querySelector('#view-professores .process-role').click();
  assert.equal(window.document.getElementById('nickname-transfer-dialog').open,true,'após corrigir o nick, a transferência deve ser confirmada');
  assert.match(window.document.getElementById('nickname-transfer-list').textContent,/Ana.*NovaAna/);
  assert.equal(window.document.querySelectorAll('#view-professores .result-table tbody tr').length,0);
  window.document.getElementById('confirm-nickname-transfer').click();
  const row = window.document.querySelector('#view-professores .result-table tbody tr');
  assert.match(row.textContent, /NovaAna/);
  assert.match(row.textContent, /CASO ESPECIAL/);
  assert.match(row.textContent, /LICENÇA/);
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nAna\t0\t0\t0\t0\nNovaAna\t0\t0\t0\t0';
  window.document.querySelector('#view-professores .process-role').click();
  assert.equal(window.document.querySelectorAll('#view-professores .result-table tbody tr').length,0,'os dois nicks não devem gerar consulta');
  assert.match(window.document.querySelector('#toast-container .toast:last-child span').textContent,/apague a linha do nick anterior.*porcentagem/i);
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nNovaAna\t1\t0\t0\t0\nNovaAna\t2\t0\t0\t0';
  window.document.querySelector('#view-professores .process-role').click();
  window.document.getElementById('confirm-nickname-transfer').click();
  assert.equal(window.document.querySelectorAll('#view-professores .result-table tbody tr').length,0,'produção divergente deve exigir conferência');
  assert.match(window.document.querySelector('#toast-container .toast:last-child span').textContent,/nick NovaAna aparece duas vezes.*porcentagem/i);
  window.document.getElementById('period-end').value = '2026-12-02';
  window.document.getElementById('period-end').dispatchEvent(new window.Event('change'));
  await tick();
  releaseRequirements({ mensagens:[{ events:[event,transfer] }], inicioTopico:day(2026,10,1), semData:0 });
  await settleSources();
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nNovaAna\t0\t0\t0\t0';
  window.document.querySelector('#view-professores .process-role').click();
  assert.match(window.document.querySelector('#toast-container .toast:last-child span').textContent,/nick para esta semana é Ana; no ranking está NovaAna/);
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nAna\t0\t0\t0\t0';
  window.document.querySelector('#view-professores .process-role').click();
  assert.match(window.document.getElementById('nickname-transfer-list').textContent,/Nick para a semana analisada: Ana/);
  window.document.getElementById('confirm-nickname-transfer').click();
  assert.equal(window.document.querySelector('#view-professores .result-table tbody tr td').textContent,'Ana','antes da transferência deve aparecer o nick antigo');
  window.document.getElementById('sync-requirements').click();
  await tick();
  releaseRequirements({ mensagens:[{ events:[event,transfer] }], inicioTopico:day(2026,10,15), semData:0 });
  await settleSources();
  assert.match(window.document.getElementById('requirements-status').textContent,/a partir de 15\/11\/2026; verifique manualmente/);
  assert.match(window.document.getElementById('requirements-browser-summary').textContent,/a partir de 15\/11\/2026; verifique manualmente/);
  assert.equal(window.document.querySelector('#view-professores .process-role').disabled,true);
  archivedEvents = [
    { id:'arquivo-antigo', nick:'Arquivo', chave:'ARQUIVO', grupo:'nota', tipo:'nota', dia:day(2026,9,1), post:'100' },
    { id:'arquivo-novembro', nick:'Arquivo', chave:'ARQUIVO', grupo:'nota', tipo:'nota', dia:day(2026,10,2), post:'101' }
  ];
  window.document.getElementById('sync-requirements').click();
  await tick();
  releaseRequirements({ mensagens:[{ events:[event,transfer] }], inicioTopico:day(2026,10,15), semData:0 });
  await settleSources();
  assert.equal(window.document.querySelector('#view-professores .process-role').disabled,false,'histórico da planilha cobre o início da janela após limpeza do tópico');
  assert.match(window.document.getElementById('requirements-status').textContent,/1 eventos? da planilha nesta janela/);
  archivedEvents = [];
  nexusRows = [...nexusRows,{ values:['Software','Professor(a)','01/11/2026'] }];
  window.document.getElementById('sync-requirements').click();
  await tick();
  const software = { nick:'Software', chave:'SOFTWARE', grupo:'entrada', tipo:'entrada', dia:day(2026,11,2), post:'777' };
  releaseRequirements({ mensagens:[{ events:[event,transfer,software] }], inicioTopico:day(2026,10,1), semData:0 });
  await settleSources();
  window.document.querySelector('#view-professores .role-input').value = 'Nick\tCRO\tCAC\tCAP\tACL\nSoftvare\t0\t0\t0\t0';
  window.document.querySelector('#view-professores .role-input').dispatchEvent(new window.Event('input'));
  assert.match(window.document.querySelector('#view-professores .nickname-transfer-note').textContent,/no requerimento e na NexusList consta Software; no ranking está Softvare/i);
  assert.match(window.document.querySelector('#view-professores .nickname-transfer-note a').getAttribute('href'),/p=777/);
  window.document.querySelector('#view-professores .process-role').click();
  assert.equal(window.document.querySelectorAll('#view-professores .result-table tbody tr').length,0);
  assert.match(window.document.querySelector('#toast-container .toast:last-child span').textContent,/corrija o nickname no texto colado/i);
  window.document.getElementById('sync-requirements').click();
  await tick();
  const departures = [
    { nick:'renanBRss', chave:'RENANBRSS', grupo:'saida', tipo:'saida', cargo:'Graduador(a)', dia:day(2026,11,2), post:'888' },
    { nick:'ProfSai', chave:'PROFSAI', grupo:'saida', tipo:'saida', cargo:'Professor(a)', dia:day(2026,11,3), post:'889' },
    { nick:'CoordSai', chave:'COORDSAI', grupo:'saida', tipo:'saida', cargo:'Coordenador(a)', dia:day(2026,11,2), post:'890' },
    { nick:'SemMeta', chave:'SEMMETA', grupo:'saida', tipo:'saida', cargo:'Graduador(a)', dia:day(2026,11,2), post:'891' },
    { nick:'Expulso', chave:'EXPULSO', grupo:'saida', tipo:'expulsao', cargo:'Professor(a)', dia:day(2026,11,2), post:'892' }
  ];
  releaseRequirements({ mensagens:[{ events:[event,transfer,software,...departures] }], inicioTopico:day(2026,10,1), semData:0 });
  await settleSources();
  window.document.querySelector('#view-graduadores .role-input').value = 'NICK\tGRADUAÇÃO I\tGRADUAÇÃO II\nrenanBRss\t1\t0\nSemMeta\t0\t0';
  window.document.querySelector('#view-graduadores .process-role').click();
  const graduatorRows = [...window.document.querySelectorAll('#view-graduadores .result-table tbody tr')];
  const renan = graduatorRows.find(row => row.cells[0].textContent === 'renanBRss');
  assert.ok(renan,'quem saiu com produção deve permanecer na consulta de graduadores');
  assert.match(renan.textContent,/CASO ESPECIAL.*SAÍDA/);
  assert.equal(graduatorRows.some(row => row.cells[0].textContent === 'SemMeta'),false,'saída sem produção não deve ser adicionada');
  window.document.querySelector('#view-professores .role-input').value = 'NICK\tCRO\tCAC\tCAP\tACL\nProfSai\t4\t0\t0\t0\nExpulso\t1\t0\t0\t0';
  window.document.querySelector('#view-professores .process-role').click();
  const teacherRows = [...window.document.querySelectorAll('#view-professores .result-table tbody tr')];
  assert.match(teacherRows.find(row => row.cells[0].textContent === 'ProfSai').textContent,/CASO ESPECIAL.*SAÍDA/);
  assert.match(teacherRows.find(row => row.cells[0].textContent === 'Expulso').textContent,/CASO ESPECIAL.*EXPULSÃO/);
  window.document.querySelector('#view-coordenadores .role-input').value = 'NICK\tCARTA DE AUXÍLIO\tACOMPANHAMENTOS\tORIENTAÇÕES\tCOP\tCDA\nCoordSai\tNÃO ENVIADA\t2\t2\t0\t0';
  window.document.querySelector('#view-coordenadores .process-role').click();
  const coordinator = [...window.document.querySelectorAll('#view-coordenadores .result-table tbody tr')].find(row => row.cells[0].textContent === 'CoordSai');
  assert.match(coordinator.textContent,/CASO ESPECIAL.*SAÍDA/);
  assert.doesNotMatch(coordinator.textContent,/CARTA DE AUXÍLIO NÃO ENVIADA/);
  console.log('Fluxo sequencial, janela mensal, licença e troca de nick: OK');
  window.close();
})().catch(error=>{ console.error(error); window.close(); process.exitCode=1; });
