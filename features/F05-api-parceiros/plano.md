# F05 — Plano

1. `PartnerApiKeyGuard`.
2. `PartnerController`: as três rotas, com a ordem de validação do enunciado.
3. DTO de validação do corpo da compra (class-validator): e-mail bem formado, `cardNumber` com
   exatamente 16 dígitos.
4. Testes: contrato de cada rota (campos e status exatos), 401 sem/errada chave, 422/404/409 na
   ordem certa, compra pela API contando na mesma vaga que uma pela vitrine (teste de integração
   que chama os dois caminhos).
