---
data: 2026-12-01 16:00 UTC
titulo: Termômetro de marcas no estudo de ponto — separação medida: premium 79–82%, volume 44–62% (50 = sorteio); convivência fora da nota
estado: NÃO no main — ramo estudo-termometro-marcas, no preview (5e63ad5a); 0141 APLICADA (tabelas internas novas, sem efeito no main)
resumo: 688 unidades de rede da Grande SP com perfil de 1,5 km (759 estudos, regiao_estudo); nota 0–100 por marca independente; teste de acerto LOO guardado em regiao_marca_teste (Bodytech 82, Bio Ritmo 79, Panobianco 62, SkyFit 56, Gaviões 55, Bluefit 50, Smart Fit 44); Nation só 2 em SP → sem nota, comparação unidade a unidade; ticket da região por faixas + vão
area: estudo
tipo: registro
---

- **Pedido** (Gustavo, 01/12): termômetro por marca (Gaviões/Bio Ritmo/Nation, unidades da mais parecida) + termômetro geral (qual marca se encaixa); depois: 4 (ticket) ok, 5 (histórico) adiado, 6 (teste de acerto) com o cuidado de que um ponto serve a várias marcas (Smart Fit a metros da Nation no Anália Franco) → convivência como parâmetro; «pode fazer tudo». Pergunta: Bodytech entra? — sim (17 na Grande SP).
- **Base**: regiao_concorrente até 60 km da Sé (759 unidades) → regiao_estudo(lat, lon, 'raio', 1500) por unidade via DB_URL, 3 por vez, ~3,5 s cada, 0 erro → 688 cobertas. Perfil = `perfilMarca` (src/lib/tools/termometroMarcas.ts), a mesma função do ponto na tela: moradores, renda pc, % B2+, % A, empregos 50+, hab/academia, metrô/trem e shopping mais próximos. Bio Ritmo corporativas (Bradesco ×2, Santander ×3, Porto Seguro) marcadas e fora.
- **Nation CT**: site nationct.com — só Paulista, Anália Franco (pré-venda/inaugurada?) e Copacabana. Sem nota (mínimo 10); comparação direta. 100% das unidades com academia de volume a ≤500 m.
- ⭐ **Medição (LOO, AUC)**: com convivência DENTRO da nota, separação média 58% (Bio Ritmo 63%); SEM, 61% (Bio Ritmo 79%, Bodytech 82%). Decisão: convivência fora da nota e visível ao lado. Volume ≈ sorteio entre si = mesmos lugares (confirma a observação dele). K (1, 3, 5, 10 vizinhos) quase não muda.
- **Tela** (preview, Av. Reg. Feijó 1425): Bodytech 74 · Bio Ritmo 68 · Bluefit 52 · Panobianco 35 · Smart Fit 28 · SkyFit 26 · Gaviões 19; Nation: Anália Franco 96% parecida, Paulista 46%; ticket a 4 km: volume R$ 110–175 (mediana 120), premium R$ 480–499, vão R$ 175–480.
- **Aplicação**: 0141 (172 KB) pela conexão direta + linha em supabase_migrations (conector estoura). Porteira: 0 bloqueio; «para ver» = decimais longos do perfil (pct_a, hab_acad) — falsos positivos de cartão.
- ⚠️ **Erros meus**: (1) primeira tabela do teste parecia melhor (mediana sem esconder direito); o AUC honesto é mais baixo — mostrado assim a ele. (2) de novo subi ao preview depois de um merge com conflito (comando encadeado) — sem efeito, refeito; regra na memória.
- **Adiado (decisão dele)**: histórico de abertura/fechamento (CNPJ da Receita); espaço vazio, canibalização, tamanho de loja, vagas e aluguel quando juntar com /projetos (iptu_area de shopping = lote inteiro).
- **Reversibilidade**: tabelas novas (drop); código só no ramo.
