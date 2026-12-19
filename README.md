# JHX WhatsApp Monitor

Backend proxy para consultar a última execução do Actor Apify e expor a contagem do canal JHX MODS BR.

## Render

- New > Web Service > conecte este repositório GitHub
- Runtime: Node
- Build Command: `npm install`
- Start Command: `npm start`

Adicione em Environment:
- `APIFY_TOKEN` = seu token privado da Apify
- `APIFY_ACTOR_ID` = `v9gOrkuZaDDHlvY5v`
- `CHANNEL_MATCH` = `JHX MODS BR`

Não coloque o token no aplicativo Sketchware.

## Endpoints

- `/` verifica se o servidor está online
- `/api/followers` retorna `{ "channel": "...", "followers": 538, "updatedAt": "..." }`
- `/api/debug` mostra o JSON bruto da Apify para diagnosticar nomes de campos

A contagem só muda quando a última execução do Actor publicar novos dados. Consultar este servidor a cada segundo não força uma nova coleta na Apify.
