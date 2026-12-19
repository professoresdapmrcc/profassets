const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');

const context = { window:{} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','contabilidade-requerimentos.js'),'utf8'), context);
const { nucleo, dom } = context.window.ContabilidadeRequerimentos;
const when = nucleo.dia(2026,11,15);
const cases = [
  { title:'ENTRADA DE MEMBROS', icon:'ph-user-plus', rows:[['ph-user','Ana']], type:'entrada', nick:'Ana' },
  { title:'EXPULSÃO', icon:'ph-user-minus', rows:[['ph-user','Ana'],['ti-id-badge-2','Professor(a)']], type:'expulsao', nick:'Ana' },
  { title:'PROMOÇÃO', icon:'ph-trend-up', rows:[['ph-user','Ana'],['ti-id-badge-2','Professor(a) › Coordenador(a)']], type:'mudanca', nick:'Ana', cargoNovo:'Coordenador(a)' },
  { title:'TRANSFERÊNCIA DE CONTA', icon:'ph-arrows-clockwise', rows:[['ph-user','Ana › NovaAna']], type:'transferencia', nick:'Ana', nickNovo:'NovaAna' },
  { title:'LICENÇA', icon:'ph-calendar-x', rows:[['ph-user','Ana'],['ph-clock-countdown','7 dias']], type:'licenca', nick:'Ana', dias:7 },
  { title:'PROLONGAMENTO DE LICENÇA', icon:'ph-calendar-plus', rows:[['ph-user','Ana'],['ph-clock-countdown','3 dias']], type:'prolongamento', nick:'Ana', dias:3 },
  { title:'RETORNO DE LICENÇA', icon:'ph-arrow-u-up-left', rows:[['ph-user','Ana']], type:'retorno', nick:'Ana' },
  { title:'SAÍDA', icon:'ph-sign-out', rows:[['ph-user','Ana'],['ti-id-badge-2','Professor(a)']], type:'saida', nick:'Ana' }
];

for (const item of cases) {
  const rows = item.rows.map(([icon,value])=>`<i class="${icon.startsWith('ti-')?'ti':'ph'} ${icon}"></i> ${value}`).join('<br>');
  const html = `<div id="card"><table><tr><td><i class="ph-fill ${item.icon}"></i> <b>${item.title}</b><br>${rows}<br><i class="ph ph-calendar-blank"></i> 15 Dez 2026</td></tr></table></div>`;
  const document = new JSDOM(html).window.document;
  const lines = dom.linhasDoElemento(document.getElementById('card'));
  const events = nucleo.eventosDaMensagem({ id:'123', dia:when, linhas:lines, citacoes:[], riscados:[] });
  const actual = events.find(event=>event.nick === item.nick);
  assert.ok(actual, `${item.title}: nick não reconhecido: ${JSON.stringify(lines)}`);
  assert.equal(actual.tipo, item.type, `${item.title}: tipo incorreto`);
  if (item.dias) assert.equal(actual.dias, item.dias);
  if (item.nickNovo) assert.equal(actual.nickNovo, item.nickNovo);
  if (item.cargoNovo) assert.equal(actual.cargoNovo, item.cargoNovo);
}
console.log('BBCode renderizado do NexusRequest: OK');

const revelHtml = `<div id="card"><table><tr><td><i class="ph-fill ph-user-plus"></i> <b>ENTRADA DE MEMBROS</b><br><i class="ph ph-user"></i> !Revel <i class="ph ph-calendar-blank"></i> 18 Dez 2026</td></tr></table></div>`;
const revelDocument = new JSDOM(revelHtml).window.document;
const revelLines = dom.linhasDoElemento(revelDocument.getElementById('card'));
const revelEvents = nucleo.eventosDaMensagem({ id: 'revel', dia: nucleo.dia(2026, 11, 18), linhas: revelLines, citacoes: [], riscados: [] });
assert.ok(revelEvents.some(event => event.nick === '!Revel' && event.tipo === 'entrada'), `Entrada de !Revel não reconhecida: ${JSON.stringify(revelLines)}`);
