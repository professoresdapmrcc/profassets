(() => {
  'use strict';
  if (document.getElementById('accounting-app')) return;
  const markup = `
<div id="accounting-app">
  <div class="app-shell">
    <!-- Topo fixo: Marca + Ações + Usuário -->
    <header class="topbar">
      <div class="topbar-inner">
        <div class="topbar-left">
          <button id="menu-button" class="icon-button mobile-only" type="button" aria-label="Abrir menu">
            <i class="ti ti-menu-2"></i>
          </button>

          <button class="brand" type="button" data-view="inicio">
            <span class="brand-mark"><i class="ti ti-calculator"></i></span>
            <span>
              <strong>CONTABILIDADE</strong>
              <small>Companhia dos Professores</small>
            </span>
          </button>

          <span class="topbar-divider" aria-hidden="true"></span>
          <strong id="page-label" class="page-crumb">Visão geral</strong>
        </div>

        <div class="topbar-actions">
          <div id="nexus-state" class="source-state" data-state="loading">
            <i class="ti ti-loader-2"></i>
            <span>
              <small>NexusList</small>
              <strong>Sincronizando</strong>
            </span>
          </div>

          <button id="sync-nexus" class="icon-button" type="button" title="Atualizar NexusList" aria-label="Atualizar NexusList">
            <i class="ti ti-refresh"></i>
          </button>
          <button id="theme-button" class="icon-button" type="button" title="Alternar tema" aria-label="Alternar tema">
            <i class="ti ti-moon"></i>
          </button>

          <div class="user-chip">
            <span>
              <strong id="current-nick">Identificando…</strong>
              <small>Conselho</small>
            </span>
            <img id="current-avatar" src="https://www.habbo.com.br/habbo-imaging/avatarimage?user=Habbo&direction=2&head_direction=3&gesture=sml&size=m&headonly=1" alt="Avatar do usuário">
          </div>
        </div>
      </div>
    </header>

    <!-- Navegação em abas horizontais no desktop / Drawer no mobile -->
    <aside id="sidebar" class="sidebar">
      <div class="sidebar-inner">
        <div class="drawer-brand mobile-only">
          <span class="brand-mark"><i class="ti ti-calculator"></i></span>
          <span><strong>NEXUS · PROF</strong><small>Conselho da Contabilidade</small></span>
        </div>

        <nav class="sidebar-nav" aria-label="Áreas da ferramenta">
          <button class="nav-item active" type="button" data-view="inicio">
            <i class="ti ti-layout-dashboard"></i>
            <span>Visão geral</span>
          </button>
          <button class="nav-item" type="button" data-view="professores">
            <i class="ti ti-school"></i>
            <span>Professores</span>
          </button>
          <button class="nav-item" type="button" data-view="coordenadores">
            <i class="ti ti-user-star"></i>
            <span>Coordenadores</span>
          </button>
          <button class="nav-item" type="button" data-view="graduadores">
            <i class="ti ti-certificate"></i>
            <span>Graduadores</span>
          </button>
          <button class="nav-item nav-warning" type="button" data-view="advertencias">
            <i class="ti ti-alert-triangle"></i>
            <span>Advertências</span>
            <b id="warning-nav-count" class="nav-count">0</b>
          </button>
        </nav>

        <div class="nav-badge-right">
          <i class="ti ti-shield-check"></i>
          <span>Conselho da Contabilidade</span>
        </div>
      </div>
    </aside>
    <button id="sidebar-overlay" class="sidebar-overlay" type="button" aria-label="Fechar menu"></button>

    <!-- Área Principal -->
    <main class="stage">
      <div class="page">

        <!-- VISÃO GERAL (BENTO) -->
        <section id="view-inicio" class="view">
          <header class="overview-top">
            <div class="overview-title">
              <p class="eyebrow">Consulta semanal · NEXUS</p>
              <h1>Eficiência sem retrabalho.</h1>
              <p>Defina o período ao lado, selecione o cargo e gere a consulta pronta para postagem.</p>
            </div>

            <div class="period-bar" role="group" aria-label="Período analisado">
              <label class="period-input">
                <span>Início *</span>
                <input id="period-start" type="date">
              </label>
              <i class="ti ti-arrow-right period-arrow" aria-hidden="true"></i>
              <label class="period-input">
                <span>Fim *</span>
                <input id="period-end" type="date">
              </label>
            </div>
          </header>

          <section class="bento-roles" aria-label="Consultas por cargo">
            <button class="summary-card role-tile" type="button" data-view="professores">
              <div class="tile-top">
                <i class="ti ti-school"></i>
                <i class="ti ti-arrow-up-right tile-arrow"></i>
              </div>
              <div class="tile-body">
                <small>Consulta de eficiência</small>
                <strong>Professores</strong>
                <em id="summary-professores">Aguardando dados</em>
              </div>
            </button>

            <button class="summary-card role-tile" type="button" data-view="coordenadores">
              <div class="tile-top">
                <i class="ti ti-user-star"></i>
                <i class="ti ti-arrow-up-right tile-arrow"></i>
              </div>
              <div class="tile-body">
                <small>Consulta de eficiência</small>
                <strong>Coordenadores</strong>
                <em id="summary-coordenadores">Aguardando dados</em>
              </div>
            </button>

            <button class="summary-card role-tile" type="button" data-view="graduadores">
              <div class="tile-top">
                <i class="ti ti-certificate"></i>
                <i class="ti ti-arrow-up-right tile-arrow"></i>
              </div>
              <div class="tile-body">
                <small>Consulta de eficiência</small>
                <strong>Graduadores</strong>
                <em id="summary-graduadores">Aguardando dados</em>
              </div>
            </button>
          </section>

          <section class="bento-bottom">
            <button class="summary-card warning-card spotlight-warning" type="button" data-view="advertencias">
              <div class="tile-top">
                <i class="ti ti-alert-triangle"></i>
                <span class="spotlight-pill">Fila individual <i class="ti ti-arrow-right"></i></span>
              </div>
              <div class="tile-body">
                <small>Revisão &amp; envio de MP/Tópico</small>
                <strong>Advertências</strong>
                <em id="summary-advertencias">Nenhuma pendência</em>
              </div>
            </button>

            <section class="panel flow-panel">
              <header class="panel-header compact">
                <div>
                  <p class="eyebrow">Fluxo operacional</p>
                  <h2>Quatro conferências rápidas</h2>
                </div>
              </header>
              <ol class="flow-list">
                <li><b>01</b><span><strong>Sincronize</strong><small>Cargos e licenças puxados direto da NexusList.</small></span></li>
                <li><b>02</b><span><strong>Cole e processe</strong><small>Cada cargo mantém seus dados isolados.</small></span></li>
                <li><b>03</b><span><strong>Copie a tabela</strong><small>Colunas formatadas para a Consulta de Eficiência.</small></span></li>
                <li><b>04</b><span><strong>Envie advertências</strong><small>Um print por irregular com tópico + MP.</small></span></li>
              </ol>
            </section>
          </section>
        </section>

        <!-- VIEWS DINÂMICAS DOS CARGOS -->
        <section id="view-professores" class="view" hidden></section>
        <section id="view-coordenadores" class="view" hidden></section>
        <section id="view-graduadores" class="view" hidden></section>

        <!-- VIEW DE ADVERTÊNCIAS -->
        <section id="view-advertencias" class="view" hidden>
          <header class="view-header">
            <div>
              <p class="eyebrow">Revisão obrigatória</p>
              <h1>Advertências dos irregulares</h1>
              <p>Anexe o print individual de cada membro para liberar a revisão de tópico e mensagem privada.</p>
            </div>
            <div class="view-header-actions">
              <div class="hero-chip danger-chip">
                <i class="ti ti-send"></i>
                <span><small>Fila atual</small><strong id="warning-hero-count">0 pendências</strong></span>
              </div>
              <button id="review-warnings" class="primary-button" type="button">
                <i class="ti ti-eye-check"></i> Revisar prontas
              </button>
            </div>
          </header>

          <section class="panel">
            <header class="panel-header compact">
              <div>
                <p class="eyebrow">Conferência individual</p>
                <h2>Membros pendentes</h2>
                <p>Itens concluídos ficam salvos localmente para evitar envio duplicado.</p>
              </div>
            </header>
            <div id="warning-grid" class="warning-grid"></div>
          </section>
        </section>

        <footer class="site-footer">
          Desenvolvimento: <strong>Sr.Gabriel.</strong>, com base no design feito por <strong>.Brendon</strong> · Todos os direitos reservados à <strong>Companhia dos Professores</strong>
        </footer>
      </div>
    </main>
  </div>
</div>

<!-- TEMPLATE DE CONSULTA POR CARGO -->
<template id="role-view-template">
  <header class="view-header">
    <div>
      <p class="eyebrow role-eyebrow">Consulta de eficiência</p>
      <h1 class="role-title"></h1>
      <p class="role-description"></p>
    </div>
    <div class="hero-chip">
      <i class="ti ti-table"></i>
      <span><small>Saída</small><strong>Colunas para copiar</strong></span>
    </div>
  </header>

  <!-- Faixa horizontal de 5 KPIs -->
  <section class="metric-grid" aria-label="Resumo da classificação">
    <span class="total-metric"><small>Total analisado</small><strong class="metric-total">0</strong></span>
    <span class="success-metric"><small>Destaques</small><strong class="metric-best">0</strong></span>
    <span class="neutral-metric"><small>Regulares</small><strong class="metric-regular">0</strong></span>
    <span class="special-metric"><small>Casos especiais</small><strong class="metric-special">0</strong></span>
    <span class="danger-metric"><small>Irregulares</small><strong class="metric-irregular">0</strong></span>
  </section>

  <!-- Console de Entrada -->
  <section class="panel input-console">
    <header class="panel-header compact">
      <div>
        <p class="eyebrow">Entrada de dados</p>
        <h2>Colar informações da semana</h2>
      </div>
      <div class="info-note inline-note">
        <i class="ti ti-info-circle"></i>
        <p><strong>Motivo</strong> só é preenchido em casos especiais; irregulares vão para Advertências.</p>
      </div>
    </header>

    <label class="field block-field">
      <span class="input-label"></span>
      <textarea class="role-input" rows="8" placeholder="Cole os dados aqui…"></textarea>
      <small class="input-help"></small>
    </label>

    <div class="form-actions">
      <small class="source-gate-note" role="status" hidden></small>
      <button class="primary-button process-role" type="button">
        <i class="ti ti-sparkles"></i> Gerar consulta
      </button>
    </div>
  </section>

  <!-- Tabela Full-Width -->
  <section class="panel table-panel">
    <header class="panel-header">
      <div>
        <p class="eyebrow">Resultado final</p>
        <h2 class="result-title"></h2>
      </div>
      <div class="panel-actions">
        <button class="success-button publish-highlights" type="button" hidden disabled>
          <i class="ti ti-trophy"></i> Enviar destaques
        </button>
        <button class="secondary-button copy-table" type="button" disabled>
          <i class="ti ti-copy"></i> Copiar consulta
        </button>
      </div>
    </header>

    <div class="table-wrap">
      <table class="result-table"><thead></thead><tbody></tbody></table>
      <div class="empty-table">
        <i class="ti ti-table-off"></i>
        <strong>Nenhuma consulta gerada</strong>
        <small>Cole os dados acima e clique em Gerar consulta.</small>
      </div>
    </div>
  </section>
</template>

<!-- MODAIS -->
<dialog id="review-dialog" class="dialog review-dialog">
  <div class="dialog-card">
    <header>
      <div>
        <p class="eyebrow">Confirmação obrigatória</p>
        <h2>Confira antes de enviar</h2>
        <p>Para cada pessoa, o sistema fará uma postagem no tópico e enviará uma MP.</p>
      </div>
      <button class="icon-button" type="button" data-close="review-dialog" aria-label="Fechar"><i class="ti ti-x"></i></button>
    </header>
    <div id="review-list" class="dialog-body review-list"></div>
    <footer>
      <button class="secondary-button" type="button" data-close="review-dialog">Voltar e corrigir</button>
      <button id="send-warnings" class="primary-button" type="button"><i class="ti ti-send"></i> Confirmar e enviar</button>
    </footer>
  </div>
</dialog>

<dialog id="highlights-dialog" class="dialog highlights-dialog">
  <div class="dialog-card">
    <header>
      <div>
        <p class="eyebrow">Confirmação obrigatória</p>
        <h2>Confirmar destaques da semana</h2>
        <p>Confira os dois professores abaixo. A confirmação registrará os nomes na premiação oficial das companhias.</p>
      </div>
      <button class="icon-button" type="button" data-close="highlights-dialog" aria-label="Fechar"><i class="ti ti-x"></i></button>
    </header>
    <div class="dialog-body">
      <div class="confirmation-warning">
        <i class="ti ti-alert-triangle"></i>
        <p>
          <strong>Esses são realmente os destaques?</strong>
          <span>Após confirmar, os dados serão enviados como se o formulário “Melhores da Semana das Companhias” tivesse sido preenchido para Professores.</span>
        </p>
      </div>
      <div id="highlights-period" class="highlights-period"></div>
      <div id="highlights-list" class="highlights-list"></div>
    </div>
    <footer>
      <button class="secondary-button" type="button" data-close="highlights-dialog">Voltar e conferir</button>
      <button id="send-highlights" class="success-button" type="button"><i class="ti ti-send"></i> Confirmar e enviar destaques</button>
    </footer>
  </div>
</dialog>

<dialog id="confirm-dialog" class="dialog confirm-dialog">
  <form method="dialog" class="dialog-card">
    <header>
      <div>
        <p class="eyebrow">Confirmação</p>
        <h2 id="confirm-title">Confirmar ação</h2>
        <p id="confirm-message"></p>
      </div>
    </header>
    <footer>
      <button class="secondary-button" value="cancel">Cancelar</button>
      <button id="confirm-yes" class="primary-button" value="confirm">Confirmar</button>
    </footer>
  </form>
</dialog>

<div id="toast-container" class="toast-container" aria-live="polite"></div>
  `;
  document.body.insertAdjacentHTML('afterbegin', markup);
})();


(() => {
  'use strict';
  window.ContabilidadeInterface = {
    mountExtras(topicId) {
      const nav = document.querySelector('.sidebar-nav');
      const button = document.createElement('button');
      button.className = 'nav-item'; button.type = 'button'; button.dataset.view = 'configuracoes';
      button.innerHTML = '<i class="ti ti-settings"></i><span>Configurações</span>';
      nav.append(button);

      const view = document.createElement('section');
      view.id = 'view-configuracoes'; view.className = 'view'; view.hidden = true;
      view.innerHTML = `<header class="hero compact-hero"><div><p class="eyebrow">Fontes da consulta</p><h1>Configurações.</h1><p>Confira as fontes usadas na classificação semanal.</p></div></header>
        <section class="panel"><header class="panel-header"><div><p class="eyebrow">Fontes oficiais</p><h2>Preparação da consulta</h2><p>O tópico fornece os requerimentos atuais e a planilha preserva o histórico dos últimos dois meses. Depois, a NexusList confirma os dados funcionais.</p></div><div class="panel-actions"><button id="sync-requirements" class="secondary-button" type="button"><i class="ti ti-refresh"></i> Atualizar fontes</button></div></header>
          <div class="requirements-source"><span><small>Fontes</small><a href="/t${topicId}-" target="_blank" rel="noopener">Tópico ${topicId} · Requerimentos da Companhia</a><a href="https://docs.google.com/spreadsheets/d/1zPFqb5rBoGCMRvEwB2bPtExkeIDfGfcgfnz_LBmfYsE/edit?gid=273410311" target="_blank" rel="noopener">Planilha · Histórico de requerimentos</a></span><span><small>Janela da leitura</small><strong id="requirements-window">Aguardando período</strong></span></div>
          <div id="requirements-status" class="requirements-status" role="status" aria-live="polite"></div>
          <div id="requirements-nexus-status" class="requirements-status" role="status" aria-live="polite">NexusList: aguardando a leitura dos requerimentos.</div>
          <label class="requirements-manual"><input id="requirements-manual" type="checkbox"><span>Conferi manualmente as fontes deste período. Liberar a consulta se alguma leitura falhar.</span></label>
          <div id="requirements-log" class="requirements-log"></div>
        </section>`;
      document.querySelector('.page > .site-footer').before(view);

      const statusButton = document.createElement('button');
      statusButton.id = 'requirements-browser-button'; statusButton.className = 'source-state requirements-browser-button';
      statusButton.type = 'button'; statusButton.dataset.state = 'loading';
      statusButton.setAttribute('aria-label','Abrir requerimentos lidos');
      statusButton.innerHTML = '<i class="ti ti-loader-2"></i><span><small>Requerimentos</small><strong id="requirements-browser-label">Lendo histórico…</strong></span>';
      document.getElementById('nexus-state').after(statusButton);

      const browser = document.createElement('dialog');
      browser.id = 'requirements-browser-dialog'; browser.className = 'dialog requirements-browser-dialog';
      browser.innerHTML = `<div class="dialog-card"><header><div><p class="eyebrow">Tópico e histórico</p><h2>Requerimentos lidos</h2><p>Pesquise os movimentos identificados e abra a postagem original para conferir.</p></div><button class="icon-button" type="button" data-close="requirements-browser-dialog" aria-label="Fechar"><i class="ti ti-x"></i></button></header>
        <div class="dialog-body"><div id="requirements-browser-summary" class="requirements-browser-summary" role="status"></div><div class="requirements-browser-filters"><label><span>Nickname</span><input id="requirements-browser-search" type="search" placeholder="Buscar nick antigo ou novo"></label><label><span>Tipo</span><select id="requirements-browser-type"><option value="">Todos os tipos</option></select></label><label><span>Desde</span><input id="requirements-browser-from" type="date"></label><label><span>Até</span><input id="requirements-browser-to" type="date"></label></div><div id="requirements-browser-count" class="requirements-browser-count"></div><div id="requirements-browser-results" class="requirements-browser-results"></div><button id="requirements-browser-more" class="secondary-button requirements-browser-more" type="button" hidden>Mostrar mais</button></div>
        <footer><button class="secondary-button" type="button" data-close="requirements-browser-dialog">Fechar</button><a class="primary-button" href="/t${topicId}-" target="_blank" rel="noopener">Abrir tópico completo <i class="ti ti-external-link"></i></a></footer></div>`;
      document.body.append(browser);

      const transfer = document.createElement('dialog');
      transfer.id = 'nickname-transfer-dialog'; transfer.className = 'dialog nickname-transfer-dialog';
      transfer.innerHTML = `<div class="dialog-card"><header><div><p class="eyebrow">Conferência de nickname</p><h2>Verifique a transferência antes de gerar</h2><p>O tópico registra uma troca de nick para alguém da listagem colada. Confira a postagem e o nome que será usado nesta semana.</p></div><button class="icon-button" type="button" data-close="nickname-transfer-dialog" aria-label="Fechar"><i class="ti ti-x"></i></button></header><div id="nickname-transfer-list" class="dialog-body nickname-transfer-list"></div><footer><button class="secondary-button" type="button" data-close="nickname-transfer-dialog">Voltar e corrigir</button><button id="confirm-nickname-transfer" class="primary-button" type="button">Conferi os nicks · Gerar consulta</button></footer></div>`;
      document.body.append(transfer);
    }
  };
})();
