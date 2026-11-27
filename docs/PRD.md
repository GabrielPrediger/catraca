# PRD — Catraca

> Documento de especificação de produto, no formato SDD do curso (PRD Writer): features com ID,
> o que cada uma **provê** e **consome**, grafo de dependências, waves de implementação e critérios
> de aceite — inclusive os que atravessam mais de uma feature.

## 1. Visão geral

A Catraca vende ingressos para eventos pequenos. O produto tem três superfícies: a vitrine pública
(visitante/participante), a área de organizador (gestão de evento, check-in, painel) e a API de
parceiros (venda programática, contrato fixo). O desafio central é que essas três superfícies
**compartilham o mesmo estoque de vagas e o mesmo motor de compra**, e isso só se prova quando elas
se encontram sob concorrência real (R07).

## 2. Features

| ID | Nome | Camada |
|----|------|--------|
| F01 | Contas e Autenticação | Backend + Frontend (login/cadastro) |
| F02 | Eventos e Gestão | Backend + Frontend (CRUD, publicação, cancelamento) |
| F03 | Compra e Vagas (motor) | Backend (serviço de domínio compartilhado) |
| F04 | Vitrine e Meus Ingressos | Frontend (participante/visitante) |
| F05 | API de Parceiros | Backend (contrato HTTP fixo) |
| F06 | Check-in e Painel | Backend + Frontend (organizador) |
| F07 | Cancelamento de Evento | Backend (efeito assíncrono sobre ingressos) |

### F01 — Contas e Autenticação

**Provê:** contas de participante (cadastro/login/logout), sessão autenticada (JWT), contas de
organizador pré-criadas pela seed (R13 parte 1: identidade), distinção de papel
(`organizer` / `participant` / anônimo).

**Consome:** nada (feature de fundação).

### F02 — Eventos e Gestão

**Provê:** entidade `Event` (nome, data/hora, local, lotação, preço, status
`draft`/`published`/`cancelled`), página de gestão com URL própria por evento, ação de publicar e
de editar, listagem de eventos à venda (consumida por F04 e F05), gatilho de cancelamento
(consumido por F07), escopo de propriedade do evento por organizador (consumido por F06 e F07).

**Consome:** F01 (identidade e papel do organizador autenticado).

### F03 — Compra e Vagas (motor)

**Provê:** serviço de domínio `PurchaseService` — único caminho de criação de ingresso no sistema,
usado tanto pela vitrine (F04) quanto pela API de parceiros (F05). Garante a contagem de vagas
ocupadas/disponíveis (R05) de forma atômica sob concorrência (R07), integra o gateway simulado
assíncrono (R06, R08) e gera o código único do ingresso (R09). Também resolve o preço vigente no
momento da compra (R03).

**Consome:** F02 (lotação, preço vigente, status do evento).

### F04 — Vitrine e Meus Ingressos

**Provê:** páginas públicas (vitrine de eventos publicados, "Ingressos esgotados") e página
autenticada "Meus ingressos" do participante.

**Consome:** F01 (sessão do participante), F02 (eventos publicados e não cancelados), F03 (criação
de ingresso pela compra na vitrine, status do ingresso).

### F05 — API de Parceiros

**Provê:** as três rotas do contrato fixo (`GET /api/partner/events`, `POST
/api/partner/events/{id}/purchases`, `GET /api/partner/tickets/{id}`), autenticadas por
`X-Api-Key`.

**Consome:** F02 (listagem de eventos à venda), F03 (mesmo `PurchaseService` da vitrine — é o que
garante que compras pela API disputam vaga com compras da vitrine).

### F06 — Check-in e Painel

**Provê:** ação de check-in por código na página de gestão do evento (R10), painel com os seis
números do evento (R12).

**Consome:** F02 (propriedade do evento pelo organizador), F03 (status e `checkedIn` do ingresso).

### F07 — Cancelamento de Evento

**Provê:** efeito assíncrono de cancelamento — confirmados → estornados, pendentes → cancelados,
em até 10s, bloqueando qualquer resposta tardia do gateway de mudar esse status depois (R11).

**Consome:** F02 (ação de cancelar, que só existe em evento publicado), F03 (os próprios ingressos
do evento, para transicionar o status).

## 3. Grafo de dependências

```
F01 ──┬──> F02 ──┬──> F03 ──┬──> F07 ──┬──> F04
      │          │          │          ├──> F05
      └──────────┼──────────┼──────────┴──> F06
                 (F02 também consumido direto por F04, F05, F06)
                             (F03 também consumido direto por F04, F05, F06)
```

Arestas (consumidor → provedor):

- F02 → F01
- F03 → F01 (indireto, via F02), F03 → F02
- F04 → F01, F04 → F02, F04 → F03, F04 → F07
- F05 → F02, F05 → F03, F05 → F07
- F06 → F02, F06 → F03, F06 → F07
- F07 → F02, F07 → F03

## 4. Waves

| Wave | Features | Paralelo? |
|------|----------|-----------|
| 1 | F01 | não (fundação) |
| 2 | F02 | não (depende de F01) |
| 3 | F03 | não (depende de F02) |
| 4 | F07 | não (depende de F03; fecha a máquina de estados de ingresso antes da wave final) |
| 5 | **F04, F05, F06** | **sim** — três features, cada uma em branch própria (worktree), implementadas ao mesmo tempo e integradas por três PRs separados. Elas dependem todas de F01-F03-F07 (já na `main`), mas não dependem umas das outras: F04 mexe em páginas de frontend + rota de compra na vitrine, F05 mexe só nos três endpoints da API de parceiros, F06 mexe só em check-in/painel. Arquivos praticamente disjuntos — é a wave certa pra provar paralelismo sem o merge virar uma luta o tempo todo. |

## 5. Critérios de aceite por feature

Cada critério cita a(s) regra(s) do brief que ele cobre. Critérios marcados **[cross]** atravessam
a fronteira de outra feature — é o que prova que o que uma feature provê chega e funciona na que
consome.

### F01 — Contas e Autenticação

- C1. Um visitante consegue criar conta de participante (nome, e-mail, senha) e, com ela, logar e
  deslogar.
- C2. As contas de organizador A e B vêm só da seed; não existe rota de cadastro de organizador no
  produto.
- C3. Um token/sessão de participante não serve para acessar rotas de organizador, e vice-versa.

### F02 — Eventos e Gestão

- C1. Criar evento com data de início no passado é rejeitado, ao criar e ao editar (R01).
- C2. Evento nasce `draft`; só aparece na vitrine e na API depois de publicado e enquanto não
  cancelado (R02).
- C3. Reduzir a lotação abaixo das vagas ocupadas é rejeitado; aumentar é aceito (R03).
- C4. Mudar o preço não altera o valor de compras já feitas (R03).
- C5. Cada evento tem uma URL própria de gestão (R04).
- C6. **[cross — consumido por F06/F07]** Um organizador não vê nem opera eventos de outro
  organizador, nem acessando a URL de gestão diretamente; participante e visitante não acessam essa
  área (R13).

### F03 — Compra e Vagas (motor)

- C1. Vagas ocupadas = pendentes + confirmados; vagas disponíveis = lotação − ocupadas; evento
  cancelado tem 0 vagas disponíveis (R05).
- C2. A compra nasce `pending`, ocupa vaga imediatamente e responde sem esperar o gateway (R06).
- C3. Sem vaga disponível, a compra é recusada (R07).
- C4. **[cross — consumido por F04 e F05]** Compras simultâneas pela vitrine e pela API, disputando
  o mesmo evento, nunca deixam as vagas ocupadas passarem da lotação (R07) — é o teste de carga do
  passo 15 do fluxo do avaliador, que mistura os dois canais.
- C5. Gateway aprova → `confirmed`; gateway recusa → `declined` e libera a vaga (R08).
- C6. Cada ingresso tem código único, mesmo entre ingressos cancelados (R09).
- C7. O preço cobrado é o vigente no momento da compra, não o atual (R03 + C4 de F02).

### F04 — Vitrine e Meus Ingressos

- C1. **[cross — depende de F02]** Rascunho não aparece na vitrine; publicado aparece com o preço e
  as vagas corretas (R02).
- C2. **[cross — depende de F03]** Sem vaga, a vitrine mostra "Ingressos esgotados" no lugar da
  compra (R07).
- C3. **[cross — depende de F03]** "Meus ingressos" mostra evento, status e código de cada ingresso
  do participante logado (R09).
- C4. **[cross — depende de F07]** Depois do cancelamento (até 10s), o evento some da vitrine e o
  ingresso do participante aparece como estornado/cancelado em "Meus ingressos" (R11).

### F05 — API de Parceiros

- C1. As três rotas seguem o contrato fixo: campos, status HTTP, mensagens de erro.
- C2. Sem `X-Api-Key` ou com chave inválida, as três rotas respondem 401 `unauthorized`.
- C3. **[cross — depende de F02]** `GET /events` só lista eventos publicados e não cancelados, com
  `availableSeats` batendo com R05.
- C4. **[cross — depende de F03]** Uma compra pela API ocupa a mesma vaga que uma compra pela
  vitrine disputaria (mesmo `PurchaseService` de F03) — é a outra metade do teste de concorrência
  cross-canal.
- C5. **[cross — depende de F07]** Depois do cancelamento, a compra pela API responde 404
  `event_not_available` (R11).

### F06 — Check-in e Painel

- C1. A mensagem de check-in segue exatamente a ordem de prioridade de R10.
- C2. **[cross — depende de F03]** O check-in só libera entrada pra ingresso `confirmed` que ainda
  não tinha passado por check-in, e isso é validado contra o status real do ingresso vindo do motor
  de compra.
- C3. Os seis números do painel (R12) batem com o estado real dos ingressos do evento.
- C4. **[cross — depende de F07]** Depois do cancelamento, o check-in responde "Evento cancelado" e
  o painel reflete os ingressos estornados (R11 + R12 juntos).
- C5. **[cross — depende de F02]** Um organizador não enxerga o painel nem o check-in de um evento
  que não é seu (R13).

### F07 — Cancelamento de Evento

- C1. Cancelar só é possível em evento publicado; depois de cancelado, o evento não pode ser
  editado nem republicado — é irreversível (R11).
- C2. Em até 10s, confirmados → estornados e pendentes → cancelados.
- C3. Uma resposta do gateway que chegue depois do cancelamento não muda o status de nenhum
  ingresso — mesmo que o gateway, nesse meio tempo, tivesse aprovado ou recusado (R11).
- C4. **[cross — consumido por F04/F05/F06]** O efeito do cancelamento é observável nas três
  superfícies: vitrine (evento some), API (404 em nova compra) e check-in/painel (mensagem e
  contagem de estornados) — ver C4 de F04, C5 de F05 e C4 de F06.

## 6. Fora de escopo

- Autenticação/autorização robusta (2FA, recuperação de senha por e-mail, OAuth) — só sessão
  simples por e-mail/senha.
- Cadastro de organizador pelo produto (vem da seed).
- Gateway de pagamento real, e-mail, notificações, tempo real (WebSocket/polling automático).
- App mobile e qualquer critério de qualidade visual/design.
- Mais de um ingresso por compra, mapa de assentos, cancelamento/transferência de ingresso pelo
  participante.
- Fuso horário além de "o que for conveniente" — datas de teste sempre com folga de dias.
- Deploy e qualquer ambiente além do local via Docker Compose.
