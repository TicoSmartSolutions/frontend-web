# frontend-web

## Resumo

Site do cliente para consultar os débitos do veículo pela placa, simular o parcelamento e pagar. Roda no navegador do computador e do celular.

Instalação no celular (PWA), login, avisos em tempo real e as ferramentas de erros e métricas do Firebase (Crashlytics, Performance Monitoring e Analytics) ficam para depois (ver [Melhorias futuras](https://github.com/TicoSmartSolutions/mcp/blob/main/README.md#melhorias-futuras)).

Arquitetura **planejada**: o repositório ainda está vazio. A visão global está no [AGENTS.md do mcp](https://github.com/TicoSmartSolutions/mcp/blob/main/AGENTS.md).

## Responsabilidades

Faz:

- Telas de **consulta** (placa), **acompanhamento** pelo protocolo, **simulação** (PIX com desconto e cartão em até 12x), **escolha da opção** (total, só IPVA ou só multas) e **pagamento**.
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

1. Quando a consulta ainda não terminou, a tela recebe só o protocolo e pergunta ao `api-gateway` pelo resultado a cada poucos segundos (polling), até ele chegar ou dar erro.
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

## Observabilidade

- Quando uma chamada falha, a tela mostra uma mensagem simples com o `trace_id` devolvido pelo `api-gateway`. Com ele, dá para achar nos logs dos serviços o que aconteceu.
- Erros, tempo de carregamento e funil no Firebase (Crashlytics, Performance Monitoring e Analytics) ficam para depois (ver [Melhorias futuras](https://github.com/TicoSmartSolutions/mcp/blob/main/README.md#melhorias-futuras)).

## A validar

Nenhum ponto em aberto no momento.

## Relacionados

- [AGENTS.md do mcp](https://github.com/TicoSmartSolutions/mcp/blob/main/AGENTS.md): visão global e fluxos.
- [api-gateway](https://github.com/TicoSmartSolutions/api-gateway/blob/main/AGENTS.md): porta de entrada das APIs.
- [infrastructure](https://github.com/TicoSmartSolutions/infrastructure/blob/main/AGENTS.md): ambiente local.
