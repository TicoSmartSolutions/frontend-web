# frontend-web

## Resumo

Site do cliente para consultar os débitos do veículo, simular o parcelamento e pagar. É um **PWA** (site que pode ser instalado no celular como aplicativo, com ícone na tela inicial e avisos por push), então o mesmo código atende o navegador e o celular.

Arquitetura **planejada**: o repositório ainda está vazio. A visão global está no [AGENTS.md do mcp](https://github.com/TicoSmartSolutions/mcp/blob/main/AGENTS.md).

## Responsabilidades

Faz:

- Telas de **consulta** (placa e UF), **acompanhamento** pelo protocolo, **simulação** (PIX com desconto e cartão em até 12x), **escolha dos débitos** e **pagamento**.
- Tela de **serviços do veículo** (ex.: CRLV): pedir o serviço, pagar pelo mesmo fluxo de pagamento e receber o documento.
- Aplica na tela as regras de seleção que vêm da consulta (`regras_selecao`: o que pode ou não ser pago junto). A `payments-api` valida de novo antes de cobrar.
- **Tokeniza o cartão** no próprio navegador, pelo SDK do gateway. O número do cartão não passa pelos nossos serviços.
- **Instalação no celular** e funcionamento básico sem internet (telas já abertas e aviso de "sem conexão").
- **Incentivo à instalação** na tela inicial (ver [Instalação do app](#instalação-do-app)).
- **Avisos em tempo real** (consulta pronta, pagamento confirmado, débito liquidado, serviço do veículo pronto), pelo Firestore com o app aberto e por push com o app fechado (ver [Avisos](#avisos)).
- Acompanhamento dos pedidos e comprovantes.

Não faz:

- Regra de negócio ou cálculo de valores. Mostra o que as APIs devolvem.
- Guardar dados de cartão ou dados pessoais no aparelho além da sessão.

## Comunicação

| Tipo | Com quem | O quê |
|---|---|---|
| HTTPS | `api-gateway` (pelo Load Balancer com Cloud Armor) | Todas as chamadas de API |
| HTTPS | SDK do gateway de pagamento | Tokenização do cartão |
| Tempo real | Firestore | Escuta os avisos do próprio usuário e grava o token de push |
| Push | Firebase Cloud Messaging (FCM) | Recebe os avisos com o app fechado |
| HTTPS | Firebase (Crashlytics, Performance Monitoring e Analytics) | Erros, tempo de carregamento e funil |

## Avisos

1. Quando um status muda (consulta pronta, pagamento confirmado, débito liquidado, serviço do veículo pronto), a API dona grava o aviso no Firestore, em `users/{userId}/notifications`. É o Observer de status de cada API.
2. Com o app aberto, a tela escuta essa coleção em tempo real e atualiza na hora, sem perguntar ao servidor de tempos em tempos.
3. Com o app fechado, a mesma API envia o push pelo FCM para os tokens do usuário (pelo `PushSender`; no ambiente local, o push só é registrado no log).
4. O token de push de cada aparelho fica em `users/{userId}/push_tokens`. O app grava o token quando o cliente permite os avisos, e a API apaga os tokens que o FCM recusar.

As regras de segurança do Firestore deixam cada usuário ler só os seus avisos e gravar só os seus tokens. No ambiente local, o app usa o emulador do Firestore.

## Instalação do app

A tela inicial mostra um convite para instalar o app no celular, com as vantagens: avisos de pagamento e liquidação, e acesso rápido pela tela inicial.

- **Android e Chrome:** o botão "Instalar" abre o pedido de instalação do navegador (evento `beforeinstallprompt`).
- **iPhone:** o Safari não tem esse pedido, então o convite mostra o passo a passo (Compartilhar → Adicionar à Tela de Início). No iPhone, o push só funciona com o app instalado (iOS 16.4 ou mais novo).
- O convite não aparece se o app já estiver instalado. Se o cliente fechar, volta só depois de alguns dias.
- A instalação é medida no funil (convite visto, aceito e app instalado).

## Tecnologia

| Item | Escolha |
|---|---|
| Base | React + TypeScript, montado com Vite |
| PWA | `vite-plugin-pwa` (Workbox): manifesto, service worker e cache das telas |
| Avisos | Firestore em tempo real (SDK do Firebase) e push pelo Firebase Cloud Messaging |
| Erros | Firebase Crashlytics para web, com a integração de React |
| Métricas | Firebase Performance Monitoring (tempo de carregamento e de cada chamada) e Google Analytics for Firebase (funil) |
| Hospedagem | Firebase Hosting |
| Testes E2E | Cypress |

## Padrões

| Problema | Padrão |
|---|---|
| Chamadas à API com token, `trace_id` e tratamento de erro iguais em toda tela | **Facade** (cliente HTTP único) com **Decorator** para autenticação e trace |
| Tokenização diferente em cada gateway | **Adapter** por SDK de gateway |
| Simulação e formulário por forma de pagamento (PIX e cartão) | **Strategy** |
| Status do protocolo e do pedido atualizando a tela | **Observer** (escuta em tempo real do Firestore) |
| Convite de instalação diferente no Android e no iPhone | **Strategy** |

## Observabilidade

- **Erros** no Firebase Crashlytics, com o `trace_id` da última chamada como chave personalizada, para ligar o erro do cliente ao que aconteceu nos serviços. Os erros também aparecem no Error Reporting do GCP, junto com os dos serviços.
- **Tempo de carregamento** e de cada chamada no Firebase Performance Monitoring.
- **Funil** no Google Analytics for Firebase: convite de instalação, consulta feita, simulação vista, pagamento iniciado e pagamento aprovado.
- Dados pessoais e de cartão nunca vão para essas ferramentas (LGPD).

## A validar

- **Login no Firebase:** para as regras de segurança saberem quem é o usuário, o app precisa entrar no Firebase Authentication. Proposta: o `api-gateway` devolve um token personalizado (custom token) do Firebase no login.
- **Crashlytics para web** está em prévia pública (lançado em novembro de 2026). Pode mudar antes da versão final.

## Relacionados

- [AGENTS.md do mcp](https://github.com/TicoSmartSolutions/mcp/blob/main/AGENTS.md): visão global e fluxos.
- [api-gateway](https://github.com/TicoSmartSolutions/api-gateway/blob/main/AGENTS.md): porta de entrada das APIs.
- [infrastructure](https://github.com/TicoSmartSolutions/infrastructure/blob/main/AGENTS.md): nuvem e hospedagem.
- [Crashlytics para web](https://firebase.google.com/docs/crashlytics/web/get-started): guia oficial.
