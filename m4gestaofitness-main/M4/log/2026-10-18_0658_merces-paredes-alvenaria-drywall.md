---
data: 2026-10-18 06:58 UTC
titulo: Mercês — pés-direitos e espessuras explicados; vestiários do mezanino em alvenaria de 0,15, demais salas em drywall de 0,10; parede compartilhada desenhada uma vez
estado: NÃO no main — ramo projetos-santana e preview; falta publicar
resumo: pés-direitos: subsolo 2,90, térreo 10,00 (4,70 sob o mezanino), mezanino → teto 5,00, total 11,80; paredes externas 0,20 (real), salas eram 0,10 e a divisa entre duas salas ficava dobrada (0,20); agora ESPESSURA_PAREDE {alvenaria 0,15, drywall 0,10} por sala; ⚠️ lajes sem vigas e pilares 0,30 finos
area: projetos
tipo: registro
---

- **Gustavo (18/10)** — «e pé-direito (quanto tem tudo/livre/chão-mezanino/mezanino-teto)? … essas paredes estão dimensionadas em espessura de escala real de alvenaria? tanto como o mezanino?».
- **Respondi, lendo do modelo**:
  - alturas: subsolo 2,90 livre (−3,20 a −0,30); laje do térreo 0,30; térreo 10,00 livre e 4,70 embaixo do mezanino; laje do mezanino 0,30 (+4,70 a +5,00); mezanino → fundo da cobertura 5,00; paredes das salas de 3,00 sem forro; total 11,80 (15,00 do piso do subsolo);
  - escala real: paredes externas 0,20 sim; paredes do subsolo 0,20 finas para contenção (⚠️); contenção da rua no Ampliado 0,40 sim;
  - **paredes das salas 0,10 = drywall**, não alvenaria;
  - ⚠️ lajes de 0,30 lisas, **sem vigas** (com vigas reais os 4,70 viram ~4,00–4,20 e os 2,90 do subsolo ~2,40–2,60);
  - ⚠️ pilares de 0,30 × 0,30 finos para vãos de ~9 m.
- **Gustavo conferiu no Gemini** («está certo isso?») as espessuras de alvenaria: 13–15 cm interna, 18–23 externa. Confirmei, com a ressalva de que a faixa «15 a 25 cm» do topo da resposta é a da alvenaria em geral.
- **Decisão dele** — «fitness, recovery, escritório, copa, DML podem ser drywall». Logo, vestiários em alvenaria.
- **Aplicado**:
  - `ESPESSURA_PAREDE = { alvenaria: 0,15, drywall: 0,10 }` (exportada) e `SalaMez.parede`: vestiários "alvenaria", o resto "drywall";
  - a ficha diz o tipo de cada sala (copa e DML: «placa resistente à umidade»).
- ⚠️ **Defeito que eu tinha deixado** — cada sala punha a própria parede por dentro, e a divisa entre duas salas ficava com a soma (0,20 em drywall, 0,30 entre vestiários). Agora a parede compartilhada sai uma vez, centrada na divisa, com a espessura da mais grossa.
- **Testes** — teste novo das paredes. Suíte: **133 arquivos, 2.017 testes**, todos passando.
- **Pendente** — oferta de desenhar as vigas sob as lajes (altura livre real), sem resposta dele; e a aprovação da troca vestiários × fitness.
