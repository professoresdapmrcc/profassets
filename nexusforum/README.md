# Nexus no fórum

Página única para leitura no domínio `https://www.policiarcc.com`.

- `index.html`: estrutura mínima e links para o CSS e JS no GitHub Pages.
- `nexusforum.js`: interface, conferência da sessão e dos grupos do fórum, leitura dos scripts públicos do Firestore.
- `nexusforum.css`: apresentação baseada no visual do Nexus atual.
- `tailwind.input.css`, `tailwind.config.cjs` e `tailwind.css`: utilitários Tailwind compilados, sem script CDN no fórum.
- `nexus-home.css`, `nexus-home-experience.css`, `nexus-header.css` e `nexus-footer.css`: cópias dos estilos da interface atual do Nexus. `nexusforum-bridge.css` adapta esses componentes à página única do fórum. Esses arquivos também estão reunidos em `nexusforum.css`, pois o HTML publicado no fórum carrega apenas este stylesheet.

O HTML deve ser instalado em uma página HTML do fórum. A verificação de grupos no navegador organiza a interface; ela não protege os dados do Firestore. Por isso, este código lê somente `scripts_aulas`, já acessível publicamente. Os documentos protegidos continuam abrindo no Nexus atual. Não alterar as regras das coleções originais para `allow read: if true`.

Depois da publicação da pasta no GitHub Pages, conferir o endereço da página HTML do fórum e a sessão de um membro real. Sem a sessão do fórum, a página apresenta uma mensagem de acesso.
