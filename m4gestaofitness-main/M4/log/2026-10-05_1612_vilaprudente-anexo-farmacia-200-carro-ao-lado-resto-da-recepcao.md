---
data: 2026-10-05T16:12:22Z
titulo: Vila Prudente anexo — farmácia +20 m² refeita para caber carro ao lado: +1,00 m à direita e 6,15 m² da recepção (em L), 84 vagas
estado: APLICADO E CONFERIDO, ramo enviado, sem merge
resumo: anexo-farmacia-200 corrigida; a versão das 15 motos (668596b3) sai; farmácia 200 m² em L, recepção 74 m², pista em x 30,50, vagas 84.
area: projetos
tipo: desenho
---

- **Corrige o registro de 15:58** (`2026-10-05_1558_vilaprudente-anexo-1961-farmacia-mais-20-para-a-direita.md`). Lá a farmácia ia +1,44 m para a direita e a faixa de 3,56 m ao lado dela recebia 15 motos.
- **O Gustavo, vendo o preview:** «aqui nao cabe vaga de carro?». Depois perguntou «falta quanto pra caber carro ai?». A resposta medida: faltavam **0,94 m** para vaga de 4,50 m. Mesmo deslocando a pista e encurtando as duas fileiras para 4,50 m, faltavam **0,44 m**, porque da quina da farmácia (x 26,44) à divisa (x 40) eram 13,56 m e duas fileiras mais a pista pedem 14,00 m. Decisão dele: **«tire da recepçao da academia»**.
- ⭐ **Desenho final:** a farmácia cresce **+1,00 m** para a direita (x 11,97–26,00, 14,03 × 13,85 m) e os **6,15 m²** que faltam saem do lado direito da recepção, em toda a profundidade dela: um pedaço `farmacia-anexo` de **0,69 × 8,92 m** (x 11,28–11,97, y 11,43–20,35), com a farmácia em L como na `recepcao-60` de 30/09. A frente do pedaço é parede (`farmaciaSoFrente`). **Farmácia 200,47 m²; recepção 8,28 × 8,92 = 74 m²** (era 80).
- **Estacionamento:** a pista anda de x 30 para **30,50**. As fileiras deitadas dos dois lados passam de 5,00 para **4,50 m** de fundo (x 26–30,5 e 35,5–40). Os corredores vão até 30,50. As 2 vagas da frente depois do portal ficam em x 35,55 e 37,75.
- **Medido (`contarVagas`):** **84 total / 67 academia / 12 farmácia / 5 travadas / 0 motos**, igual a terreno-1961. Nenhuma sobreposição nova (vagas, motos, ambientes, pilares, pedestres, corredores, pista); nenhum elemento passa de x 40 nem de y 45 no anexo. `areaFarmacia` = 200,47.
- **Código:** commit **09dfc7b8** no ramo `vilaprudente-1961-farmacia20`. Em `cena.ts`, `loja()` ganhou o parâmetro do pedaço em L (portado da `recepcao-60`), com a variável `farAnexo` (o nome `anexo` já era o do terreno anexo na cena; o `tsc` pegou o conflito). Em `vilaprudente.ts`, `areaFarmacia()` entra em `numerosDe` e `medidasDe`.
- **Conferido:** `tsc --noEmit` limpo; vitest de `src/lib/projetos` 16/16; localhost:5181, prints da planta e três quartos.
- ⚠️ **Erro meu na sessão:** ao esperar o primeiro preview tratei o **302 como pronto**. Era o redirecionamento para o login, que a Vercel devolve também enquanto constrói, e o Gustavo abriu e viu «Deployment is building». O MCP da Vercel dá **403** para listar deploys deste time, então daqui não há como saber quando o preview fica pronto.
- ⏳ **Pendente:** nada no `main`. O Gustavo ainda decide se o anexo vira página própria ou substitui o VP2.
