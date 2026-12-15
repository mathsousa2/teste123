# Jabaquara — a Rua Guian não atravessa mais a Marapés (08/10)

Bug visto pelo Gustavo depois do merge do #59: duas faixas de calçada cruzavam a Rua dos Marapés e
entravam no terreno do outro lado. Causa: a Guian começava 30 m antes da esquina; a pista dela
ficava escondida sob a da Marapés, mas as calçadas (topo +0,12) apareciam.

- Cada faixa da Guian nasce na Marapés: calçadas no alinhamento (y 0), pista no meio-fio (y −3).
- A calçada da Marapés do lado do lote ganhou a abertura por onde a pista da Guian entra.
- Só `src/components/projetos/jabaquara/cena.ts`; vale para /projetos/jabaquara e /jabaquara2.
- Ramo `projetos-jabaquara-faixa` a partir do main 171ec561.
