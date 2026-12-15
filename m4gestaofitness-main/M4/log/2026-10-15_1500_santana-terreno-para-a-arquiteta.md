---
data: 2026-10-15 15:00 UTC
titulo: /projetos/santana-terreno — o lote vazio para a arquiteta: chão natural com curvas de nível, as duas ruas, medidas da matrícula, recuos e índices da zona; sem nada do estudo
estado: NÃO no main — ramo projetos-santana; no preview fixo. ⚠️ A arquiteta só abre em produção (o preview tem login da Vercel)
resumo: modo «só terreno» na cena e na tela de Santana (criarCena terreno:true, SantanaTela soTerreno) + rota /projetos/santana-terreno; números e medidas só do lote e da zona (numerosTerreno, medidasTerreno); 1.981 testes
area: projetos
tipo: registro
---

- **Pedido do Gustavo (15/10)** — «preciso mandar apenas um link do terreno sem construção em cima para a arquiteta ver e desenhar algo em cima disso».
- **O que a página mostra:**
  - o lote no chão natural (`terreno(x, y)`), com as curvas de 743 a 750 de metro em metro. São retas, porque o modelo é linear no lote;
  - o contorno do lote e o tracejado dos recuos, também no chão natural;
  - as duas ruas com o desnível e os vizinhos (a ligar);
  - as cotas de terreno e recuos;
  - os números da zona: CA 1/2 (até 3.300 m²), TO 0,70 (1.155 m²), gabarito 48 m, permeável mínimo 330 m² e o V da outorga.
  - **Nada do estudo**: o teste vigia que «vaga», «farmácia», «academia», «Aterro» e «780» não aparecem.
- **Como** — `criarCena(host, { terreno: true })` esconde o grupo `base` (aterro, praça, vagas da rua), força invisíveis os pavimentos, as vagas e as cotas do estudo, e desenha o grupo `natural`. A câmera chega 30% mais perto. A malha do lote passa 2 m da divisa do vizinho para fechar as frestas de céu que a malha de fora deixava (vistas no print e corrigidas). `SantanaTela soTerreno` mostra só o contexto (sem carros), as cotas terreno/recuos e `numerosTerreno`/`medidasTerreno`. O DXF sai só com o lote e os recuos.
- ⚠️ **Acesso** — o preview fixo tem a proteção de login da Vercel, e a arquiteta não abre. As páginas de projeto são públicas em **produção** (`ehConvidado`: quem não tem sessão vê só o modelo). Para ela abrir, isto tem de ir ao `main`, e isso só com o «pode publicar» do Gustavo.
- **Testes** — 130 / **1.981** (+1: o do terreno vazio). Build ok; prints conferidos (três quartos, aérea, planta).
- **Reversibilidade** — total.
