---
data: 2026-11-12 03:49 UTC
titulo: IDEIA (não feita) — botão «Conheça a unidade» em cada academia, com estrutura, fotos por espaço, máquinas vindas do M4 (Care/Pátio) e grade de aulas (futuro M4 Human)
estado: ideia registrada — nada implementado
resumo: página pública por unidade alimentada pelo próprio M4: fotos por espaço, parque de máquinas do Care (total, por agrupamento, busca por nome/agrupamento/marca), grade de aulas sincronizada com o Human; extras sugeridos: lotação/horário de pico (câmeras/fluxo, só agregado), tour 3D do layout (Projetos), novidades de equipamento, comodidades; cuidado: nada de dado de pessoa nem de máquina parada sem decisão
area: care
tipo: registro
---

- **Pedido do Gustavo (12/11):** deixar registrado para o futuro um botão no cartão de cada academia (ao lado de «Como chegar / Instagram / Trabalhe aqui») que abre uma página da unidade com:
  - **estrutura e fotos de cada espaço** (musculação, cardio, peso livre, salas…);
  - **parque de máquinas** vindo do próprio M4 (Care / Pátio já têm): total de equipamentos, por agrupamento, e **busca por nome / agrupamento / marca**;
  - **grade de aulas**, sincronizada no futuro com o M4 interno (provavelmente registrada no **M4 Human**).
- **Nome do botão — sugestões:** «Conheça a unidade» (minha preferida: convida, serve para tudo que vai dentro) · «Por dentro» · «Ver a estrutura» · «Tour pela unidade». Rota sugerida: `/academias/<id-da-unidade>` (ids de public.units: rdp, ari, tai).
- **Outras ideias que sugeri:**
  - **Lotação agora / horários de pico** — dado das câmeras/fluxo ([[m4-fluxo-cameras]]), **só agregado** (nº de pessoas, mapa de calor por hora), nunca imagem nem pessoa.
  - **Tour 3D do layout** — o módulo Projetos já tem a planta 3D com os GLBs das máquinas (Life Fitness, Technogym, Nautilus, Movement, Cybex…).
  - **Novidades** — «chegou equipamento novo» a partir do cadastro do Care.
  - **Comodidades** — estacionamento, vestiário, acessibilidade, bicicletário.
  - **Equipe por horário** (professores em cada turno) — só com consentimento de cada pessoa (LGPD); vem do Human.
  - **Planos** — link para o site/app da Gaviões, não preço copiado (desatualiza).
- **Cuidados para quando for feito:**
  - expor só o que o Gustavo decidir; **máquina em manutenção** é dado sensível de imagem — decidir se aparece («disponível» vs. lista completa);
  - nada de dado de pessoa sem consentimento; câmeras só em número agregado;
  - os dados públicos saem por server fn com recorte explícito (não abrir tabela do Care para o navegador — RLS/revoke, [[banco.md]] §4).
- **Dependências:** identidade dos módulos ainda em desenvolvimento (ele pediu esperar para efeitos nos módulos); Human não existe ainda; fotos por espaço precisam ser feitas/escolhidas.
