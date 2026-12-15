---
data: 2026-11-27
titulo: Estudo de ponto — raio-x dos polos, busca por nome em produção e ticket Start (duas sessões no mesmo trabalho)
estado: preview (ramo estudo-de-ponto @ 319873b8); raio-x dos polos e chave do Google NO AR
resumo: Raio-x dos polos (0115) e chave do Google em produção publicados; o ticket dos planos Gaviões foi feito por DUAS sessões ao mesmo tempo, ficou o da outra (0116_start) e o meu virou 0117 sem uso.
area: estudo-de-ponto
tipo: build, erro-do-assistente, decisao
---
- **Raio-x dos polos (0115, NO AR 4ba28ef2)**: empresas no mesmo endereço (CNPJ; shopping 120 m, demais 60 m), academias dentro, 5 marcas; lojas/vagas/ABL dos shoppings da capital. Origem: o Santana Parque Shopping (172 m da R. Cons. Moreira de Barros 2841) estava no banco, mas escondido no fim da grade.
- **Busca por nome em produção**: `GOOGLE_PLACES_SERVER_KEY` posta pelo Gustavo no ambiente Production; reconstruído com commit vazio (fc329eb0); conferido no DOM de m4gestaofitness.com.br.
- 🔴 **Duas sessões fizeram o ticket ao mesmo tempo** (o Gustavo pediu numa, depois noutra). As duas aplicaram uma «0116» no Supabase: `0116_regiao_termometro_start` (04:41 UTC, outra sessão) e `0116_regiao_termometro_precos` (04:55, esta).
  - Comparação das coletas (122 unidades): 15 diferenças, todas erro MEU — o iframe escondido não esperou a página e marcou 12 unidades como «sem planos» (Jaraguá, Paulista, Tremembé, Saúde, Paraíso…); errou Hortolândia, Aracaju, Taubaté; e não achou Pimentas (`spbonsucesso`) nem Paulicéia (`spsaobernardo`). Conferi só a Jaraguá, e cedo demais.
  - **Decisão:** fica a da outra sessão (histórico `regiao_termometro_preco`, premium à parte, teste). A minha virou `0117_regiao_termometro_precos.sql` — arquivo renumerado, ⚠️ no `schema_migrations` o registro continua com o nome `0116_regiao_termometro_precos`. Colunas `precos`/`precos_data` ficam no banco SEM USO (não apagar dado sem autorização). Reversível: drop das duas colunas, se ele autorizar.
  - Conferência dos preços: 30 dias (era 18 na outra sessão; o Gustavo escolheu mensal). `gavioes.sh` passou a se identificar só como «M4-estudo-de-ponto» (antes «Mozilla/5.0 (Macintosh) …»; o site responde 200 aos dois).
  - CSV descartado renomeado: `~/Downloads/estudo-ponto-bases/gavioes/precos_planos_2026-11-27_DESCARTADO-leitura-incompleta.csv`.
- Lição: leitura em lote de página que monta no navegador — «vazio» é «não sei» até conferir à mão uma amostra das vazias, com espera longa (§3).
- Suíte na pasta limpa: 146 arquivos, 2.105 testes (era 145 / 2.102; +1 arquivo / +3 testes = `termometroTicket.test.ts`).
- Pendente: «pode publicar» para o ticket; ativos das unidades (recalibrar termômetro e polos).
