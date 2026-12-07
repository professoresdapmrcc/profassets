# Nexus no fórum

Página única para leitura no domínio `https://www.policiarcc.com`.

- `index.html`: estrutura mínima e links para o CSS e JS no GitHub Pages.
- `nexusforum.js`: interface, conferência da sessão e dos grupos do fórum, leitura dos scripts públicos do Firestore.
- `nexusforum.css`: apresentação baseada no visual do Nexus atual.
- `tailwind.input.css`, `tailwind.config.cjs` e `tailwind.css`: utilitários Tailwind compilados, sem script CDN no fórum.
- `nexus-home.css`, `nexus-home-experience.css`, `nexus-header.css` e `nexus-footer.css`: cópias dos estilos da interface atual do Nexus. `nexusforum-bridge.css` adapta esses componentes à página única do fórum. Esses arquivos também estão reunidos em `nexusforum.css`, pois o HTML publicado no fórum carrega apenas este stylesheet.

O HTML deve ser instalado em uma página HTML do fórum. A verificação de grupos no navegador organiza a interface; ela não protege os dados do Firestore. Por isso, este código lê somente `scripts_aulas`, já acessível publicamente. Os documentos protegidos continuam abrindo no Nexus atual. Não alterar as regras das coleções originais para `allow read: if true`.

Os três documentos oficiais (`regimento`, `grupos internos`, `codigo penal`) são lidos diretamente no Firestore. Para essa leitura funcionar sem autenticação Firebase, publicar também a mudança de `firestore.rules` do projeto Nexus: `allow get` público somente nesses IDs; a listagem e o histórico permanecem privados. O JavaScript sozinho não altera as regras do Firebase.

As propostas usam a função pública `getTransparenciaPropostas`. O resumo de promoções usa `getRecentPromotions`, presente no código das Cloud Functions do Nexus. Essa função precisa estar implantada no projeto Firebase; enquanto retornar 404, a página mostra o link para a transparência.

Depois da publicação no GitHub Pages e do deploy do Firebase, conferir a página HTML do fórum com uma sessão de membro real. Sem a sessão do fórum, a página apresenta uma mensagem de acesso.
