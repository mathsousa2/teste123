---
data: 2026-10-15 13:26 UTC
titulo: Santana sem garagem — térreo convencional sobre aterro, quina dos andares cortada como a da farmácia, jardim dos fundos virou 8 vagas travadas; 47 vagas
estado: NÃO no main — ramo projetos-santana; no preview fixo
resumo: Santana v2: sem garagem (aterro + arrimo até 5,95 m), andares com a quina de 3 m da farmácia (780 m², fundo y 39,21), fileira E travada no lugar do jardim; 47 vagas (39 livres, 6 da farmácia, 8 travadas); 1.979 testes
area: projetos
tipo: registro
---

- **Corrige** `M4/log/2026-10-15_1312_projetos-santana-farmacia-esquina-declive.md` em três pontos, todos pedidos do Gustavo (15/10), com os prints dele.
- **Quina** — «deixe a quina do prédio da academia acompanhando a testada da farmácia no mesmo formato». Os andares têm agora a mesma quina cortada da farmácia (catetos de 3 m), com 5 lados e vidro nas duas fachadas e na quina. O fundo foi resolvido de novo para fechar 780 m²: **y 39,21** (era 38,98) e área 780,05. O pilar da quina saiu, porque ficava fora da laje. ⚠️ Não há mais marquise sobre a porta da farmácia.
- **Sem garagem** — «ter uma garagem dessa vai me custar muito, temos que fazer igual o térreo convencional parecido com vilaprudente». O térreo é um piso só em ±0,00 e a parte baixa sobe até ele em aterro, com **muro de arrimo de até 5,95 m** na quina da frente à esquerda e na divisa do vizinho. ⚠️ O custo do aterro e do arrimo não foi orçado. Com isso saíram as 30 vagas da garagem.
- **Jardim dos fundos → vagas** — «essa área verde não é necessário, pode usá-la para vagas». A faixa tem 5,39 m, então só cabe uma fileira, e ela não tem corredor próprio. São **8 vagas travadas** atrás da fileira D, em laranja, como na Vila Prudente. A alternativa (vaga livre) exigiria mais um corredor, que não cabe.
- **Números** — 47 vagas: 39 livres (6 da farmácia, 3 de idoso) e 8 travadas. Área computável 1.840 m², CA 1,12. ⚠️ A permeabilidade cai para 149 m² (só o talude), contra 330 exigidos, então faltam 181 m² — piso drenante nas vagas descobertas, a validar.
- **Testes** — 130 arquivos / 1.979 testes. A base é 1.966; Santana tem agora 13 (eram 16: saíram os da garagem e entrou o da quina). `tsc` limpo, build ok, prints conferidos (três quartos, aérea, planta).
- **Reversibilidade** — total: a garagem está no commit a4f52a15 do mesmo ramo, se ele quiser comparar.
