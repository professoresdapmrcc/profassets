# Nexus no fórum

O Nexus usa a sessão e as listas de membros do fórum para confirmar o acesso e os cargos. Os atalhos dos grupos no fórum aparecem quando o catálogo e a lista do próprio fórum confirmam o vínculo. O login do fórum e os controles de acesso do NEXUS oficial continuam nos respectivos serviços.

A página usa o mesmo snippet de publicação, com `<div id="app"></div>`, `nexusforum.css` e `nexusforum.js`. Rotas como `#scripts/cac` e `#documentos/grupos-internos` podem ser compartilhadas dentro da página HTML do fórum.

## Fontes de dados

| Área | Fonte |
| --- | --- |
| Sessão, cargos e subgrupos | Fórum `www.policiarcc.com` |
| Scripts de aula | Leitura individual dos 11 IDs configurados de `scripts_aulas` |
| Documentos | Leitura individual de `regimento`, `grupos internos` e `codigo penal` |
| Propostas e promoções | Funções públicas `getTransparenciaPropostas` e `getRecentPromotions` |
| Página inicial | Mural público, planilhas de ranking e destaques e, quando disponível, diretório público de integrantes |

Se o diretório público estiver vazio, o painel de novas entradas oferece a lista de membros do fórum. Se uma fonte estiver fora do ar, a consulta correspondente exibe uma opção de tentar novamente ou de abrir a página oficial.

## Desenvolvimento e publicação

1. Após editar qualquer fonte de CSS, rode `node nexusforum/build-css.cjs` a partir da raiz do repositório. O script reúne a base visual, o Tailwind compilado, os estilos do NEXUS e `nexusforum-bridge.css`, com ordem, separadores e finais de linha determinísticos.
2. Rode `node --check nexusforum/nexusforum.js` e `node --test tests/*.test.cjs`. O teste do DOM usa Chromium, Chrome ou Edge quando disponível. A variável `NEXUSFORUM_CHROMIUM` aceita o caminho de outro executável Chromium.
3. Publique `nexusforum.js` e `nexusforum.css` nos endereços que o HTML do fórum já carrega no GitHub Pages. Confira a página com uma sessão real do fórum após a atualização dos arquivos.

A implantação de APIs e regras fica no projeto Firebase do NEXUS. Em 7 de dezembro de 2026, os três documentos retornaram HTTP 403 para a leitura anônima e `getRecentPromotions` retornou HTTP 404. Para habilitar essas leituras no fórum, é necessário implantar a função pública de promoções e as regras do projeto de referência que permitem apenas a leitura individual dos três documentos oficiais. Os arquivos desta pasta usam requisições anônimas para esses serviços e o fórum continua responsável pela sessão e pelos vínculos.
