---
data: 2026-11-27
titulo: 🔴 Banco do M4 em somente leitura por ~5 min (WAL do envio da Grande SP) + atualização automática das bases
estado: no ar (preview); agendamentos instalados no Mac
resumo: envio de 2,1 mi endereços gerou 4 GB de WAL; banco+WAL encostou nos 8 GB e o Supabase travou gravações ~21h45–21h50 BRT; disco cresceu sozinho para 12 GB; carregador e atualizador agora medem banco+WAL em lotes; launchd agenda IPCA/CNPJ/semestrais
area: ferramentas
tipo: erro do assistente
---

- 🔴 ERRO DO ASSISTENTE: a trava do carregador olhava só pg_database_size. O COPY de 2,1 mi linhas (mais 2 tentativas desfeitas por statement_timeout de 2 min no pooler) gerou 4 GB de WAL; banco 3,5 + WAL 4 ≈ 7,6 GB de 8 GB → Supabase pôs o M4 INTEIRO em default_transaction_read_only = on (~21h45–21h50 BRT, 26/11). Nada perdido (cada passo numa transação). O Supabase expandiu o disco para 12 GB sozinho às 21h50 (próxima mudança de disco só 6 h depois).
- Fatos medidos: max_wal_size = 4 GB → o WAL fica PARADO em ~4 GB (não volta a zero); CHECKPOINT é negado ao papel postgres (pg_checkpoint); PGOPTIONS é ignorado pelo pooler — statement_timeout só cai com SET dentro da sessão.
- Correções: scripts/regiao/atualizar/comum.sh: envio em lotes de 200 mil linhas; antes de cada lote mede banco+WAL contra DISCO_GB (~/.config/m4/supabase-disco-gb = 12) e para acima de 70%; espera o WAL voltar abaixo de 4,3 GB; para se o banco estiver em somente leitura; notificação no Mac.
- Custo: disco 12 GB = 4 GB acima dos 8 inclusos ≈ US$ 0,50/mês. Micro (1 GB RAM) seguia em 60–62% de memória com a Grande SP.
- Atualização automática (launchd, 3h; roda ao acordar se o Mac estava desligado): ipca mensal (dia 15); cnpj trimestral (dia 20 de jan/abr/jul/out; confere ±15% antes de enviar); aprova/gtfs/metro semestrais (10 de mar/set, só se a fonte mudou); lembretes para o assistido: ITBI (site da Prefeitura recusa download automático — não contornar), GeoSampa, anual (IPTU, RAIS, Vigitel, ruas). Instalação: ~/Downloads/estudo-ponto-bases/atualizar; logs em ~/Library/Logs/m4-estudo-ponto; desinstalar: instalar.sh --remover.
- Reversibilidade: agendamentos removíveis com instalar.sh --remover; dados da Grande SP marcados (municipio não nulo, uso_geo='cnefe', tipo='projeto_residencial').
