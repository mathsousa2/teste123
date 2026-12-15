---
data: 2026-09-06T17:15:00Z
titulo: O balão medido na tela — e a premissa do meu prompt que não existia
estado: FASE 1 VERIFICADA EM TELA · texto aprovado sem mudança · regra de design nova na skill
---

- ⭐ **O texto novo não precisa encolher.** Medido nas duas larguras, com leitura repetida em cada
  uma (§6.3), no Chrome do `chrome-devtools` MCP — **primeiro uso real da ferramenta**, instalada
  hoje mesmo.

#### As quatro perguntas, respondidas com número

| | resposta |
|---|---|
| **4.1 · em quantas linhas a frase quebra** | **4**, nas duas larguras. Balão 330×298px, frase de 166 chars |
| **4.2 · o botão fica visível sem rolar** | **sim, com folga.** Desktop: balão termina em y=426 de 708, «Ver a ficha» em 415. Celular: 475 de 844, botão em 464. `paginaRola: false` — a página nem tem barra |
| **4.3 · o título corta** | **não.** «Lido, sem os campos» em 1 linha, `scrollWidth === clientWidth` |
| **4.4 · a falha grita mais alto que a divergência** | **não** — ver a tabela abaixo |

#### ⭐ A hierarquia, medida em três eixos

| | **B** · extração falhou | **C** · 2 divergências |
|---|---|---|
| altura do balão | 298px | **322px** |
| opacidade do gatilho | 0.5 | **0.75** |
| badge | «!» âmbar 15×15 | «2» âmbar 15×15 |
| placar | — | **«2 de 4 divergem»** |
| botão | «Ver a ficha» | **«Ver e corrigir»** |

- ⭐ **C ganha em área, em opacidade, tem número no badge, tem placar, e tem verbo de ação no
  botão.** A tela que pede decisão pesa mais que a que só avisa. **É a hierarquia certa**, e ela
  saiu de graça — ninguém a projetou nesta leva.
- ⚠️ **Uma armadilha de medição que o agente pegou sozinho:** a primeira leitura deu opacidade `1`
  para C **porque o balão dele estava aberto** — o componente força opacidade cheia ao abrir. Ele
  percebeu e remediu com todos fechados. ⭐ **A leitura estava certa e queria dizer outra coisa.**

#### 🔴 A premissa do meu prompt não existia

- O item 3.2 mandava *«copie a largura do container onde o componente é usado, não invente»*.
  **Não existe essa largura.**
- Medido: o balão é um `PopoverContent` com **`w-[330px]` fixo** (`LegalMarcaBotao.tsx:91`),
  renderizado **em portal**. O container dos dois usos reais (`flex items-center justify-end gap-1`)
  só posiciona o **gatilho de 26px**.
- ⭐ **Consequência: o teste de celular nunca poderia diferir do desktop** — o balão tem 330px em
  qualquer viewport. As respostas iguais nas duas larguras não são coincidência, são o desenho.
- ⚠️ **Eu escrevi «não invente largura» e a minha própria pergunta pressupunha uma largura que não
  existe.** Cuidado com o prompt não substitui ler o componente antes de escrevê-lo.
- ⭐ **A medição valeu mesmo assim, e por outro motivo:** 330px dentro de 390px deixa 60px de
  margem, e a pergunta que importava — o botão continua alcançável — foi respondida com coordenada,
  não com dedução.

#### ⭐ Regra nova na skill, proposta pelo Gustavo

- Ele propôs: **ao mexer no que a tela diz, apresentar opções com uma recomendação opinada** — a
  forma que produziu a frase escolhida hoje.
- Refinada em três pontos antes de entrar (`097b5b28`):
  - **o gatilho não é «mexer na tela», é mudar palavra, hierarquia, ou o que a pessoa faz depois de
    ler.** Troca de token e correção de plural se fazem e pronto — três opções ali é cerimônia, e
    **cerimônia é como regra morre**;
  - **três é teto, não piso.** Duas honestas valem mais que três com uma de enchimento; quando uma
    entrar para ser descartada, dizer que é;
  - **a forma é a mais barata que mostre a diferença** — texto são três textos; peso e hierarquia
    precisam ser renderizados, **e ao lado do estado que não podem gritar mais alto que.**
- ⭐ **O coração da ideia dele, preservado: recomendação COM opinião.** Três opções neutras devolvem
  o trabalho para o dono. O que vale é a recomendação mais as alternativas para conferi-la.

#### ⚠️ Atrito real do arranjo novo, e ele vai repetir

- Durante a medição, o `HEAD` avançou duas vezes sob o agente (`01bdd183`, depois `097b5b28`) e as
  edições dele sumiram do `git status`. **Ele parou tudo e mediu**, exatamente como o §6 manda — e
  verificou o risco mais grave: **a rota temporária nunca entrou em commit nenhum e não deixou
  resíduo no `routeTree.gen.ts`.** Confirmado por mim depois: zero commits a tocam.
- 🔴 **Mas o agente não tem como distinguir «meu revisor commitou meu trabalho» de «outra sessão
  varreu minhas edições».** Ele tem de medir toda vez, e toda vez interrompe o trabalho.
- ⏳ **Proposta para o §0 do `CLAUDE.md`:** quando o prompt disser «não commite, eu reviso», dizer
  **também** que o `HEAD` vai andar sozinho depois da revisão, e que isso é o fluxo, não colisão.
  Custa uma frase e devolve os minutos que a medição consome.

#### Onde a limpeza fechou

- `src/routes/tela-teste-balao.tsx` apagado · `routeTree.gen.ts` regenerado idêntico ao commitado ·
  dev server derrubado · árvore limpa · em dia com o `origin` · **883 testes, `tsc` 0, `build` 0**.

