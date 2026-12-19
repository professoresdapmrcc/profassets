# Backup dos requerimentos da fiscalização

O arquivo `Code.gs` contém o script de logs enviado pelo responsável, acrescido das ações `GET_REQUIREMENTS` e `SAVE_REQUIREMENTS`. Os dados são guardados na aba **Requerimentos** da planilha indicada em `CONFIG.SPREADSHEET_ID`; as abas Logs e System mantêm suas ações anteriores.

## Preparação

1. Confira se a aba Requerimentos está vazia. Na primeira gravação, o script cria o cabeçalho `ID, Postagem, Dia, Tipo, Evento_JSON, Atualizado_em`. Se houver outro formato, ele interrompe a gravação sem substituir os dados.
2. Substitua o conteúdo de `Code.gs` no projeto Apps Script dos logs pelo arquivo deste diretório.
3. Publique uma **nova versão** do aplicativo web. O JavaScript da fiscalização usa a URL da implantação que já atende `GET_LOGS`; confirme que a implantação atual foi atualizada para essa versão.
4. Abra a URL da implantação com `?action=GET_REQUIREMENTS` e confirme a resposta JSON com `success: true` e `eventos: []` antes de publicar o JavaScript da fiscalização.

Ao abrir a ferramenta, o navegador lê esse arquivo, consulta o tópico recente e envia lotes de até 100 eventos novos ou editados. Em seguida, consulta novamente a planilha para confirmar a gravação. Cada ID de evento aparece uma única vez; cancelamentos e notas também são preservados para recalcular o histórico. A interface informa a data mais antiga preservada.

**Acesso:** a implantação atual de logs responde sem autenticação do Google. Publicar `GET_REQUIREMENTS` na mesma implantação permite a leitura do histórico por qualquer pessoa que conheça a URL. Defina o acesso aceitável antes de ativar o backup.
