---
data: 2026-10-20
titulo: Mercês — recuo de 5 m no subsolo (LPUOS conferida), entrada de 5,50 livres e fundo aberto
estado: preview
resumo: Subsolo das duas «Padrão» a 5,00 m do alinhamento; rampa com 5,50 livres; «Padrão + mezanino retângulo» com o fundo aberto e pátio de travadas. 71 → 58 vagas (+13 travadas no retângulo). No preview, não no main.
area: projetos
tipo: decisão
---

- **Pedido:** um arquiteto disse que o subsolo precisa de 5 m de recuo da rua. Conferido no texto consolidado da Lei 16.402 (com as Leis 18.081 e 18.177/2024), no Quadro 3, no Decreto 57.521 e no COE (Lei 16.642 + Decreto 57.776). **Procede:** o art. 65 manda recuar a edificação; o art. 68 só dispensa o subsolo dos recuos laterais e de fundo (até 6 m de afloramento). Em ZM o recuo de frente é de 5 m. Ele só cai pelo art. 69 (≥50% da face de quadra no alinhamento) ou pelo art. 67 § 2º (calçada de 5 m).
- **COE Anexo I 8.3 (texto oficial):** a rampa começa a no mínimo **4,00 m do alinhamento** (até 5% antes dela). Nas duas «Padrão» ela começa no alinhamento: **está irregular**. Perguntei a ele se aplico. PENDENTE.
- **Aplicado (ramo `projetos-merces-recuo` 404a9ceb, preview 4ccaaa0c):**
  - nas duas «Padrão» a contenção fica em y 5,00–5,40; sai a fileira 1 (11 vagas); o corredor 1 encosta na contenção; o núcleo anda 0,60 e a recepção vai de 42 para 45 m²;
  - entrada e rampa com **5,50 livres** (parede da rampa em x 24,30; COE 8.D: 2,75 por sentido). As vagas ao lado da rampa param na parede dela: −2 vagas. A pista lá embaixo continua com 5,00;
  - só no «Padrão + mezanino retângulo»: a parede do fundo do subsolo sai; pátio em −3,20 até a divisa, sobre aterro, com arrimo e guarda-corpo de 1,10; **13 travadas** atrás da fileira 6. Um corredor a mais no pátio daria só +1 vaga, por isso entraram as travadas. Permeabilidade 0, **sem aviso** (pedido dele).
  - vagas: retângulo 58 + 13 travadas; L 58 (antes, 71 nas duas). Academia 1.082 e mezanino 525 iguais; outorga igual. As outras 4 versões não mudam (teste).
- **Testes:** 3 novos em `mercesSubsolo.test.ts`; projetos 12 arquivos / 140 testes; `tsc` limpo. 3D e croqui conferidos em fotos do Chrome headless (planta, três quartos, traseira, implantação, subsolo, corte A).
- **Pergunta dele, respondida na conversa:** 2 rampas de 2,75 em lados opostos × 1 de 5,50. Conclusão: não vale. Perde vagas, faz dois dentes na academia e pede duas guias rebaixadas (COE 8.C: no máximo 50% da testada). A capacidade de uma rampa de mão dupla sobra.
- **Reversibilidade:** total. O ramo não está no main; as flags `RECUO_SUBSOLO`, `FUNDO_ABERTO` e `RAMPA_X0` em `montar()` voltam o desenho anterior.
