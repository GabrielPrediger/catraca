# Enunciado original — Catraca: do brief ao produto em modo agente

> Copiado da plataforma do curso no momento em que o desafio foi lido, preservado aqui porque o
> README.md da raiz foi substituído pela documentação da entrega (exigência do próprio enunciado).

Desafio referente ao módulo Desenvolvimento em modo agente.

A Catraca vende ingressos para eventos pequenos: shows em bar, workshops, meetups. A fundadora
descreveu o produto em uma página e o time decidiu construir o MVP em modo agente. A primeira
tentativa foi rápida e enganosa. Cada feature saiu redonda na própria sessão: a compra funcionava,
o check-in funcionava, o cancelamento funcionava. Juntas, não. Evento cancelado continuava deixando
gente entrar, o painel somava estorno como receita e, num pico de vendas, um show de 100 lugares
vendeu 112 ingressos. Cada agente jurava que a sua parte estava pronta, e estava, sozinha.

O código da primeira tentativa foi descartado. Você começa do zero, só com o brief, e entrega o MVP
construído por agentes, com especificações que se conectam e com cada feature aprovada por um
avaliador que não foi quem a implementou.

## Quem usa

- **Visitante**: sem login, vê a vitrine de eventos.
- **Participante**: cria a própria conta (nome, e-mail e senha), entra, sai, compra ingressos e vê
  os próprios ingressos.
- **Organizador**: não se cadastra pelo produto; as contas de organizador vêm da seed. Cria e opera
  os próprios eventos.
- **Parceiro**: sistema externo que vende ingressos pela API de parceiros, autenticado por uma
  chave.

## Status do ingresso

| Rótulo (interface) | Valor (API) | Quando se aplica |
|---|---|---|
| pendente | `pending` | compra criada, aguardando a resposta do gateway |
| confirmado | `confirmed` | o gateway aprovou |
| recusado | `declined` | o gateway recusou |
| cancelado | `cancelled` | estava pendente quando o evento foi cancelado |
| estornado | `refunded` | estava confirmado quando o evento foi cancelado |

Ter passado pelo check-in não é um status: é uma informação à parte (`checkedIn`).

## Regras de negócio (R01–R13)

**Eventos**

- R01. Um evento tem nome, data e hora de início, local, lotação (inteiro, mínimo 1) e preço (em
  reais, maior que zero). A data de início precisa estar no futuro, ao criar e ao editar.
- R02. Todo evento nasce como rascunho. Só evento publicado e não cancelado aparece na vitrine e
  na listagem da API de parceiros e aceita compras.
- R03. A lotação nunca pode ficar menor que as vagas ocupadas (R05). Mudança de preço vale só para
  as compras feitas depois dela.
- R04. Cada evento tem uma página de gestão com endereço (URL) próprio, onde o organizador edita,
  publica, cancela, faz o check-in e vê o painel.

**Vagas e compra**

- R05. Vagas ocupadas são os ingressos pendentes mais os confirmados. Vagas disponíveis são a
  lotação menos as vagas ocupadas; em evento cancelado, são zero.
- R06. Cada compra é de um ingresso, feita pelo participante na vitrine ou pelo parceiro na API. A
  compra nasce pendente, já ocupa vaga e é respondida sem esperar o gateway.
- R07. Sem vaga disponível, a compra é recusada: a vitrine exibe "Ingressos esgotados" e a API
  responde `sold_out`. As vagas ocupadas nunca passam da lotação, nem com compras simultâneas.
- R08. Quando o gateway aprova, o ingresso fica confirmado. Quando recusa, fica recusado e a vaga é
  liberada.
- R09. Cada ingresso tem um código único, usado no check-in. Em "Meus ingressos", o participante vê
  o evento, o status e o código de cada ingresso que comprou.

**Check-in**

- R10. Na página de gestão do evento, o organizador informa o código de um ingresso. A primeira
  situação verdadeira da lista abaixo, seguindo a ordem, define a mensagem exibida:
  1. O código não existe ou é de outro evento: "Ingresso inválido para este evento"
  2. O evento está cancelado: "Evento cancelado"
  3. O ingresso não está confirmado: "Ingresso não confirmado"
  4. O ingresso já passou pelo check-in: "Ingresso já utilizado"
  5. Nenhuma das anteriores: "Entrada liberada"

**Cancelamento**

- R11. O organizador pode cancelar um evento publicado, e o cancelamento é irreversível. Em até 10
  segundos, os ingressos confirmados passam a estornados e os pendentes a cancelados. Resposta do
  gateway que chegue depois não muda o status de nenhum deles.

**Painel**

- R12. A página de gestão mostra o painel do evento: Confirmados, Pendentes, Check-ins, Vagas
  disponíveis, Receita (preço vigente no momento de cada compra), Estornados.

**Acesso**

- R13. Na área de organizador, cada organizador só vê e opera os próprios eventos, inclusive
  acessando diretamente o endereço da página de gestão de um evento de outro organizador.
  Participante e visitante não acessam a área de organizador.

## Gateway de pagamento simulado

| Final do cartão | Resultado | Atraso |
|---|---|---|
| 0001 | aprovado | 2–5s |
| 0002 | recusado | 2–5s |
| 0003 | aprovado | 30–40s |
| 0004 | recusado | 30–40s |
| qualquer outro | recusado | 2–5s |

Cartão precisa ter 16 dígitos, senão a compra é rejeitada antes de criar o ingresso.

## API de parceiros (contrato fixo)

Header obrigatório: `X-Api-Key`. Sem ele, ou com chave inválida: 401 `{"error":"unauthorized"}`.

```
GET /api/partner/events
200 [{ "id", "name", "startsAt", "priceCents", "availableSeats" }]

POST /api/partner/events/{eventId}/purchases
{ "buyerEmail", "cardNumber" }
202 { "ticketId", "code", "status": "pending" }
422 {"error":"invalid_request"} | 404 {"error":"event_not_available"} | 409 {"error":"sold_out"}

GET /api/partner/tickets/{ticketId}
200 { "ticketId", "code", "eventId", "status", "checkedIn" }
404 {"error":"ticket_not_found"}
```

## Contrato interno (vitrine/organizador)

```
POST /sessoes... (ver auth: /auth/signup, /auth/login, /auth/logout, /auth/me)
POST /events, PATCH /events/:id, POST /events/:id/publish, POST /events/:id/cancel
GET /vitrine/events
POST /me/purchases, GET /me/tickets
POST /events/:id/checkin, GET /events/:id/painel
```

## Fora de escopo

- Autenticação/autorização robusta (2FA, recuperação de senha, OAuth).
- Cadastro de organizador pelo produto.
- Gateway de pagamento real, e-mail, notificações, tempo real.
- App mobile e qualidade visual — nenhum critério avalia design.
- Mais de um ingresso por compra, mapa de assentos, cancelamento/transferência pelo participante.
- Deploy e qualquer ambiente além do local via Docker Compose.

## Entregável

Repositório público no GitHub, tudo na branch `main`, com PRD, specs/planos/contratos por feature,
relatórios de avaliação independente, arquivo de estado, harness mínimo, pelo menos uma wave em
paralelo integrada por PRs, e um README com Como rodar / Endereços / Credenciais / Mapa dos
artefatos / Decisões.
