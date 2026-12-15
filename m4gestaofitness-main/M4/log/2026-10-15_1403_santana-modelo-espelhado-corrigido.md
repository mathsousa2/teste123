---
data: 2026-10-15 14:03 UTC
titulo: O modelo de Santana estava espelhado — a esquina aparecia à direita de quem olha da Moreira; na realidade fica à esquerda. Corrigido na cena e no DXF; a entrada pela ponta baixa da Moreira foi discutida e não feita
estado: NÃO no main — ramo projetos-santana
resumo: erro meu na conversão do GeoSampa: o par (ao longo da rua, para dentro do lote) é um sistema canhoto, então o modelo saiu espelhado; a cena espelha x num grupo «mundo» e o DXF sai espelhado; contas da lib intactas (56 vagas, 1.980 testes)
area: projetos
tipo: registro
---

- ⚠️ **Erro meu, achado nas fotos do Gustavo** (Street View de 15/10, com a entrada de carros atual). Ao passar o lote do GeoSampa (UTM) para o sistema local, usei u = ao longo da Moreira (para a esquina, rumo ~129°) e n = para dentro do lote (rumo ~219°). Esse par é **canhoto**: u × n = −1, medido na hora. Quem fica na Moreira olhando o lote olha para ~219°, e a esquina (~129°) fica à sua **esquerda**. No modelo ela ficava à direita. Eu não conferi a lateralidade contra uma foto antes de desenhar.
- **Correção** — a lib continua no mesmo sistema, então áreas, vagas e testes não mudam. O cabeçalho de `santana.ts` agora avisa que o sistema é espelhado. A cena põe tudo num grupo `mundo` com `scale.x = -1`, deixando as luzes e a câmera fora dele. As vistas prontas negam o x, a oclusão dos rótulos usa `getWorldPosition`, e os letreiros da farmácia levam `scale.x = -1` para o texto não sair invertido (os sprites dos rótulos não espelham). O DXF sai espelhado (x → 40 − x). Textos «à esquerda» das medidas viraram «junto do vizinho».
- **Conferido em print**: frontal com a esquina à esquerda e o letreiro legível; três quartos; planta.
- **Pergunta do Gustavo** — «e se fizermos assim como é hoje? uma entrada pela rua conselheiro moreira na ponta do terreno». Respondi antes de fazer, como ele pediu:
  - hoje funciona porque o prédio e o pátio atuais ficam embaixo, no nível da rua naquela ponta (743–745);
  - com o térreo em 749,30 seria preciso subir ~6 m, o que dá uma rampa de ~30 m a 20% junto da divisa e custa ~10–12 vagas (a academia cairia abaixo de 40);
  - a outra forma seria um estacionamento embaixo, que é a garagem que ele cortou;
  - recomendei manter a entrada pela Ramal. Ele respondeu «pode» à correção do espelhamento. ⏳ A rampa ficou como versão a comparar, se ele quiser.
- **Testes** — 130 / 1.980, sem mudança (a lib não mudou de números).
- **Reversibilidade** — total.
