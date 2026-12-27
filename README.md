# frontend-web

Site do cliente para consultar débitos veiculares pela placa, simular o parcelamento e pagar. Veja o [AGENTS.md](AGENTS.md) para responsabilidades e padrões.

## Requisitos

- Node 24

## Como rodar

```bash
cp .env.example .env   # opcional: os valores padrão já servem para o ambiente local
npm ci
npm run dev            # http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento do Vite |
| `npm run lint` | ESLint (inclui a regra que proíbe `fetch` fora de `src/api/httpTransport.ts` e `src/gateways/gatewayTransport.ts`) |
| `npm run build` | Checagem de tipos e build de produção em `dist/` |
| `npm run preview` | Serve o build em `dist/` na porta 5173 |
| `npm run test:e2e` | Testes E2E do Cypress, sem janela (ver [Testes E2E](#testes-e2e)) |

## Variáveis de ambiente

O Vite lê as variáveis `VITE_*` **na hora do build** e as grava no pacote. No Docker, passe-as como `build.args`; mudar o valor exige novo build da imagem.

| Variável | Padrão | O que é |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000` | URL pública do `api-gateway` |
| `VITE_GATEWAY_SDK_URL` | `http://localhost:8091` | URL pública do SDK simulado de tokenização do cartão |

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `src/api/` | `apiClient` (Facade), decorator de `trace_id`, erros e tipos dos contratos |
| `src/gateways/` | Adapter por SDK de gateway de cartão (`card-a`, `card-b`), registro e transporte do SDK |
| `src/features/consulta/` | Consulta pela placa e pelo protocolo, acompanhamento do protocolo, resultado e simulação |
| `src/features/pagamento/` | Pagamento por PIX ou cartão (Strategy por forma), fluxo idempotente do pedido e acompanhamento do pedido |
| `src/hooks/` | `usePolling` (para no estado final, no erro ou ao desmontar; sem chamadas sobrepostas) |
| `src/components/` | Layout base e `ErrorMessage` (mostra o `trace_id`) |
| `src/pages/` | Uma página por arquivo, ligadas em `src/routes.tsx` |
| `src/routePaths.ts` | Padrões e construtores de URL das rotas |
| `cypress/` | Testes E2E: `e2e/*.cy.js` (specs), `fixtures/` (respostas JSON da API) e `support/` (comandos `cy.stub*`, dados e rotas compartilhados) |

Nenhum componente chama `fetch`: as chamadas passam por `apiClient`. A única exceção é a tokenização do cartão, que vai direto à URL do SDK do gateway (`src/gateways/gatewayTransport.ts`); o número do cartão só vai para lá e nunca é guardado.

## Telas

| Rota | O que faz |
|---|---|
| `/` | Consulta pela placa e busca pelo protocolo ("Já tem um protocolo?"; formato UUID, senão "Protocolo inválido. Confira o código recebido na consulta.") |
| `/consultas/:protocolo` | Acompanha a consulta (mensagem da API, protocolo e aviso de que dá para sair da página; atualiza a cada 2 s), mostra débitos e simulação. Protocolo desconhecido mostra a mensagem de consulta não encontrada |
| `/consultas/:protocolo/pagamento?opcao=TOTAL\|SOMENTE_IPVA\|SOMENTE_MULTAS` | Escolha da opção (o cliente pode trocar) e pagamento por PIX ou cartão |
| `/pedidos/:pedidoId` | Status do pedido e de cada débito, com código PIX quando houver, "confirmando pagamento" e "Pagar novamente" quando o pedido espera pagamento sem cobrança ativa. Atualiza sozinho |

## Testes E2E

Cypress contra o servidor do Vite, sem a stack do Docker e sem banco: o `api-gateway` e a tokenização do cartão são simulados com `cy.intercept`.

```bash
npm ci                      # o binário do Cypress é baixado na instalação (ver abaixo)
npm run test:e2e            # todos os specs, sem janela
npm run test:e2e -- --spec cypress/e2e/consulta.cy.js   # só um spec
```

- O `test:e2e` sobe o Vite em modo `e2e` na porta própria **5273** (a do Docker é a 5173), espera o servidor responder, roda o Cypress e derruba o servidor. A porta e o modo estão em `cypress/e2e-server.js` (usado por `scripts/test-e2e.mjs` e `cypress.config.js`).
- `VITE_API_URL` e `VITE_GATEWAY_SDK_URL` vêm do `.env.e2e` (portas 18000 e 18091, onde ninguém escuta: uma chamada sem simulação falha na hora em vez de chegar à stack real). O `cypress.config.js` lê o mesmo arquivo para os specs montarem as URLs das simulações.
- Seletores: `data-testid`. Cada `it` tem um comentário JSDoc em português, em uma frase, com o cenário, a ação e o resultado esperado.
- Specs novos usam os comandos de `cypress/support`: `cy.stubCriarConsulta`, `cy.stubObterConsulta`, `cy.stubOpcoesPagamento`, `cy.stubGatewayCartao`, `cy.stubCriarPedido`, `cy.stubPagarPedido`, `cy.stubObterPedido`, `cy.stubTokenizacao`, `cy.consultarPlaca` e `cy.byTestId`. As respostas prontas estão em `support/fixtures.js` (a partir de `cypress/fixtures/`) e `support/responses.js` (`ok`, `erroPadrao`, `FALHA_DE_REDE`).
- O servidor de desenvolvimento roda com `React.StrictMode`, então uma tela que busca ao abrir pode chamar a API duas vezes: não conte chamadas de `GET`; troque a simulação (chame o `cy.stub*` de novo) quando o cenário mudar.
- Capturas de tela de falhas ficam em `cypress/screenshots/` (ignorado pelo git). O `Dockerfile` instala com `CYPRESS_INSTALL_BINARY=0`, então a imagem não baixa o binário do Cypress. No computador, se o `npm` bloquear o script de instalação do Cypress, rode `npx cypress install` uma vez.

## Docker

```bash
docker build -t frontend-web \
  --build-arg VITE_API_URL=http://localhost:8000 \
  --build-arg VITE_GATEWAY_SDK_URL=http://localhost:8091 .
docker run --rm -p 127.0.0.1:5173:5173 frontend-web
```
