# frontend-web

## Resumo

Site do cliente para consultar os débitos do veículo pela placa, simular o parcelamento e pagar. Roda no navegador do computador e do celular.

Instalação no celular (PWA), login, avisos em tempo real e as ferramentas de erros e métricas do Firebase (Crashlytics, Performance Monitoring e Analytics) ficam para depois (ver [Melhorias futuras](https://github.com/TicoSmartSolutions/mcp/blob/main/README.md#melhorias-futuras)).

Primeira entrega implementada (consulta, simulação, pagamento e acompanhamento do pedido). A visão global está no [AGENTS.md do mcp](https://github.com/TicoSmartSolutions/mcp/blob/main/AGENTS.md).

## Responsabilidades

Faz:

- Telas de **consulta** (placa), **busca por protocolo** (na tela inicial, com validação de UUID), **acompanhamento** pelo protocolo, **simulação** (PIX com desconto e cartão em até 12x), **escolha da opção** (total, só IPVA ou só multas) e **pagamento**.
- **Tokeniza o cartão** no próprio navegador, pelo SDK (simulado) do gateway que a `payments-api` indicar antes do pagamento. O número do cartão não passa pelos nossos serviços. Se a `payments-api` devolver outro gateway (falha técnica), tokeniza de novo nele.
- **Acompanhamento** da consulta e dos pedidos (status de cada débito até a liquidação), perguntando ao `api-gateway` de tempos em tempos (ver [Acompanhamento](#acompanhamento)).

Não faz:

- Regra de negócio ou cálculo de valores. Mostra o que as APIs devolvem.
- Guardar dados de cartão ou dados pessoais no aparelho além da sessão.
- Cadastro e login: a primeira entrega não tem autenticação.

## Comunicação

| Tipo | Com quem | O quê |
|---|---|---|
| HTTP | `api-gateway` | Todas as chamadas de API |
| HTTP | SDK simulado do gateway de pagamento | Tokenização do cartão, no gateway indicado pela `payments-api` |

## Acompanhamento

1. Quando a consulta ainda não terminou, a API responde na hora com o protocolo e uma `mensagem` (nunca fixada no frontend). A tela mostra a mensagem do `POST` (levada no estado da navegação) ou, sem ela (busca por protocolo ou link direto), a do `GET`; o polling não troca a do `POST`. Mostra também o protocolo e o aviso de que dá para sair da página. Ela pergunta ao `api-gateway` pelo resultado a cada 2 s (polling, sem recarregar a página), até ele chegar ou dar erro.
2. Depois do pagamento, a tela do pedido pergunta da mesma forma pelo status do pedido e de cada débito (gerando boleto, agendado, liquidado ou manual).
3. A tela para de perguntar quando o status fica final ou quando o cliente sai dela.

Avisos em tempo real (Firestore) e push (Firebase Cloud Messaging) substituem o polling numa melhoria futura.

## Tecnologia

| Item | Escolha |
|---|---|
| Base | React + TypeScript, montado com Vite |
| Onde roda | Servidor do Vite no Docker Compose (Firebase Hosting é melhoria futura) |
| Testes E2E | Cypress |

## Padrões

| Problema | Padrão |
|---|---|
| Chamadas à API com `trace_id` e tratamento de erro iguais em toda tela | **Facade** (cliente HTTP único) com **Decorator** que guarda o `trace_id` da resposta |
| Tokenização diferente em cada gateway | **Adapter** por SDK de gateway |
| Simulação e formulário por forma de pagamento (PIX e cartão) | **Strategy** |
| Status do protocolo e do pedido atualizando a tela | **Observer** (a tela assina o status, atualizado por polling) |

## Estrutura do código

| Pasta | Conteúdo |
|---|---|
| `src/api/` | `apiClient` (Facade), decorator de `trace_id`, erros e tipos dos contratos. É o único lugar que chama o `api-gateway` |
| `src/gateways/` | **Adapter** por SDK de gateway de cartão (`card-a`, `card-b`), registro por id e o transporte do SDK |
| `src/features/consulta/` | Consulta pela placa e pelo protocolo (`PlateForm`, `ProtocolForm`), acompanhamento do protocolo, resultado e simulação (tela de consulta) |
| `src/features/pagamento/` | Pagamento (**Strategy** por forma: PIX e cartão), fluxo idempotente do pedido, formulário do cartão e acompanhamento do pedido |
| `src/pages/` | Uma página por arquivo, ligadas em `src/routes.tsx` |
| `src/hooks/` | `usePolling` (para no estado final, no erro ou ao desmontar; sem chamadas sobrepostas) |
| `src/components/` | Layout base e `ErrorMessage` (mostra o `trace_id`) |
| `src/routePaths.ts`, `src/config.ts` | URLs das rotas e variáveis de ambiente (`VITE_API_URL`, `VITE_GATEWAY_SDK_URL`) |

## Pagamento

- **Opção**: a tela de pagamento lê `?opcao=TOTAL|SOMENTE_IPVA|SOMENTE_MULTAS` e deixa o cliente trocar. A URL é a fonte da escolha; se vier vazia ou desconhecida, vale a primeira opção devolvida pela API.
- **Chave de idempotência**: cada tentativa de pagamento tem um UUID (`Idempotency-Key`). Quando o resultado é desconhecido (erro de rede, 502 ou 504) a mesma tentativa é reenviada com a mesma chave e o mesmo corpo. Em qualquer outro resultado (409, 422, recusa), a próxima tentativa usa chave nova. O botão fica desabilitado e uma trava síncrona ignora o clique duplo, então um clique duplo não cria dois pedidos.
- **Cartão**: a tela pergunta o gateway (`gateway-cartao`), envia o cartão **direto** para `{VITE_GATEWAY_SDK_URL}/card-gateway/{card-a|card-b}/tokens` e manda à API só o token. Se o pedido voltar com `proximo_gateway`, tokeniza de novo nesse gateway e chama `POST /pedidos/{id}/pagamentos`. Se essa segunda tokenização falhar, a tela guarda o `pedido_id` (com link para o pedido) e a nova tentativa paga o mesmo pedido, sem criar outro. O número do cartão fica só na memória do formulário: não vai para a URL, para o estado do roteador, para o armazenamento do navegador nem para log, e é limpo depois do uso.
- **`fetch`**: só dois arquivos podem chamar `fetch` (regra do ESLint): `src/api/httpTransport.ts` (API) e `src/gateways/gatewayTransport.ts` (SDK do gateway, sem `trace_id` e sem a URL base da API).
- **Erros**: 409 (débito já em outro pedido ou consulta vencida) e 422 mostram a mensagem da API com o `trace_id` e um atalho para a consulta. Pagamento recusado fica na tela de pagamento, com o motivo; uma nova tentativa cria um novo pedido.
- **PIX**: o código copia e cola e o prazo aparecem na tela do pedido (que sobrevive a recarregar a página).
- **Pedido**: a tela consulta o pedido e o status de cada débito a cada 2 s e para no estado final. Exceção: pedido PIX `EXPIRADO` continua sendo consultado, a cada 15 s, porque um PIX pago depois do prazo vai para `EM_LIQUIDACAO`.
- **Pagar novamente**: pedido `AGUARDANDO_PAGAMENTO` sem pagamento ativo (cartão indisponível ou com falha na tokenização, tentativa expirada, sem código PIX válido) mostra "Pagar novamente" (PIX ou cartão), pelos mesmos formulários e Strategies, chamando `POST /pedidos/{id}/pagamentos` com chave nova. Usa o `proximo_gateway` do pedido; sem ele, pergunta `gateway-cartao`. Enquanto `confirmando_pagamento` for `true` (cobrança com resultado ainda desconhecido), a tela mostra "Estamos confirmando o seu pagamento", continua consultando e **não** oferece pagar de novo (a API responderia 409). Com código PIX válido também não oferece. As opções (PIX e parcelas) vêm de `GET /consultas/{protocolo}/pagamentos`; se a consulta venceu, a tela avisa e o cliente faz uma nova consulta.
- **Consulta com erro**: o 502 `PROVEDORES_INDISPONIVEIS` de uma consulta que terminou em `ERRO` não muda ao consultar de novo. "Tentar novamente" cria uma nova consulta (`POST /consultas`) com a mesma placa, que a tela guarda no estado do histórico do roteador (só placa, na sessão). Sem a placa (link aberto direto), a tela pede uma nova consulta.

## Observabilidade

- Quando uma chamada falha, a tela mostra uma mensagem simples com o `trace_id` devolvido pelo `api-gateway`. Com ele, dá para achar nos logs dos serviços o que aconteceu.
- Erros, tempo de carregamento e funil no Firebase (Crashlytics, Performance Monitoring e Analytics) ficam para depois (ver [Melhorias futuras](https://github.com/TicoSmartSolutions/mcp/blob/main/README.md#melhorias-futuras)).

## A validar

Nenhum ponto em aberto no momento.

## Relacionados

- [AGENTS.md do mcp](https://github.com/TicoSmartSolutions/mcp/blob/main/AGENTS.md): visão global e fluxos.
- [api-gateway](https://github.com/TicoSmartSolutions/api-gateway/blob/main/AGENTS.md): porta de entrada das APIs.
- [infrastructure](https://github.com/TicoSmartSolutions/infrastructure/blob/main/AGENTS.md): ambiente local.
