---
data: 2026-12-13
titulo: Máquinas no inventário, etapa 2 — regras do banco (0249), QR curto /i/ e foto inteira
estado: preview + banco real; nada no main
resumo: 0249 aplicada em produção; etiqueta com QR curto /i/<código da unidade>/<nº> (opção B do Gustavo); página da máquina mostra a foto oficial inteira
area: zelo, inventario, banco
tipo: build, decisao, correcao
---

- Pedido: «segue para a próxima etapa das máquinas»; depois «b» (QR curto) e «pode aplicar».
- **0249** (commits 4af22cc7, 131979ee), aplicada em produção às 20:05 UTC de 13/12 (livro 20261213200531):
  - número único por dono (unidade oficial ou empresa);
  - gatilho `care_machines_dono_oficial`;
  - sigla única no cliente, com `m4_unidades.etiqueta_antiga` reservando a RDP no M4 inteiro;
  - caiu `care_units_code_key`;
  - `m4_unidades.codigo_qr` (6 caracteres, único, não muda).
  - Reversível: o caminho de volta está no cabeçalho da migração.
- **Medido antes da escolha:** o QR com a categoria tem 74–80 letras e dá 41–45 módulos; a etiqueta oficial foi desenhada para 33 módulos. O QR curto tem 43 letras e dá 33 módulos. O Gustavo escolheu o curto (decisão D-27).
- Rota `/i/$codigo/$numero` leva a `/<rede>/<unidade>/inventario/<nº>`. As etiquetas (PNG, A4, ZIP, ficha do Zelo) usam o QR curto; o leitor do app aceita o formato novo.
- Foto cortada (pergunta do Gustavo): `object-cover` em 190 px, com véu, virou `object-contain` em 260 px, sem véu (647c528c).
- Medido: acesso do dono idêntico antes e depois; testes 187/2617 no worktree; build em pasta limpa ok; preview `/i/8F977E/30` → máquina 030; ficha mostra `/gavioes/riodaspedras/inventario/maquinas/30`.
- Pendências:
  - visão do professor (não há login de professor);
  - telas do Zelo abrirem a ficha nova;
  - impressões digitais do banco não remedidas.
