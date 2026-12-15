---
data: 2026-10-16 01:04 UTC
titulo: Mercês — seletor «Estacionamento» (Atual 52 vagas · Ampliado 62 + 10 travadas) e publicação no main de tudo do dia (Mercês com subsolo, padrão de rua já no ar, correção do service worker no preview)
estado: NO AR — publicado no main por mim, com a autorização do Gustavo
resumo: a lib mercesSubsolo virou fábrica montar(versão); ampliado = subsolo até o alinhamento (1.491 m²), rampa a 5 m da rua (patamar), fachada em y 12,92, núcleo na fileira 3; 52 livres no subsolo + 10 da rua + 10 travadas; 132 / 2.006 testes
area: projetos
tipo: registro
---

- **O que o Gustavo disse (15/10)**:
  - sobre as opções de estacionamento: «faça essas opções dentro do projeto» (com prints do seletor de pé-direito do Petrópolis);
  - «esquece a área permeável»;
  - durante o trabalho: «assim que terminar publique direto, ok?» e «está autorizado a publicar direito».
- ⚠️ **Erros meus registrados** — passei duas vezes número de vagas sem o encaixe:
  - «+10» para o caminho do meio: o encaixe deu +3;
  - «+15 a 18» para o subsolo na frente inteira com a rampa onde estava: deu +4.
  - A causa foi a mesma nas duas: a rampa chegava ao subsolo só em y 27,6, e todo corredor à frente dela precisava de passagem atravessando fileiras. Só levando o começo da rampa para perto da rua o ganho aparece. Lição: número de vagas só depois do encaixe.
- **Versões** (`montar(versao)` em `mercesSubsolo.ts`; os exports antigos são os da versão `"atual"`):
  - **Atual** — 42 no subsolo + 10 da rua = **52**.
  - **Ampliado**:
    - subsolo do alinhamento (y 0,30, parede de contenção) ao fundo, **1.491 m²**;
    - rampa de 5 m, mão dupla, começando em **y 5** (patamar de 5 m na entrada), pé em y 21;
    - dente da academia 5,00 × 5,08, fachada em **y 12,92**, academia e mezanino iguais (1.087 / 440);
    - fileiras de y 0,30: f1 (sob o pátio), c1, f2, f3, c2 (liga na pista desde y 21), f4, f5, c3, f6 e **f7 de travadas**;
    - passagem de 5 m à esquerda entre c1 e c2;
    - escada e elevador na fileira 3 (y 14,30, debaixo da academia, hall para o c2).
    - **52 livres no subsolo + 10 da rua = 62, e 10 travadas**; pico estimado 50 + 50/h.
  - ⚠️ No ampliado: contenção ao longo da testada (o subsolo encosta na calçada), patamar de 5 m a confirmar no Código de Obras, sondagem. A permeabilidade saiu da conta a pedido do Gustavo.
- **Tela** — seção «Estacionamento» no topo do painel, dois botões com o total de vagas; a cena é refeita na troca. No ampliado, o pátio e as vagas da rua vão para o grupo do térreo e somem com ele, para ver o subsolo de cima. A camada «Subsolo» passou a «Subsolo — vagas e pista» (o nome repetia o da cota).
- **Conferido em print** (dev) — ampliado em três quartos e na planta (10 travadas em laranja, núcleo na fileira 3, contenção nas medidas).
- **Testes** — mais 3 para o ampliado: área, rampa, 62 + 10, sobreposições, pilares, núcleo, toda vaga livre com corredor e nada debaixo da rampa. Total **132 / 2.006**.
