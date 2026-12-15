---
data: 2026-12-05
titulo: Estudo de ponto — busca de endereço pesa o número e não confunde bairro com município (0160)
estado: no ar
resumo: «Av Ipanema 5045» (Sorocaba) não aparecia; correção global do ranking da busca, migration 0160 aplicada e publicada
area: estudo-de-ponto
tipo: correcao
---

- Relato do Gustavo (05/12): nas duas formas («Av Ipanema 5045» e «… Jardim Novo Horizonte») não dava para escolher o endereço específico; notou o mesmo em outros endereços.
- Causa 1 (medida): o endereço existia (regiao_buscar_rua → AVENIDA IPANEMA 5045, Sorocaba, interpolado), mas empatava em semelhança 1 com 16 «Ipanema»; a mistura punha a Grande SP primeiro e cortava em 8. O número não pesava.
- Causa 2 (medida): o texto depois do número era lido como município por «contém»: «jardim novo horizonte» → município Novo Horizonte → filtro zerava a busca.
- Correção (0160): função nova `regiao_busca_partes` (nome, número, município forte/fraco, bairro); município só no fim do texto — forte (sozinho ou após vírgula/hífen/barra) filtra, fraco só prefere; candidato que cobre o número vem antes; bairro desempata; «- SP» e CEP no fim ignorados. Mistura no servidor (estudoPonto.functions.ts) desempata pelo número (exato > interpolado) antes da Grande SP.
- Teste antes de aplicar em pg_temp (sem tocar no banco): Ipanema 5045 em 1º nas 4 formas; Ibitirama 1951, Mercês 847, Rio das Pedras 341, Oscar Freire 1000, Augusta 1500 SP, Juruá 253 Barueri sem regressão.
- tsc limpo; vitest 2167/2167 no worktree. ACL conferida: as 3 funções só service_role.
- Reversível: reaplicar os corpos de regiao_buscar_endereco/regiao_buscar_rua da 0158 e reverter o commit; regiao_busca_partes pode ficar.
- Publicado no main com autorização explícita («depois de corrigido pode postar direto»).
