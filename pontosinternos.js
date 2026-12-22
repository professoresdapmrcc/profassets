(function (root) {
  'use strict';

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyDo4DagZchii1cPKFighZU5KAjppp98HJE', authDomain: 'nexusprof.firebaseapp.com',
    projectId: 'nexusprof', storageBucket: 'nexusprof.appspot.com', messagingSenderId: '268861178598',
    appId: '1:268861178598:web:9686b81bb003f9514fb127'
  };
  const CONFIG_PATH = 'nexus_config/pontos_internos';
  const DEFAULT_ENDPOINT = 'https://script.google.com/macros/s/AKfycbw-aFf6jgeqFFdO9ZAxkg9gtwwU2ISOmZYNFuIj-kjQmmd6lIHEKhQ5_6r6rOQjsIlLqw/exec';
  const CATEGORY_NAMES = { A: '[A] OUVIDORIA', B: '[B] DESTAQUE', C: '[C] HIERARQUIA & METAS', D: '[D] DIVERSOS' };
  const VIEW_LABELS = { overview: 'Visão geral', generate: 'Gerar', manual: 'Manual', history: 'Histórico', settings: 'Configurações' };
  const POINT_TYPES = [
    ['A','PROJETO APROVADO NA OUVIDORIA'],['A','SUGESTÃO APROVADA NA OUVIDORIA'],['A','CORREÇÃO APROVADA NA OUVIDORIA'],
    ['A','PROJETO APROVADO EM GRUPO INTERNO'],['A','SUGESTÃO APROVADA EM GRUPO INTERNO'],['A','CORREÇÃO APROVADA EM GRUPO INTERNO'],
    ['B','DESTAQUE (PROFESSOR)'],['B','DESTAQUE (COORDENADOR)'],['B','DESTAQUE (GRADUADOR)'],['B','DESTAQUE (DA)'],
    ['C','PROMOÇÃO'],['C','META CUMPRIDA (PROFESSOR)'],['C','META CUMPRIDA (COORDENADOR)'],['C','META CUMPRIDA (GRADUADOR)'],['C','META CUMPRIDA (ESTAGIÁRIO)'],['C','PROMOÇÃO EM GRUPO INTERNO'],['C','META CUMPRIDA (GRUPO INTERNO)'],['C','REBAIXAMENTO'],['C','META NEGATIVA (PROFESSOR)'],['C','META NEGATIVA (COORDENADOR)'],['C','META NEGATIVA (GRADUADOR)'],['C','META NEGATIVA (ESTAGIÁRIO)'],['C','REBAIXAMENTO EM GRUPO INTERNO'],['C','META NEGATIVA (GRUPO INTERNO)'],
    ['D','MINISTRAÇÃO DE AULA GERAL'],['D','PRESENÇA EM REUNIÃO GERAL'],['D','PRESENÇA EM EVENTO INTERNO'],['D','QUEBRA DE RECORDE'],['D','ADVERTÊNCIA INTERNA'],['D','ADVERTÊNCIA EM GRUPO INTERNO'],['D','NOTIFICAÇÃO NA COMPANHIA'],['D','NOTIFICAÇÃO EM GRUPO INTERNO']
  ];
  const SOURCES = [
    { id:'professores', name:'Professores', subtitle:'Desempenho semanal', icon:'https://i.imgur.com/qo4A3pE.png', kind:'weekly', threshold:100, metaLabel:'META CUMPRIDA (PROFESSOR)', negativeLabel:'META NEGATIVA (PROFESSOR)', highlightLabel:'DESTAQUE (PROFESSOR)', highlightCount:2 },
    { id:'coordenadores', name:'Coordenadores', subtitle:'Desempenho semanal', icon:'https://i.imgur.com/QWO6Xp6.png', kind:'weekly', threshold:100, metaLabel:'META CUMPRIDA (COORDENADOR)', negativeLabel:'META NEGATIVA (COORDENADOR)', highlightLabel:'DESTAQUE (COORDENADOR)', highlightCount:1 },
    { id:'graduadores', name:'Graduadores', subtitle:'Desempenho semanal', icon:'https://i.imgur.com/kATBRii.png', kind:'weekly', threshold:2, metaLabel:'META CUMPRIDA (GRADUADOR)', negativeLabel:'META NEGATIVA (GRADUADOR)', highlightLabel:'DESTAQUE (GRADUADOR)', highlightCount:1 },
    { id:'estagiarios', name:'Estagiários', subtitle:'Desempenho · Cargo', icon:'https://i.imgur.com/1FYAuIB.png', kind:'weekly', roleFilter:'estagi', metaLabel:'META CUMPRIDA (ESTAGIÁRIO)', negativeLabel:'META NEGATIVA (ESTAGIÁRIO)' },
    { id:'conselheiros', name:'Conselheiros', subtitle:'Grupo interno · Cargo', icon:'https://i.imgur.com/exvpHYK.png', kind:'groupweekly', roleFilter:'conselh', metaLabel:'META CUMPRIDA (GRUPO INTERNO)', negativeLabel:'META NEGATIVA (GRUPO INTERNO)' },
    { id:'da', name:'Dept. de Aplicação', subtitle:'Grupo interno', icon:'https://i.imgur.com/UJK6OMy.png', kind:'groupweekly', metaLabel:'META CUMPRIDA (GRUPO INTERNO)', negativeLabel:'META NEGATIVA (GRUPO INTERNO)', highlightLabel:'DESTAQUE (DA)', highlightCount:1 },
    { id:'cdc', name:'Comissão de Desen. Cultural', subtitle:'Grupo interno', icon:'https://i.imgur.com/zoZd4cx.png', kind:'groupweekly', metaLabel:'META CUMPRIDA (GRUPO INTERNO)', negativeLabel:'META NEGATIVA (GRUPO INTERNO)' },
    { id:'spp', name:'Serv. de Proteção dos Professores', subtitle:'Grupo interno', icon:'https://i.imgur.com/PKT80Qg.png', kind:'groupweekly', metaLabel:'META CUMPRIDA (GRUPO INTERNO)', negativeLabel:'META NEGATIVA (GRUPO INTERNO)' },
    { id:'propostas', name:'Propostas', subtitle:'Votação do Conselho', icon:'', faIcon:'fa-solid fa-scale-balanced', kind:'proposals' }
  ];

  function plain(value) { return String(value == null ? '' : value).trim(); }
  function normalizeText(value) { return plain(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g,' '); }
  function normalizeNick(value) { return normalizeText(value); }
  function slug(value) { return normalizeText(value).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
  function splitNicks(value) { return plain(value).split(/\r?\n|\s+\/\s+/).map(plain).filter(Boolean); }
  function extractSheetId(value) { const raw = plain(value); const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/); return match ? match[1] : raw; }
  function selectHighlights(rows, limit) { return rows.map((row,index)=>({...row,__index:index})).sort((a,b)=>(Number(b.score)||0)-(Number(a.score)||0)||a.__index-b.__index).slice(0,Math.max(0,limit)).map(({__index,...row})=>row); }
  function duplicateKey(entry) { return [entry.sourceId,entry.periodId,entry.category,normalizeText(entry.label),normalizeNick(entry.nick)].join('|'); }
  function approximateKey(entry) { return [entry.category,normalizeText(entry.label),normalizeNick(entry.nick)].join('|'); }
  function markDuplicates(candidates, history, sheetRows) {
    const exact = new Map((history||[]).flatMap(receipt=>(receipt.candidates||[]).map(item=>[duplicateKey(item),receipt])));
    const approx = new Set();
    (sheetRows||[]).forEach(row=>splitNicks(row.nicks||row[2]).forEach(nick=>approx.add(approximateKey({nick,category:categoryCode(row.category||row[3]),label:row.label||[row[4],row[5],row[6],row[7]].find(Boolean)}))));
    return (candidates||[]).map(item=>{ const receipt=exact.get(duplicateKey(item)); const kind=receipt?'exact':approx.has(approximateKey(item))?'possible':''; return {...item,duplicate:kind,duplicateReceipt:receipt||null,selected:kind?false:item.selected!==false}; });
  }
  function groupSelected(items) {
    const groups=new Map();
    (items||[]).filter(item=>item.selected).forEach(item=>{ const key=[item.category,normalizeText(item.label),plain(item.print)].join('|'); const group=groups.get(key)||{category:item.category,label:item.label,print:plain(item.print),nickList:[]}; if(!group.nickList.some(n=>normalizeNick(n)===normalizeNick(item.nick))) group.nickList.push(plain(item.nick)); groups.set(key,group); });
    return [...groups.values()].map(group=>({...group,nicks:group.nickList.join(' / ')}));
  }
  function parseCsv(text) {
    const rows=[]; let row=[],cell='',quoted=false; const input=String(text||'').replace(/^\uFEFF/,'');
    for(let i=0;i<input.length;i++){ const ch=input[i]; if(ch==='"'){if(quoted&&input[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(ch===','&&!quoted){row.push(cell);cell='';}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(cell);if(row.some(v=>plain(v)))rows.push(row);row=[];cell='';}else cell+=ch; }
    row.push(cell); if(row.some(v=>plain(v)))rows.push(row); return rows;
  }
  function findHeader(rows, aliases) { for(let r=0;r<Math.min(rows.length,30);r++){ const norm=rows[r].map(normalizeText); const indexes={}; Object.entries(aliases).forEach(([key,names])=>{indexes[key]=norm.findIndex(v=>names.some(name=>v===normalizeText(name)||v.includes(normalizeText(name))));}); if(indexes.nick>=0&&(indexes.score>=0||indexes.status>=0))return {row:r,indexes}; } return null; }
  function parsePerformanceRows(rows, source, periodId) {
    const header=findHeader(rows,{nick:['nickname','nick','militar','membro','nome'],score:['pontuação','pontuacao','pontos','total','total (%)'],status:['situação','situacao','status','resultado']});
    if(!header) throw new Error('A estrutura da fonte mudou: não encontrei as colunas de nick e desempenho.');
    const records=rows.slice(header.row+1).map((row,index)=>({nick:plain(row[header.indexes.nick]),score:toNumber(row[header.indexes.score]),status:normalizeText(row[header.indexes.status]),index})).filter(r=>r.nick&&!['nickname','nick','militar','membro','nome','total'].includes(normalizeText(r.nick))&&(r.status||r.score>0));
    if(!records.length) return [];
    const passed=records.filter(r=>r.status?/(cumpr|aprov|positivo|ating|regular|excelente|otimo|destaque|melhor)/.test(r.status):r.score>=Number(source.threshold||1));
    const failed=records.filter(r=>r.status?/(nao cumpr|reprov|negativo|nao ating|irregular)/.test(r.status):r.score<Number(source.threshold||1));
    const candidates=[]; const base={sourceId:source.id,sourceName:source.name,periodId:periodId||'latest',category:'C'};
    passed.forEach(r=>candidates.push({...base,nick:r.nick,label:source.metaLabel,score:r.score}));
    failed.forEach(r=>candidates.push({...base,nick:r.nick,label:source.negativeLabel,score:r.score}));
    if(source.highlightLabel&&source.highlightCount) selectHighlights(passed,source.highlightCount).forEach(r=>candidates.push({...base,nick:r.nick,category:'B',label:source.highlightLabel,score:r.score,highlight:true}));
    return candidates;
  }
  const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const MONTH_TOKENS={Janeiro:['jan','janeiro'],Fevereiro:['fev','fevereiro'],Março:['mar','marco'],Abril:['abr','abril'],Maio:['mai','maio'],Junho:['jun','junho'],Julho:['jul','julho'],Agosto:['ago','agosto'],Setembro:['set','setembro'],Outubro:['out','outubro'],Novembro:['nov','novembro'],Dezembro:['dez','dezembro']};
  function toNumber(value){const number=Number(plain(value).replace('%','').replace(',','.'));return Number.isFinite(number)?number:0;}

  function dateFromCells(cells){
    const text=cells.map(plain).filter(Boolean).join(' ').replace(/\s+/g,' ');
    const full=text.match(/\d{1,2}\s+(?:de\s+)?[A-Za-zÀ-ÿ.]+\s+(?:de\s+)?\d{4}\s+(?:a|A|até|-)\s+\d{1,2}\s+(?:de\s+)?[A-Za-zÀ-ÿ.]+\s+(?:de\s+)?\d{4}/);
    if(full)return full[0];
    const shortStart=text.match(/\d{1,2}\s+(?:de\s+)?[A-Za-zÀ-ÿ.]+\s+(?:a|A|até|-)\s+\d{1,2}\s+(?:de\s+)?[A-Za-zÀ-ÿ.]+\s+(?:de\s+)?\d{4}/);
    if(shortStart)return shortStart[0];
    const periodo=text.match(/Per[ií]odo\s*\d+\s*[•\-–:]\s*(.+)$/i);
    return periodo?plain(periodo[1]):'';
  }

  function findSheetBlocks(rows){
    const h=rows.slice(0,30).findIndex(row=>{
      const norm=row.map(normalizeText);
      const hasNick=norm.some(c=>c==='nick'||c==='nickname');
      const hasCol=norm.some(c=>c==='status'||c==='situacao'||c==='resultado'||c==='total'||c.includes('total (%)')||c==='pontos'||c==='pontuacao');
      return hasNick&&hasCol;
    });
    if(h<0)return [];
    const starts=rows[h].flatMap((c,i)=>/^(nick|nickname)$/.test(normalizeText(c))?[i]:[]);
    return starts.map((start,i)=>{
      const end=starts[i+1]??rows[h].length;
      const header=rows[h].slice(start,end).map(normalizeText);
      let label='';
      for(let r=h-1;r>=0;r--){
        label=dateFromCells(rows[r].slice(start,end));
        if(label)break;
      }
      return {label,start,end,header,rows:rows.slice(h+1).map(row=>row.slice(start,end))};
    }).filter(block=>block.rows.some(row=>plain(row[0])&&!/^(total|nick|nickname)$/.test(normalizeText(row[0]))));
  }

  function entriesFromBlock(block,source){
    const header=block.header;
    const statusIndex=header.findIndex(c=>c==='status'||c==='situacao'||c==='resultado');
    const cargoIndex=header.findIndex(c=>c==='cargo'||c==='funcao');
    const totalIndex=header.findIndex(c=>c==='total'||c.includes('total (%)')||c==='%'||c==='pontos'||c==='pontuacao');
    const motiveIndex=header.findIndex(c=>c==='motivo'||c==='observacao'||c==='obs');
    if(statusIndex<0&&totalIndex<0)return [];
    return block.rows.flatMap(row=>{
      const nick=plain(row[0]);
      const status=statusIndex>=0?plain(row[statusIndex]):'';
      const cargo=cargoIndex>=0?plain(row[cargoIndex]):'';
      const total=totalIndex>=0?plain(row[totalIndex]):'';
      const motivo=motiveIndex>=0?plain(row[motiveIndex]):'';
      if(!nick||/^(total|nick|nickname)$/.test(normalizeText(nick)))return [];
      if(statusIndex>=0&&!status)return [];
      if(statusIndex<0&&!total)return [];
      if(source&&source.roleFilter&&cargoIndex>=0&&!normalizeText(cargo).includes(source.roleFilter))return [];
      const totalValue=total?toNumber(total):(normalizeText(status).includes('destaque')?1:0);
      return [{nick,status:status||'Sem classificação',cargo,total,totalValue,motivo}];
    });
  }

  function parseSheetWeeks(csv,source,month){
    const rows=parseCsv(csv);
    const blocks=findSheetBlocks(rows);
    if(!blocks.length)throw new Error(`A estrutura da fonte ${source.name} mudou: as colunas NICK e STATUS não foram encontradas.`);
    const tokens=MONTH_TOKENS[month]||[];
    const weeks=blocks.map((block,weekIndex)=>{
      const label=block.label||`Semana ${weekIndex+1}`;
      const entries=entriesFromBlock(block,source);
      return {id:`${month}-${weekIndex}-${slug(label)}`,label,month,entries};
    }).filter(week=>week.entries.length>0);
    if(!tokens.length)return weeks;
    const filtered=weeks.filter(week=>tokens.some(token=>new RegExp(`\\b${token}\\b`,'i').test(normalizeText(week.label))));
    return filtered.length?filtered:weeks;
  }

  function parsePerformanceWeeks(csv,source,month){ return parseSheetWeeks(csv,source,month); }
  function parseGroupWeeks(csv,source,month){ return parseSheetWeeks(csv,source,month); }

  function candidatesFromWeek(week,source){
    const eligible=week.entries.filter(entry=>!normalizeText(entry.status).includes('caso especial'));
    const positiveStatus=entry=>/^(regular|excelente|otimo|destaque|melhor)\b/.test(normalizeText(entry.status));
    const negativeStatus=entry=>/^(irregular|negativ|reprov)/.test(normalizeText(entry.status));
    const statusBased=source.kind==='groupweekly'||source.kind==='paste'||source.kind==='weekly';
    const passed=statusBased?eligible.filter(entry=>positiveStatus(entry)||(!negativeStatus(entry)&&plain(entry.total)&&entry.totalValue>=Number(source.threshold||1))):eligible.filter(entry=>entry.totalValue>=Number(source.threshold||1));
    const failed=statusBased?eligible.filter(entry=>negativeStatus(entry)||(!positiveStatus(entry)&&plain(entry.total)&&entry.totalValue<Number(source.threshold||1))):eligible.filter(entry=>entry.totalValue<Number(source.threshold||1));
    const base={sourceId:source.id,sourceName:source.name,periodId:week.label||week.id,periodLabel:week.label,category:'C'};const candidates=[];
    passed.forEach(entry=>candidates.push({...base,nick:entry.nick,label:source.metaLabel,score:entry.totalValue,status:entry.status}));
    failed.forEach(entry=>candidates.push({...base,nick:entry.nick,label:source.negativeLabel,score:entry.totalValue,status:entry.status}));
    if(source.highlightLabel&&source.highlightCount){
      const fixedCount={professores:2,coordenadores:1,graduadores:1}[source.id];
      const chosen=fixedCount?eligible.slice(0,fixedCount):selectHighlights(passed.map(e=>({...e,score:e.totalValue})),source.highlightCount);
      chosen.forEach((entry,index)=>candidates.push({...base,nick:entry.nick,category:'B',label:source.highlightLabel,score:entry.totalValue,status:entry.status,highlight:true,reason:fixedCount?`${index+1}º na ordem da planilha`:'Destaque da fonte'}));
    }
    return candidates;
  }

  function parsePastedTable(text){return String(text||'').split(/\r?\n/).map(line=>line.split('\t').map(plain)).filter(row=>row.some(Boolean));}
  function pastedBlocks(text){
    const rows=parsePastedTable(text);
    const blocks=findSheetBlocks(rows);
    if(!blocks.length)throw new Error('Copie também o cabeçalho NICK e STATUS.');
    return blocks;
  }
  function parsePastedPerformance(text,source,periodId,blockIndex){
    const blocks=pastedBlocks(text);
    if(blocks.length>1&&blockIndex==null)throw new Error('Há vários períodos. Selecione o bloco que deseja processar.');
    const block=blocks[blockIndex??0];if(!block)throw new Error('Nenhum período preenchido foi encontrado.');
    const header=block.header,statusIndex=header.findIndex(c=>c==='status'||c==='situacao'||c==='resultado'),cargoIndex=header.findIndex(c=>c==='cargo'||c==='funcao');
    if(statusIndex<0)throw new Error('O bloco precisa conter NICK e STATUS.');
    if(source.roleFilter&&cargoIndex<0)throw new Error('Copie também a coluna CARGO.');
    const entries=entriesFromBlock(block,source);
    const period=block.label||plain(periodId);if(!period)throw new Error('Informe o período do desempenho.');
    return candidatesFromWeek({id:period,label:period,entries},{...source,kind:'paste'});
  }

  function verdictValue(value){const v=normalizeText(value);if(/aprov|favor|sim/.test(v))return 'approved';if(/reprov|contra|nao/.test(v))return 'rejected';return 'pending';}
  function evaluateProposal(proposal,votes,leaderNicks){const valid=(votes||[]).filter(v=>normalizeText(v.status)!=='rascunho'&&(plain(v.proposalId)===plain(proposal.id)||Number(v.order)===Number(proposal.order)));const leader=valid.find(v=>(leaderNicks||new Set()).has(normalizeNick(v.nick)));if(leader)return verdictValue(leader.verdict||leader.vote||votoValue(leader));let yes=0,no=0;valid.forEach(v=>verdictValue(v.verdict||v.vote||v.voto)==='approved'?yes++:verdictValue(v.verdict||v.vote||v.voto)==='rejected'?no++:0);return yes===no?'pending':yes>no?'approved':'rejected';}
  function votoValue(v){return v.verdict||v.vote||v.voto;}
  function proposalLabel(type,group){const t=normalizeText(type);const suffix=group?' EM GRUPO INTERNO':' NA OUVIDORIA';if(t.includes('sugest'))return 'SUGESTÃO APROVADA'+suffix;if(t.includes('corre'))return 'CORREÇÃO APROVADA'+suffix;return 'PROJETO APROVADO'+suffix;}
  function categoryCode(value){const match=plain(value).match(/\[([A-D])\]/i);return match?match[1].toUpperCase():plain(value).toUpperCase();}
  function removePointType(item){return {...item,active:false};}
  function toSheetRow(entry,now){const row=[now,entry.responsible,entry.nicks,CATEGORY_NAMES[entry.category],'','','','',plain(entry.print)];row[4+'ABCD'.indexOf(entry.category)]=entry.label;return row;}

  const api={findSheetBlocks,pastedBlocks,normalizeNick,splitNicks,selectHighlights,duplicateKey,markDuplicates,groupSelected,parseCsv,parsePerformanceRows,parsePerformanceWeeks,parseGroupWeeks,parsePastedPerformance,candidatesFromWeek,evaluateProposal,proposalLabel,removePointType,toSheetRow,categoryCode,POINT_TYPES,SOURCES,CATEGORY_NAMES};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(!root.document) return;

  const ASSET_BASE = 'https://professoresdapmrcc.github.io/profassets/';
  const ARROW_SVG = '<svg class="pi-tile-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>';

  function addStyle(href,id){if(document.getElementById(id))return;const link=document.createElement('link');link.id=id;link.rel='stylesheet';link.href=href;document.head.appendChild(link);}
  function loadScript(src){return new Promise((resolve,reject)=>{const found=[...document.scripts].find(x=>x.src===src);if(found){if(root.firebase)return resolve();found.addEventListener('load',resolve,{once:true});found.addEventListener('error',reject,{once:true});return;}const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error(`Não foi possível carregar ${src}`));document.head.appendChild(script);});}

  function applyTheme(theme){
    const next=theme==='light'?'light':'dark';
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem('pi-theme',next);}catch{}
    const icon=document.querySelector('#pi-theme-toggle i');
    if(icon)icon.className=next==='dark'?'fa-solid fa-sun':'fa-solid fa-moon';
  }

  function initTheme(){
    let saved='';
    try{saved=localStorage.getItem('pi-theme')||'';}catch{}
    const initial=saved||document.documentElement.dataset.theme||'dark';
    applyTheme(initial);
  }

  function mountShell(){
    addStyle('https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Poppins:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap','pi-fonts');
    addStyle('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css','pi-icons');
    addStyle(`${ASSET_BASE}pontosinternos.css`,'pi-styles');
    let rootNode=document.getElementById('pi-root');if(!rootNode){rootNode=document.createElement('div');rootNode.id='pi-root';document.body.appendChild(rootNode);}
    rootNode.innerHTML=`
      <div id="pi-app" class="pi-shell">
        <header class="pi-topbar">
          <div class="pi-topbar-inner">
            <div class="pi-topbar-left">
              <button id="pi-menu-toggle" class="pi-icon-button pi-mobile-only" type="button" aria-label="Abrir menu"><i class="fa-solid fa-bars"></i></button>
              <button class="pi-brand" type="button" data-go-overview>
                <span class="pi-brand-mark"><i class="fa-solid fa-award"></i></span>
                <span><strong>NEXUS PROF</strong><small>Companhia dos Professores</small></span>
              </button>
              <span class="pi-topbar-divider" aria-hidden="true"></span>
              <span id="pi-crumb" class="pi-page-crumb">Visão geral</span>
            </div>
            <div class="pi-topbar-actions">
              <div id="pi-sheet-state" class="pi-source-state" data-state="loading">
                <i class="fa-solid fa-spinner"></i>
                <span><small>Planilha</small><strong id="pi-sheet-state-text">Conectando...</strong></span>
              </div>
              <button id="pi-theme-toggle" class="pi-icon-button" type="button" title="Alternar tema" aria-label="Alternar tema"><i class="fa-solid fa-sun"></i></button>
              <div class="pi-user-chip">
                <span><strong id="pi-user-name">Carregando...</strong><small id="pi-user-role">Responsável</small></span>
                <div id="pi-user-avatar" class="pi-avatar-box">?</div>
              </div>
            </div>
          </div>
        </header>

        <aside id="pi-sidebar" class="pi-sidebar" aria-label="Navegação principal">
          <div class="pi-sidebar-inner">
            <div class="pi-drawer-brand">
              <span class="pi-brand-mark"><i class="fa-solid fa-award"></i></span>
              <span><strong>NEXUS PROF</strong><small>Pontos Internos</small></span>
            </div>
            <nav class="pi-sidebar-nav" aria-label="Áreas da Central">
              <button class="pi-nav-item active" type="button" data-view="overview"><i class="fa-solid fa-table-cells-large"></i><span>Visão geral</span></button>
              <button class="pi-nav-item" type="button" data-view="generate"><i class="fa-solid fa-wand-magic-sparkles"></i><span>Gerar</span><b id="pi-nav-count" class="pi-nav-count" hidden>0</b></button>
              <button class="pi-nav-item" type="button" data-view="manual"><i class="fa-solid fa-pen-to-square"></i><span>Manual</span></button>
              <button class="pi-nav-item" type="button" data-view="history"><i class="fa-solid fa-clock-rotate-left"></i><span>Histórico</span></button>
              <button class="pi-nav-item" type="button" data-view="settings"><i class="fa-solid fa-gear"></i><span>Configurações</span></button>
            </nav>
            <div class="pi-nav-badge-right"><i class="fa-solid fa-shield-halved"></i> Central de Pontos Internos</div>
          </div>
        </aside>
        <button id="pi-sidebar-overlay" class="pi-sidebar-overlay" type="button" aria-label="Fechar menu"></button>

        <div class="pi-stage">
          <main class="pi-page">
            <div id="pi-alert" class="pi-alert" role="status" aria-live="polite" tabindex="-1" hidden></div>

            <section class="pi-view active" data-panel="overview">
              <div class="pi-overview-top">
                <div class="pi-overview-title">
                  <p class="pi-eyebrow">PONTOS INTERNOS · NEXUS</p>
                  <h1>Lançamentos sem retrabalho.</h1>
                  <p>Selecione uma lista abaixo para importar o desempenho, conferir duplicidades e enviar direto para a planilha oficial.</p>
                </div>
                <div class="pi-queue-bar">
                  <div class="pi-queue-stat"><small>Na prévia</small><strong id="pi-overview-pending">0 itens</strong></div>
                  <span class="pi-queue-divider" aria-hidden="true"></span>
                  <div class="pi-queue-stat"><small>Último envio</small><strong id="pi-overview-last">Nenhum</strong></div>
                </div>
              </div>

              <div id="pi-bento-sources" class="pi-bento-sources"></div>

              <div class="pi-bento-bottom">
                <button id="pi-spotlight-card" class="pi-summary-card pi-spotlight" type="button">
                  <div class="pi-tile-top">
                    <span class="pi-tile-icon"><i id="pi-spotlight-icon" class="fa-solid fa-pen-to-square"></i></span>
                    <span id="pi-spotlight-pill" class="pi-spotlight-pill">Adicionar avulso →</span>
                  </div>
                  <div class="pi-tile-body">
                    <small id="pi-spotlight-kicker">REGISTRO AVULSO · PLANILHA</small>
                    <strong id="pi-spotlight-title">Lançamento Manual</strong>
                    <em id="pi-spotlight-status">Nicks individuais ou em lote</em>
                  </div>
                </button>

                <div class="pi-panel">
                  <div class="pi-panel-header">
                    <div>
                      <p class="pi-eyebrow">FLUXO OPERACIONAL</p>
                      <h2>Quatro etapas rápidas</h2>
                    </div>
                  </div>
                  <ol class="pi-flow-list">
                    <li><b>01</b><span><strong>Escolha a lista</strong><small>Clique em um card acima ou alterne a fonte na aba Gerar.</small></span></li>
                    <li><b>02</b><span><strong>CSV ou colagem</strong><small>Puxe os períodos direto da planilha ou cole a tabela copiada.</small></span></li>
                    <li><b>03</b><span><strong>Confira duplicidades</strong><small>Cruzamento automático com o histórico e a planilha atual.</small></span></li>
                    <li><b>04</b><span><strong>Envie à planilha</strong><small>Os itens selecionados são agrupados e gravados com recibo.</small></span></li>
                  </ol>
                </div>
              </div>
            </section>

            <section class="pi-view" data-panel="generate">
              <div class="pi-view-header">
                <div>
                  <p class="pi-eyebrow">IMPORTAÇÃO &amp; CONFERÊNCIA</p>
                  <h1>Gerar lançamentos</h1>
                  <p>Selecione o período direto do CSV da planilha ou cole a tabela para validar antes do envio.</p>
                </div>
                <div id="pi-active-source-chip" class="pi-hero-chip">
                  <span class="pi-chip-icon"><i class="fa-solid fa-award"></i></span>
                  <span><small>Lista ativa</small><strong id="pi-active-source-name">Professores</strong></span>
                </div>
              </div>

              <div class="pi-metric-grid" aria-label="Resumo da prévia">
                <span><small>Total na prévia</small><strong id="pi-kpi-total">0</strong></span>
                <span class="is-accent"><small>Selecionados</small><strong id="pi-kpi-selected">0</strong></span>
                <span class="is-success"><small>Novos</small><strong id="pi-kpi-new">0</strong></span>
                <span class="is-accent"><small>Destaques</small><strong id="pi-kpi-highlights">0</strong></span>
                <span class="is-warning"><small>Duplicados</small><strong id="pi-kpi-duplicates">0</strong></span>
              </div>

              <div class="pi-grid-generate">
                <aside class="pi-panel pi-source-card">
                  <div class="pi-panel-header">
                    <div class="pi-panel-title-wrap"><span class="pi-step-badge">01</span><h2>Origem</h2></div>
                  </div>
                  <label>Lista<select id="pi-source"></select></label>

                  <div id="pi-csv-fields" hidden>
                    <label>Período da planilha (CSV)
                      <div class="pi-inline-select-row">
                        <select id="pi-csv-week"></select>
                        <button id="pi-reload-csv" class="pi-quiet" type="button" title="Recarregar períodos do CSV" aria-label="Recarregar períodos do CSV"><i class="fa-solid fa-rotate"></i></button>
                      </div>
                    </label>
                    <p id="pi-csv-hint" class="pi-help" style="margin:0 0 12px"></p>
                  </div>

                  <div id="pi-paste-fields">
                    <label id="pi-block-label" hidden>Período identificado<select id="pi-block"></select></label>
                    <label>Período do desempenho<input id="pi-period-text" type="text" placeholder="Ex.: 29 Nov. 2026 a 05 Dez. 2026"></label>
                    <label>Cole o desempenho<textarea id="pi-performance-paste" rows="10" placeholder="Copie a tabela incluindo os cabeçalhos NICK, STATUS e, quando existir, CARGO e TOTAL."></textarea></label>
                    <p class="pi-help" style="margin:0 0 12px">Cole os cabeçalhos e todas as linhas na ordem original. Professores: os dois primeiros são destaque. Coordenadores e graduadores: o primeiro.</p>
                  </div>

                  <div id="pi-proposal-mode" hidden>
                    <label>Lote de propostas
                      <select id="pi-proposal-mode-select">
                        <option value="latest">Último lote com backup</option>
                        <option value="partial">Resultado parcial da votação atual</option>
                      </select>
                    </label>
                  </div>

                  <button id="pi-generate" class="pi-primary" type="button"><i class="fa-solid fa-bolt"></i> Gerar prévia</button>
                  <button id="pi-toggle-input-mode" class="pi-quiet" type="button" style="width:100%;margin-top:8px" hidden>Colar tabela manualmente</button>
                  <p class="pi-help">A Central não calcula pontos: envia o rótulo exato e a própria planilha faz a conversão.</p>
                </aside>

                <section class="pi-panel pi-preview-card">
                  <div class="pi-panel-header">
                    <div class="pi-panel-title-wrap"><span class="pi-step-badge">02</span><h2>Conferência</h2></div>
                    <div class="pi-actions">
                      <button id="pi-select-new" class="pi-quiet" type="button">Marcar novos</button>
                      <button id="pi-clear-selection" class="pi-quiet" type="button">Desmarcar</button>
                    </div>
                  </div>
                  <div id="pi-preview-empty" class="pi-empty">
                    <i class="fa-solid fa-inbox"></i>
                    <strong>Nenhuma prévia gerada</strong>
                    <span>Escolha a fonte ao lado e clique em “Gerar prévia”.</span>
                  </div>
                  <label class="pi-search">Buscar na prévia<input id="pi-search" type="search" placeholder="Nickname ou tipo de ponto"></label>
                  <div id="pi-preview" class="pi-preview"></div>
                  <div id="pi-submit-bar" class="pi-submit-bar" hidden>
                    <div><strong id="pi-selected-count">0 selecionados</strong><span id="pi-group-count">0 linhas serão criadas</span></div>
                    <button id="pi-submit" class="pi-primary" type="button"><i class="fa-solid fa-paper-plane"></i> Enviar à planilha</button>
                  </div>
                </section>
              </div>
            </section>

            <section class="pi-view" data-panel="manual">
              <div class="pi-view-header">
                <div>
                  <p class="pi-eyebrow">LANÇAMENTO AVULSO</p>
                  <h1>Novo lançamento manual</h1>
                  <p>Adicione pontos individuais ou em lote direto para a fila de conferência.</p>
                </div>
              </div>
              <div class="pi-panel pi-form-card">
                <div class="pi-panel-header">
                  <div class="pi-panel-title-wrap"><span class="pi-step-badge">+</span><h2>Dados do lançamento</h2></div>
                </div>
                <div class="pi-form-grid">
                  <label class="pi-span-2">Nicks<textarea id="pi-manual-nicks" rows="5" placeholder="Um por linha ou separados por / "></textarea><small>A grafia será preservada.</small></label>
                  <label>Categoria
                    <select id="pi-manual-category">
                      <option value="A">[A] OUVIDORIA</option>
                      <option value="B">[B] DESTAQUE</option>
                      <option value="C">[C] HIERARQUIA &amp; METAS</option>
                      <option value="D">[D] DIVERSOS</option>
                    </select>
                  </label>
                  <label>Tipo de ponto<select id="pi-manual-label"></select></label>
                  <label class="pi-span-2">Print (opcional)<input id="pi-manual-print" type="url" placeholder="https://..."></label>
                </div>
                <button id="pi-add-manual" class="pi-primary" type="button"><i class="fa-solid fa-plus"></i> Adicionar à prévia</button>
              </div>
            </section>

            <section class="pi-view" data-panel="history">
              <div class="pi-view-header">
                <div>
                  <p class="pi-eyebrow">AUDITORIA &amp; RECIBOS</p>
                  <h1>Histórico de envios</h1>
                  <p>Registros recentes gravados na planilha oficial e usados para prevenir duplicidades.</p>
                </div>
                <button id="pi-refresh-history" class="pi-quiet" type="button"><i class="fa-solid fa-rotate"></i> Atualizar</button>
              </div>
              <div class="pi-panel">
                <div class="pi-panel-header">
                  <div class="pi-panel-title-wrap"><span class="pi-step-badge"><i class="fa-solid fa-clock"></i></span><h2>Últimos recibos</h2></div>
                </div>
                <div id="pi-history" class="pi-list pi-empty">Nenhum envio registrado.</div>
              </div>
            </section>

            <section class="pi-view" data-panel="settings">
              <div class="pi-view-header">
                <div>
                  <p class="pi-eyebrow">ADMINISTRAÇÃO</p>
                  <h1>Configurações da Central</h1>
                  <p>Gerencie os rótulos aceitos pela planilha, credenciais do Apps Script e links CSV das fontes.</p>
                </div>
              </div>
              <div class="pi-settings-grid">
                <div class="pi-panel">
                  <div class="pi-panel-header"><div class="pi-panel-title-wrap"><span class="pi-step-badge"><i class="fa-solid fa-table-list"></i></span><h2>Tipos de ponto</h2></div></div>
                  <form id="pi-type-form" class="pi-inline-form">
                    <input id="pi-type-id" type="hidden">
                    <select id="pi-type-category"><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option></select>
                    <input id="pi-type-label" required placeholder="Nome exatamente como na planilha">
                    <button class="pi-primary" type="submit">Salvar</button>
                  </form>
                  <div id="pi-types" class="pi-list"></div>
                </div>

                <div class="pi-panel">
                  <div class="pi-panel-header"><div class="pi-panel-title-wrap"><span class="pi-step-badge"><i class="fa-solid fa-link"></i></span><h2>Integração</h2></div></div>
                  <form id="pi-integration-form" class="pi-stack">
                    <label>URL do Apps Script<input id="pi-endpoint" type="url" placeholder="https://script.google.com/macros/s/.../exec"></label>
                    <label>Chave de acesso<input id="pi-access-key" type="password" autocomplete="off"></label>
                    <button class="pi-primary" type="submit">Salvar integração</button>
                  </form>
                </div>

                <div class="pi-panel pi-span-2">
                  <div class="pi-panel-header"><div class="pi-panel-title-wrap"><span class="pi-step-badge"><i class="fa-solid fa-database"></i></span><h2>Planilhas das fontes (CSV)</h2></div></div>
                  <p class="pi-help" style="margin:0 0 14px">Cole o link ou ID da planilha pública de cada lista para puxar os períodos automaticamente via CSV.</p>
                  <div id="pi-sources" class="pi-list"></div>
                </div>
              </div>
            </section>

            <footer class="pi-footer"><strong>NEXUS PROF</strong> · Central de Pontos Internos · Companhia dos Professores</footer>
          </main>
        </div>
      </div>
      <div id="pi-loading" class="pi-loading"><div class="pi-spinner"></div><strong>Preparando a Central...</strong></div>`;
    initTheme();
  }

  async function loadDependencies(){if(root.firebase)return;await loadScript('https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js');await loadScript('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js');await loadScript('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore-compat.js');}

  const defaultTypes=()=>POINT_TYPES.map(([category,label])=>({id:`${category.toLowerCase()}-${slug(label)}`,category,label,active:true}));
  const S={db:null,user:'Responsável',profile:null,types:defaultTypes(),sources:[...SOURCES],candidates:[],history:[],sheetRows:[],loadedWeeks:[],loadedSource:'',forcePaste:false,config:{},busy:false};
  const $=id=>document.getElementById(id); const esc=v=>plain(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  function readLocalJson(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback;}catch{return fallback;}}
  function writeLocalJson(key,val){try{localStorage.setItem(key,JSON.stringify(val));}catch{}}

  function formatTimestamp(ts){
    if(!ts)return '';
    const date=typeof ts.toDate==='function'?ts.toDate():new Date(ts);
    if(Number.isNaN(date.getTime()))return '';
    return date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  }

  function sourceEmblemHtml(source){
    if(source&&source.icon)return `<img src="${esc(source.icon)}" alt="${esc(source.name)}" loading="lazy">`;
    return `<i class="${esc((source&&source.faIcon)||'fa-solid fa-award')}"></i>`;
  }

  function setSheetState(state,text){
    const box=$('pi-sheet-state'),label=$('pi-sheet-state-text');
    if(!box||!label)return;
    box.dataset.state=state;
    const icon=box.querySelector('i');
    if(icon)icon.className=state==='ready'?'fa-solid fa-circle-check':state==='error'?'fa-solid fa-circle-exclamation':'fa-solid fa-spinner';
    label.textContent=text;
  }

  function setUserAvatar(nick){
    const box=$('pi-user-avatar');
    if(!box)return;
    const initial=plain(nick).slice(0,1).toUpperCase()||'?';
    if(!nick||nick==='Responsável'){box.textContent=initial;return;}
    const img=document.createElement('img');
    img.src=`https://www.habbo.com.br/habbo-imaging/avatarimage?user=${encodeURIComponent(nick)}&direction=4&head_direction=3&img_format=png&gesture=sml&headonly=1&size=m`;
    img.alt=nick;
    img.onerror=()=>{box.textContent=initial;};
    box.innerHTML='';
    box.appendChild(img);
  }

  function alertUser(message,type=''){const el=$('pi-alert');if(!el)return;el.textContent=message;el.className='pi-alert '+type;el.hidden=false;clearTimeout(alertUser.timer);el.setAttribute('role',type==='error'?'alert':'status');if(type==='error')el.focus();}

  function renderOverview(){
    const grid=$('pi-bento-sources');
    if(!grid)return;
    const pendingBySource=new Map();
    S.candidates.forEach(c=>pendingBySource.set(c.sourceId,(pendingBySource.get(c.sourceId)||0)+1));
    const latestBySource=new Map();
    S.history.forEach(rec=>{
      (rec.sourceIds||[]).forEach(sid=>{if(!latestBySource.has(sid))latestBySource.set(sid,rec);});
    });

    grid.innerHTML=S.sources.map(src=>{
      const pending=pendingBySource.get(src.id)||0;
      const latest=latestBySource.get(src.id);
      const lastDate=latest?formatTimestamp(latest.createdAt):'';
      const stateClass=pending?'has-pending':latest?'has-recent':'';
      const statusText=pending
        ? `${pending} ${pending===1?'item na prévia':'itens na prévia'}`
        : latest
          ? `Último envio${lastDate?' · '+lastDate:''}`
          : src.sheetId
            ? 'Planilha CSV vinculada'
            : 'Aguardando dados';
      return `<button class="pi-summary-card ${stateClass}" type="button" data-open-source="${esc(src.id)}">
        <div class="pi-tile-top">
          <span class="pi-tile-icon">${sourceEmblemHtml(src)}</span>
          ${ARROW_SVG}
        </div>
        <div class="pi-tile-body">
          <small>${esc(src.subtitle||(src.kind==='proposals'?'Votação do Conselho':'Desempenho semanal'))}</small>
          <strong>${esc(src.name)}</strong>
          <em>${esc(statusText)}</em>
        </div>
      </button>`;
    }).join('');

    const totalPending=S.candidates.length;
    const pendingEl=$('pi-overview-pending');
    if(pendingEl)pendingEl.textContent=`${totalPending} ${totalPending===1?'item':'itens'}`;
    const lastEl=$('pi-overview-last');
    if(lastEl){
      const latest=S.history[0];
      lastEl.textContent=latest?(formatTimestamp(latest.createdAt)||`${(latest.groups||[]).length} linhas`):'Nenhum';
    }

    const spot=$('pi-spotlight-card');
    if(spot){
      const hasQueue=totalPending>0;
      spot.classList.toggle('ready-queue',hasQueue);
      spot.dataset.action=hasQueue?'generate':'manual';
      $('pi-spotlight-icon').className=hasQueue?'fa-solid fa-paper-plane':'fa-solid fa-pen-to-square';
      $('pi-spotlight-pill').textContent=hasQueue?'Ir para conferência →':'Adicionar avulso →';
      $('pi-spotlight-kicker').textContent=hasQueue?'FILA PRONTA · ENVIO':'REGISTRO AVULSO · PLANILHA';
      $('pi-spotlight-title').textContent=hasQueue?'Conferência Pendente':'Lançamento Manual';
      const sel=S.candidates.filter(x=>x.selected).length;
      $('pi-spotlight-status').textContent=hasQueue?`${sel} de ${totalPending} selecionados`:'Nicks individuais ou em lote';
    }
  }

  function updateActiveSourceChip(){
    const select=$('pi-source');
    const source=S.sources.find(x=>x.id===(select&&select.value))||S.sources[0];
    const chip=$('pi-active-source-chip');
    if(!chip||!source)return;
    const iconBox=chip.querySelector('.pi-chip-icon');
    if(iconBox)iconBox.innerHTML=sourceEmblemHtml(source);
    $('pi-active-source-name').textContent=source.name;
  }

  async function detectForumUser(){
    try{
      const fromPage=root._userdata&&root._userdata.username;
      if(root._userdata&&root._userdata.session_logged_in&&fromPage&&!/^(Anonymous|Convidado|Guest)$/i.test(fromPage))return plain(fromPage);
      if(!/(^|\.)policiarcc\.com$/i.test(location.hostname))return '';
      const response=await fetch('/forum',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(!response.ok)return '';
      const html=await response.text();
      const logged=html.match(/_userdata\s*\[\s*["']session_logged_in["']\s*\]\s*=\s*(\d)/i);
      const match=html.match(/_userdata\s*\[\s*["']username["']\s*\]\s*=\s*["']([^"']+)["']/i)||html.match(/_userdata\.username\s*=\s*["']([^"']+)["']/i);
      if(!logged||logged[1]!=='1'||!match||/^(Anonymous|Convidado|Guest)$/i.test(match[1]))return '';
      const decoder=document.createElement('textarea');decoder.innerHTML=match[1];return plain(decoder.value);
    }catch{return '';}
  }
  function profileNick(user){return plain(user.name||user.nick||user.nickname||user.usuario||user.username||user.nome);}
  async function loadUserInfo(){
    const nick=await detectForumUser();
    if(nick)S.user=nick;
    try{
      if(nick&&S.db){
        const snap=await S.db.collection('users').get();
        const matches=snap.docs.map(d=>({id:d.id,...d.data()})).filter(u=>normalizeNick(profileNick(u))===normalizeNick(nick));
        S.profile=matches.find(u=>normalizeText(u.status)==='ativo')||matches[0]||null;
      }
    }catch{}
  }

  async function loadConfig(){
    const localCfg=readLocalJson('pi-config',{});
    const localSheets=readLocalJson('pi-source-sheets',{});
    S.config={...localCfg};
    S.types=defaultTypes();
    S.sources=SOURCES.map(s=>({...s,sheetId:plain(localSheets[s.id]||s.sheetId)}));
    try{
      const rootRef=S.db.doc(CONFIG_PATH);
      const [rootSnap,types,sources]=await Promise.all([rootRef.get(),rootRef.collection('tipos').get(),rootRef.collection('fontes').get()]);
      if(rootSnap.exists)S.config={...S.config,...rootSnap.data()};
      if(!types.empty)S.types=types.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.category.localeCompare(b.category)||a.label.localeCompare(b.label));
      if(!sources.empty){
        const sourceMap=new Map(sources.docs.map(d=>[d.id,{id:d.id,...d.data()}]));
        S.sources=SOURCES.map(seedSource=>{
          const stored=sourceMap.get(seedSource.id);
          const sheetId=plain(localSheets[seedSource.id]||(stored&&stored.sheetId)||seedSource.sheetId);
          return stored?{...seedSource,...stored,sheetId,icon:stored.icon||seedSource.icon,faIcon:stored.faIcon||seedSource.faIcon,subtitle:stored.subtitle||seedSource.subtitle}:{...seedSource,sheetId};
        }).filter(x=>x.active!==false);
      }
    }catch{}
    renderConfig();
  }
  async function audit(action,target,before,after){try{return await S.db.doc(CONFIG_PATH).collection('auditoria').add({action,target,before:before||null,after:after||null,author:S.user,createdAt:firebase.firestore.FieldValue.serverTimestamp()});}catch{return null;}}
  function renderConfig(){
    const prevSource=$('pi-source')?$('pi-source').value:'';
    $('pi-source').innerHTML=S.sources.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
    if(prevSource&&S.sources.some(x=>x.id===prevSource))$('pi-source').value=prevSource;
    $('pi-types').innerHTML=S.types.map(x=>`<div class="pi-list-row"><div class="pi-list-row-lead"><div><strong>${esc(x.label)}</strong><small>Categoria ${x.category} · ${x.active===false?'Inativo':'Ativo'}</small></div></div><div class="pi-row-actions"><button class="pi-quiet" type="button" data-edit-type="${esc(x.id)}">Editar</button><button class="pi-quiet" type="button" data-toggle-type="${esc(x.id)}">${x.active===false?'Ativar':'Desativar'}</button></div></div>`).join('');
    $('pi-sources').innerHTML=S.sources.filter(x=>x.kind!=='proposals').map(x=>`<div class="pi-list-row pi-source-config-row"><div class="pi-list-row-lead"><span class="pi-list-emblem">${sourceEmblemHtml(x)}</span><div><strong>${esc(x.name)}</strong><small>${esc(x.subtitle||x.kind)}</small></div></div><div class="pi-source-sheet-form"><input type="text" data-sheet-input="${esc(x.id)}" value="${esc(x.sheetId||'')}" placeholder="Cole o link ou ID da planilha"><button class="pi-quiet" type="button" data-save-sheet="${esc(x.id)}">Salvar</button></div></div>`).join('');
    $('pi-endpoint').value=plain(S.config.endpoint)||DEFAULT_ENDPOINT; $('pi-access-key').value=plain(S.config.accessKey); fillManualLabels(); updateActiveSourceChip(); renderOverview();
  }
  function fillManualLabels(){const category=$('pi-manual-category').value;$('pi-manual-label').innerHTML=S.types.filter(x=>x.active!==false&&x.category===category).map(x=>`<option value="${esc(x.label)}">${esc(x.label)}</option>`).join('');}
  function csvUrl(source){return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(source.sheetId)}/gviz/tq?tqx=out:csv&gid=${encodeURIComponent(source.gid||0)}&_=${Date.now()}`;}
  function monthCandidates(){const result=[];const date=new Date();for(let offset=0;offset<12;offset++){const value=new Date(date.getFullYear(),date.getMonth()-offset,1);result.push({month:MONTHS[value.getMonth()],year:value.getFullYear()});}return result;}
  async function loadWeeklySource(source){
    const sheetId=extractSheetId(source&&source.sheetId);
    if(!sheetId)return [];
    const collected=[];
    let checkedMonths=0;
    for(const period of monthCandidates()){
      if(checkedMonths>=2&&collected.length)break;
      const url=`https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(period.month)}&_=${Date.now()}`;
      try{
        const response=await fetch(url);
        if(!response.ok)continue;
        const csv=await response.text();
        if(/^\s*<!doctype html/i.test(csv))continue;
        const weeks=parseSheetWeeks(csv,source,period.month);
        if(weeks.length){
          collected.push(...weeks.map(week=>({...week,year:period.year})));
          checkedMonths++;
        }
      }catch(error){
        if(offsetIsCurrentStructureError(error))console.warn(error.message);
      }
    }
    return collected;
  }
  function offsetIsCurrentStructureError(error){return /estrutura da fonte/i.test(String(error&&error.message));}

  async function syncSourceMode(forceRefresh=false){
    const source=S.sources.find(x=>x.id===$('pi-source').value);
    if(!source)return;
    updateActiveSourceChip();
    const isProposals=source.kind==='proposals';
    const hasSheet=!isProposals&&Boolean(extractSheetId(source.sheetId));
    const useCsv=hasSheet&&!S.forcePaste;

    $('pi-proposal-mode').hidden=!isProposals;
    $('pi-csv-fields').hidden=!useCsv;
    $('pi-paste-fields').hidden=isProposals||useCsv;

    const toggleBtn=$('pi-toggle-input-mode');
    if(toggleBtn){
      toggleBtn.hidden=!hasSheet;
      toggleBtn.textContent=useCsv?'Colar tabela manualmente':'Usar planilha CSV vinculada';
    }

    if(!useCsv)return;

    const weekSelect=$('pi-csv-week');
    const hint=$('pi-csv-hint');
    if(!forceRefresh&&S.loadedSource===source.id&&S.loadedWeeks.length){
      weekSelect.innerHTML=S.loadedWeeks.map((w,i)=>`<option value="${i}">${esc(w.month)} · ${esc(w.label)} (${w.entries.length})</option>`).join('');
      if(hint)hint.textContent=`${S.loadedWeeks.length} período(s) lido(s) diretamente do CSV.`;
      return;
    }

    weekSelect.innerHTML='<option value="">Carregando períodos...</option>';
    weekSelect.disabled=true;
    if(hint)hint.textContent='Lendo abas mensais da planilha...';
    try{
      const weeks=await loadWeeklySource(source);
      S.loadedSource=source.id;
      S.loadedWeeks=weeks;
      if(!weeks.length){
        weekSelect.innerHTML='<option value="">Nenhum período encontrado</option>';
        if(hint)hint.textContent='Não foi possível ler períodos desta planilha. Verifique se ela está pública ou cole manualmente.';
      }else{
        weekSelect.innerHTML=weeks.map((w,i)=>`<option value="${i}">${esc(w.month)} · ${esc(w.label)} (${w.entries.length})</option>`).join('');
        if(hint)hint.textContent=`${weeks.length} período(s) encontrado(s) no CSV.`;
      }
    }finally{
      weekSelect.disabled=false;
    }
  }

  async function loadProposals(mode){
    const proposalRoot=S.db.collection('nexus_config').doc('Propostas');
    const usersSnap=await S.db.collection('users').get();
    const leaders=new Set(usersSnap.docs.map(d=>d.data()).filter(user=>/(lider|admin)/.test(normalizeText(user.cargo))).map(user=>normalizeNick(profileNick(user))));
    let rawProposals=[],rawVotes=[],periodId='ciclo-atual';
    if(mode==='latest'){
      const backups=await S.db.collection('nexus_config').doc('backup_respostas').collection('historico').get();
      const ordered=backups.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>{const time=value=>value&&typeof value.toMillis==='function'?value.toMillis():Date.parse(value)||0;return time(b.timestamp||b.criadoEm)-time(a.timestamp||a.criadoEm)||plain(b.id).localeCompare(plain(a.id));});
      const latest=ordered[0];if(!latest)throw new Error('Nenhum lote de propostas com backup foi encontrado.');rawProposals=latest.propostas||[];rawVotes=latest.votos||[];periodId=plain(latest.nome_backup||latest.data_formatada||latest.id);
    }else{
      const [proposalsSnap,votesSnap]=await Promise.all([proposalRoot.collection('lista_propostas').get(),proposalRoot.collection('votos_conselho').get()]);rawProposals=proposalsSnap.docs.map(d=>({id:d.id,...d.data()}));rawVotes=votesSnap.docs.map(d=>({id:d.id,...d.data()}));
    }
    const votes=rawVotes.map((data,index)=>({id:plain(data.id)||String(index),...data,order:Number(data.Ordem??data.ordem)||0,nick:plain(data.Nick??data.nick),verdict:plain(data.Veredito??data.veredito)})).filter(v=>normalizeText(v.status)!=='rascunho');
    const proposals=rawProposals.map((data,index)=>({id:plain(data.id)||String(data.ordem??data.Ordem??index),...data,order:Number(data.ordem??data.Ordem)||Number(data.id)||0,autor:plain(data.autor??data.Autor),tipo:plain(data.tipo??data.Categoria)}));
    return proposals.flatMap(proposal=>evaluateProposal(proposal,votes,leaders)==='approved'?[{nick:proposal.autor,sourceId:'propostas',sourceName:'Propostas',periodId,category:'A',label:proposalLabel(proposal.tipo,proposal.grupoInterno),partial:mode==='partial'}]:[]).filter(item=>item.nick);
  }
  async function loadSheetRows(){
    const endpoint=plain(S.config.endpoint)||DEFAULT_ENDPOINT;
    setSheetState('loading','Consultando...');
    try{
      const url=new URL(endpoint);url.searchParams.set('action','listRows');url.searchParams.set('accessKey',S.config.accessKey||'');
      const data=await fetch(url.toString()).then(r=>r.json());
      if(!data.ok)throw new Error(data.error||'Consulta recusada');
      const rows=data.rows||[];
      setSheetState('ready',`${rows.length} linhas lidas`);
      return rows;
    }catch{
      setSheetState('error','Erro de conexão');
      throw new Error('Não foi possível verificar duplicidades na planilha. Confira a integração e tente novamente.');
    }
  }
  async function generate(){
    const source=S.sources.find(x=>x.id===$('pi-source').value);
    if(!source)return;
    setBusy(true);
    try{
      let candidates=[];
      const hasSheet=source.kind!=='proposals'&&Boolean(extractSheetId(source.sheetId));
      const useCsv=hasSheet&&!S.forcePaste;
      if(source.kind==='proposals'){
        candidates=await loadProposals($('pi-proposal-mode-select').value);
      }else if(useCsv){
        const idx=$('pi-csv-week').value;
        const week=idx!==''?S.loadedWeeks[Number(idx)]:null;
        if(!week)throw new Error('Selecione um período válido carregado do CSV.');
        candidates=candidatesFromWeek(week,source);
      }else{
        const pasted=$('pi-performance-paste').value,period=plain($('pi-period-text').value);
        const choice=$('pi-block').value;
        candidates=parsePastedPerformance(pasted,source,period,choice===''?undefined:Number(choice));
      }
      S.sheetRows=await loadSheetRows();
      candidates=markDuplicates(candidates,S.history,S.sheetRows);
      S.candidates=candidates;
      renderPreview();
      if(!candidates.length)alertUser('Nenhum lançamento pontuável foi identificado. Casos especiais e cargos diferentes da lista são ignorados.');
      else alertUser(`${candidates.length} lançamentos encontrados para conferência.`,'success');
    }catch(error){
      alertUser(error.message||'Não foi possível interpretar os dados da fonte.','error');
    }finally{
      setBusy(false);
    }
  }
  function renderPreview(){const target=$('pi-preview'),empty=$('pi-preview-empty'),bar=$('pi-submit-bar');empty.style.display=S.candidates.length?'none':'flex';target.innerHTML=S.candidates.map((x,i)=>`<label class="pi-candidate ${x.duplicate?'duplicate':''} ${x.highlight?'pi-highlight':''}"><input type="checkbox" data-candidate="${i}" ${x.selected?'checked':''}><div><strong>${esc(x.nick)}</strong><small>${esc(x.label)} · ${esc(x.sourceName||x.sourceId)} · ${esc(x.periodId)}</small>${x.highlight?`<small class="pi-highlight-reason">${esc(x.reason||'Destaque')} · Total: ${esc(x.score)} · ${esc(x.status)}</small>`:''}${x.duplicate?`<small>Já encontrado${x.duplicate==='exact'?' neste mesmo período e fonte':' na planilha atual'}.</small>`:''}</div><span class="pi-badge ${x.duplicate?'duplicate':'new'}">${x.duplicate?'Duplicado':'Novo'}</span></label>`).join('');bar.hidden=!S.candidates.length;filterPreview();updateCounts();}
  function filterPreview(){const query=normalizeText($('pi-search').value);document.querySelectorAll('#pi-preview .pi-candidate').forEach(row=>row.hidden=!normalizeText(row.textContent).includes(query));}
  function detectBlocks(){
    try{const blocks=pastedBlocks($('pi-performance-paste').value);$('pi-block-label').hidden=!blocks.length;$('pi-block').innerHTML=(blocks.length>1?'<option value="">Selecione o período</option>':'')+blocks.map((b,i)=>`<option value="${i}">${esc(b.label||`Bloco ${i+1} — informe o período abaixo`)}</option>`).join('');$('pi-period-text').value=blocks.length===1?blocks[0].label:'';}
    catch{$('pi-block-label').hidden=true;$('pi-block').innerHTML='';}
  }
  function updateCounts(){
    const total=S.candidates.length;
    const selected=S.candidates.filter(x=>x.selected);
    const groups=groupSelected(selected).length;
    const duplicates=S.candidates.filter(x=>x.duplicate).length;
    const highlights=S.candidates.filter(x=>x.highlight).length;
    const fresh=total-duplicates;
    $('pi-selected-count').textContent=`${selected.length} selecionado${selected.length===1?'':'s'}`;
    $('pi-group-count').textContent=`${groups} linha${groups===1?'':'s'} será${groups===1?'':'ão'} criada${groups===1?'':'s'}`;
    $('pi-submit').disabled=!selected.length||S.busy;
    $('pi-kpi-total').textContent=String(total);
    $('pi-kpi-selected').textContent=String(selected.length);
    $('pi-kpi-new').textContent=String(fresh);
    $('pi-kpi-highlights').textContent=String(highlights);
    $('pi-kpi-duplicates').textContent=String(duplicates);
    const navCount=$('pi-nav-count');
    if(navCount){navCount.textContent=String(total);navCount.hidden=!total;}
    renderOverview();
  }
  function addManual(){const nicks=splitNicks($('pi-manual-nicks').value),category=$('pi-manual-category').value,label=$('pi-manual-label').value,print=plain($('pi-manual-print').value);if(!nicks.length)return alertUser('Informe ao menos um nickname.','error');if(print&&!/^https:\/\//i.test(print))return alertUser('O print precisa ser um link HTTPS.','error');const period=new Date().toISOString().slice(0,10);const candidates=nicks.map(nick=>({nick,sourceId:'manual',sourceName:'Manual',periodId:period,category,label,print}));S.candidates=[...S.candidates,...markDuplicates(candidates,S.history,S.sheetRows)];showView('generate');renderPreview();alertUser('Lançamento manual adicionado à prévia.','success');}
  function uuid(){return root.crypto&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`;}
  async function submit(){
    if(S.busy)return;
    const submitted=S.candidates.filter(x=>x.selected).map(x=>({...x}));
    const groups=groupSelected(submitted);
    if(!groups.length)return;
    const endpoint=plain(S.config.endpoint)||DEFAULT_ENDPOINT;
    let pending=readLocalJson('pi-pending',null);
    if(!pending||JSON.stringify(pending.rows)!==JSON.stringify(groups))pending={requestId:uuid(),rows:groups};
    writeLocalJson('pi-pending',pending);
    setBusy(true);setSheetState('loading','Enviando lote...');
    try{
      const payload={action:'appendPoints',accessKey:S.config.accessKey||'',requestId:pending.requestId,responsible:S.user,rows:pending.rows};
      const result=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)}).then(r=>r.json());
      if(!result.ok)throw new Error(result.error||'A planilha recusou o lote.');
      const localReceipt={id:pending.requestId,...result,author:S.user,sourceIds:[...new Set(submitted.map(x=>x.sourceId))],candidates:submitted,groups:pending.rows,createdAt:new Date().toISOString()};
      const cached=readLocalJson('pi-recibos',[]);
      writeLocalJson('pi-recibos',[localReceipt,...cached].slice(0,100));
      try{
        await S.db.doc(CONFIG_PATH).collection('recibos').doc(pending.requestId).set({...localReceipt,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
      }catch{}
      localStorage.removeItem('pi-pending');
      S.candidates=[];renderPreview();await loadHistory();
      setSheetState('ready','Enviado');
      alertUser(`Enviado para conferência na planilha. ${result.rowCount} linha(s), a partir da linha ${result.firstRow}.`,'success');
    }catch(error){
      setSheetState('error','Falha no envio');
      alertUser(error.message||'Falha no envio. O mesmo lote será reutilizado na próxima tentativa.','error');
    }finally{setBusy(false);}
  }
  async function loadHistory(){
    let list=[];
    try{
      const snap=await S.db.doc(CONFIG_PATH).collection('recibos').orderBy('createdAt','desc').limit(100).get();
      list=snap.docs.map(d=>({id:d.id,...d.data()}));
    }catch{
      list=readLocalJson('pi-recibos',[]);
    }
    S.history=list;
    $('pi-history').className='pi-list'+(S.history.length?'':' pi-empty');
    $('pi-history').innerHTML=S.history.length?S.history.map(x=>{const when=formatTimestamp(x.createdAt);return `<div class="pi-list-row"><div class="pi-list-row-lead"><div><strong>${esc(x.author||'—')}</strong><small>${(x.groups||[]).length} lançamento(s) · linhas ${x.firstRow||'—'}–${x.firstRow&&x.rowCount?x.firstRow+x.rowCount-1:'—'}${when?' · '+esc(when):''}</small></div></div><span class="pi-badge new">Enviado</span></div>`;}).join(''):'Nenhum envio registrado.';
    renderOverview();
  }
  function setBusy(value){S.busy=value;document.querySelectorAll('#pi-app main button,#pi-app main input,#pi-app main select,#pi-app main textarea').forEach(el=>el.disabled=value);$('pi-app').setAttribute('aria-busy',String(value));$('pi-generate').disabled=value;$('pi-submit').disabled=value||!S.candidates.some(x=>x.selected);}
  function toggleDrawer(open){const sb=$('pi-sidebar');if(sb)sb.classList.toggle('open',open);}
  function showView(name){
    document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===name));
    document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('active',x.dataset.panel===name));
    const crumb=$('pi-crumb');if(crumb)crumb.textContent=VIEW_LABELS[name]||name;
    toggleDrawer(false);
    const stage=document.querySelector('.pi-stage');if(stage)stage.scrollTo({top:0,behavior:'smooth'});
  }
  function openSource(sourceId){
    const select=$('pi-source');
    if(select){select.value=sourceId;S.forcePaste=false;syncSourceMode(false);}
    showView('generate');
  }
  function bind(){
    $('pi-menu-toggle').onclick=()=>toggleDrawer(!$('pi-sidebar').classList.contains('open'));
    $('pi-sidebar-overlay').onclick=()=>toggleDrawer(false);
    $('pi-theme-toggle').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
    document.querySelector('[data-go-overview]').onclick=()=>showView('overview');
    $('pi-bento-sources').onclick=e=>{const btn=e.target.closest('[data-open-source]');if(btn)openSource(btn.dataset.openSource);};
    $('pi-spotlight-card').onclick=()=>showView($('pi-spotlight-card').dataset.action||'manual');
    $('pi-performance-paste').addEventListener('input',detectBlocks);
    $('pi-search').addEventListener('input',filterPreview);
    $('pi-block').onchange=()=>{const b=pastedBlocks($('pi-performance-paste').value)[$('pi-block').value];$('pi-period-text').value=b?b.label:'';};
    document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>showView(btn.dataset.view));
    $('pi-source').onchange=()=>{S.forcePaste=false;syncSourceMode(false);};
    $('pi-reload-csv').onclick=()=>syncSourceMode(true);
    $('pi-toggle-input-mode').onclick=()=>{S.forcePaste=!S.forcePaste;syncSourceMode(false);};
    $('pi-generate').onclick=generate;
    $('pi-preview').onchange=e=>{if(e.target.dataset.candidate!=null){S.candidates[Number(e.target.dataset.candidate)].selected=e.target.checked;updateCounts();}};
    $('pi-select-new').onclick=()=>{S.candidates.forEach(x=>x.selected=!x.duplicate);renderPreview();};
    $('pi-clear-selection').onclick=()=>{S.candidates.forEach(x=>x.selected=false);renderPreview();};
    $('pi-submit').onclick=submit;
    $('pi-manual-category').onchange=fillManualLabels;
    $('pi-add-manual').onclick=addManual;
    $('pi-refresh-history').onclick=loadHistory;
    $('pi-integration-form').onsubmit=async e=>{
      e.preventDefault();
      const before={endpoint:S.config.endpoint||''};
      const after={endpoint:plain($('pi-endpoint').value),accessKey:plain($('pi-access-key').value),updatedBy:S.user};
      writeLocalJson('pi-config',after);
      S.config={...S.config,...after};
      try{await S.db.doc(CONFIG_PATH).set({...after,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});await audit('save-integration','root',before,{endpoint:after.endpoint});}catch{}
      renderConfig();
      alertUser('Integração salva.','success');
    };
    $('pi-sources').onclick=async e=>{
      const id=e.target.dataset.saveSheet;
      if(!id)return;
      const input=document.querySelector(`[data-sheet-input="${id}"]`);
      const sheetId=extractSheetId(input&&input.value);
      const localSheets=readLocalJson('pi-source-sheets',{});
      localSheets[id]=sheetId;
      writeLocalJson('pi-source-sheets',localSheets);
      const src=S.sources.find(x=>x.id===id);
      if(src)src.sheetId=sheetId;
      if(S.loadedSource===id){S.loadedSource='';S.loadedWeeks=[];}
      try{await S.db.doc(CONFIG_PATH).collection('fontes').doc(id).set({sheetId,updatedBy:S.user,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});}catch{}
      renderConfig();
      syncSourceMode(true);
      alertUser(`Planilha de ${src?src.name:id} salva.`,'success');
    };
    $('pi-type-form').onsubmit=async e=>{
      e.preventDefault();
      const id=plain($('pi-type-id').value)||`${$('pi-type-category').value.toLowerCase()}-${slug($('pi-type-label').value)}`;
      const after={id,category:$('pi-type-category').value,label:plain($('pi-type-label').value).toUpperCase(),active:true,updatedBy:S.user};
      try{const ref=S.db.doc(CONFIG_PATH).collection('tipos').doc(id),old=await ref.get();await ref.set(after,{merge:true});await audit('save-type',id,old.exists?old.data():null,after);}catch{}
      const idx=S.types.findIndex(t=>t.id===id);
      if(idx>=0)S.types[idx]=after;else S.types.push(after);
      e.target.reset();renderConfig();
    };
    $('pi-types').onclick=async e=>{
      const edit=e.target.dataset.editType,toggle=e.target.dataset.toggleType;
      if(edit){const x=S.types.find(v=>v.id===edit);$('pi-type-id').value=x.id;$('pi-type-category').value=x.category;$('pi-type-label').value=x.label;}
      if(toggle){
        const x=S.types.find(v=>v.id===toggle),after={...x,active:x.active===false};
        try{const payload={...after};delete payload.id;await S.db.doc(CONFIG_PATH).collection('tipos').doc(toggle).set(payload,{merge:true});await audit('toggle-type',toggle,x,payload);}catch{}
        Object.assign(x,after);renderConfig();
      }
    };
  }
  async function init(){
    try{
      if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);
      S.db=firebase.firestore();
      try{if(!firebase.auth().currentUser)await firebase.auth().signInAnonymously();}catch{}
      await loadUserInfo();
      $('pi-user-name').textContent=S.user;
      $('pi-user-role').textContent=plain(S.profile&&S.profile.cargo)||'Companhia dos Professores';
      setUserAvatar(S.user);
      await Promise.all([loadConfig(),loadHistory()]);
      setSheetState('ready','Pronta');
      bind();
      syncSourceMode(false);
    }catch(error){
      setSheetState('error','Indisponível');
      alertUser(error.message||'Não foi possível abrir a Central.','error');
    }finally{
      $('pi-loading').classList.add('done');
    }
  }
  async function bootstrap(){mountShell();try{await loadDependencies();await init();}catch(error){const loading=document.getElementById('pi-loading');if(loading)loading.classList.add('done');alertUser(error.message||'Falha ao carregar dependências.','error');}}
  root.PontosInternos=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bootstrap);else bootstrap();
})(typeof window!=='undefined'?window:globalThis);
