---
data: 2026-12-06T14:55:00Z
titulo: Matheus IV prepara corrida do Uber com link universal (fase 1) — ramo assessor-uber
estado: EM ANDAMENTO — no ramo assessor-uber, NÃO no main (aguarda «pode publicar»)
---

- **Pedido do Gustavo (06/12):** «conectar uber para as pessoas pedirem para o matheus chamar uber».
- ⭐ **Decisão de fase 1 e o argumento:** a Uber não abre a API de pedir corrida em nome de quem usa (Rides API fechada; Guest Rides só com Uber for Business aprovado). Então o Matheus IV **não chama o carro**: acha o destino no Google (mesma `GOOGLE_PLACES_SERVER_KEY` / `buscarNoGoogle` do «Qual destes?», nenhuma chave nova) e devolve o **link universal oficial** `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=…&dropoff[longitude]=…&dropoff[nickname]=…&dropoff[formatted_address]=…`. A pessoa toca, confere o preço e confirma no app da Uber.
- **Código:**
  - `src/lib/assessor/uber.ts` (puro): `decidirDestino` (nada achado → pede endereço; 1 achado / 1 parecido / dito com número → pronto; senão até 3 opções), `ehLugarPessoal` («casa», «trabalho», «academia»… → pergunta o endereço, não busca), `linkUber` (origem dita → `pickup[latitude]…`; senão `pickup=my_location`), `textoCorridaPronta` («*Corrida pronta para confirmar no Uber*», nunca «chamei»).
  - `ferramentas.ts`: ferramenta `preparar_uber` {destino, origem|null}, **não estrita** (regra do teste de limites: estritas só as que propõem), validada com zod; porta nova `buscarDestinos`; resultado `corrida`.
  - `nucleo.ts`: porta `buscarDestinos` em `DepsAssessor`; quando a ferramenta devolve `corrida`, o turno responde com o texto do SISTEMA (link intacto, a IA não reescreve link).
  - `deps.server.ts`: `buscarDestinos: (texto) => buscarNoGoogle(texto, 5)` (com lat/lng). Vale para WhatsApp e app.
  - `claude.server.ts`: bloco «Uber» no sistema (nunca dizer que chamou/pediu; casa/trabalho → perguntar; ambíguo → perguntar qual e chamar de novo).
- **Testes:** `bunx vitest run src/lib/assessor` = **427 passaram** (novos: `__tests__/uber.test.ts` + 5 casos de `preparar_uber` em `ferramentas.test.ts`; lista de ferramentas atualizada). `tsc --noEmit` limpo. Lint: os arquivos grandes já tinham erros de prettier no main (ferramentas 137 → 149 por linhas longas novas; não reformatei o arquivo inteiro).
- **App (ramo `uber` em ~/Downloads/m4-matheus-iv-uber):** conector Uber em «Transporte» (só sigla, sem logo baixado), link tocável no chat + botão «Abrir no Uber».
- ⏳ **Fase 2 (não feita) — Uber Guest Rides / Uber for Business:** precisa conta Uber for Business da M4, pedido de acesso à API (Guest Rides) aprovado pela Uber, OAuth client credentials (scope `guests.trips`), quem paga (a conta da empresa — política de uso por pessoa), webhook de status da corrida, e consentimento/telefone do passageiro. Perguntas a fazer à Uber: elegibilidade no Brasil, custo, limite de corridas, se aceita pedido iniciado por assistente via WhatsApp. Com isso o Matheus poderia pedir de fato, sempre com «sim» (seria proposta, estrita).
- ⚠️ **Pendências:** publicar só com «pode publicar»; validar no celular que o link abre o app da Uber já com o destino (iOS e Android); decidir com o Gustavo se a fase 2 vale (exige conta empresarial e paga na conta da M4).
