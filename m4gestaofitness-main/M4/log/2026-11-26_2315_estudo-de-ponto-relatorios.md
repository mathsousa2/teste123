---
data: 2026-11-26
titulo: Estudo de ponto — relatórios PDF reestruturados (por perguntas, contra a régua da cidade), busca normalizada
estado: preview
resumo: 0103–0105 aplicadas; completo com Destaques/Este ponto × cidade/Público/Poder de compra/Crescimento/Concorrência/Empresas/Acesso/Imóveis/Método; comparação com placar por tema e barras; 2 erros meus corrigidos (padrão IPTU invertido; busca trazia rua errada)
area: ferramentas
tipo: build
---

- Pedido: «o completo parece o resumo», comparação fraca; pesquisar endereços, gerar PDFs e moldar. Gerador de prévia: `bun run scripts/regiao/previa_relatorio.tsx <pasta> "<end1>" "<end2>"…` (mesmo componente da tela, Chrome headless); exemplos em ~/Downloads/estudo-ponto-bases/relatorios-exemplo.
- Régua da cidade (0103, regiao_referencia): densidade urbana 11.329; renda pc R$ 2.728 e dom R$ 7.239 (jul/2022, corrigidas pelo IPCA na tela); 33,3% apto; 40,4% B2+; 64,8% 15–59; 1.805 moradores/academia; 0,459 empregos/morador; apto típico R$ 433.593.
- analisar() gera Pontos fortes / Pontos de atenção por regras explícitas (≥1,2× / ≤0,8× a cidade etc.) — também na tela agora.
- 🔴 ERRO DO ASSISTENTE: legenda do padrão IPTU dizia «A = mais alto»; em SP o A é o MAIS SIMPLES (F mais alto). Corrigido na tela e no PDF.
- 🔴 ERRO DO ASSISTENTE: busca «rua nossa senhora das merces 847» trazia «R ROSA DE NOSSA SENHORA» (NSRA abreviado). 0105: regiao_normaliza_logradouro dos dois lados. 0105 pelo conector estourou o tempo (UPDATE 1,5 mi) e foi DESFEITA pelo servidor; reaplicada pela conexão direta em transação única + linha em supabase_migrations (mesmo formato).
- 0104: empresas grandes com razão social quando o fantasia é código («FILIAL 1269», «EST UNIF»); a mesma empresa aparece uma vez (a mais próxima).
- Reversibilidade: funções/tabela regiao_* aditivas; UPDATE da coluna busca é recalculável pela função.
- Pendente: «pode publicar»; isócrona de carro lenta (~20 s).
