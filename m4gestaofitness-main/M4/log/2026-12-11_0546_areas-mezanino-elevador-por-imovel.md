---
data: 2026-12-11 05:46 UTC
titulo: Áreas ganham mezanino, elevadores/plataformas, estacionamento e área externa (0228) e passam a ser por imóvel (0229)
estado: NÃO no main — ramo configuracoes-nova (491def2d, 7de669ed), no preview; 0228 e 0229 APLICADAS no banco
resumo: Configurações › Unidades › Áreas — «+» único, mezanino como nível, elevadores do prédio, vagas, cobertura; andar pertence ao imóvel e os tipos de área seguem a categoria do imóvel
area: banco
tipo: registro
---

- **0228 (491def2d)** — o desenho do mockup tela-teste-mezanino, depois de «pode construir na tela real»:
  - «+» único: Andar / Subsolo / Mezanino › andar / Elevador / Plataforma elevatória (PNE) › interno|externo › de/até;
  - m4_unidade_mezaninos (numero, nome, sobre text[] com os tipos do catálogo) e m4_unidade_areas.mezanino_id;
  - m4_unidade_elevadores (tipo, lado, nivel_de < nivel_ate, sem_parada, nome); um andar que é ponta de elevador não sai;
  - tipos novos: estacionamento (vagas), estacionamento_externo (só Térreo, vagas e cobertura), area_externa (cobertura, sugere «Terraço»);
  - vagas = carro (das quais PNE e idoso; os dois juntos não passam do total), moto, bicicleta;
  - o tipo «elevador» ficou ativo=false (nenhuma área usava). RLS só-admin nas tabelas novas.
- **0229 (7de669ed)** — Gustavo: «podíamos adicionar áreas no imóvel né?» e «no caso do estacionamento as áreas que ele pode ter são diferentes»:
  - m4_unidade_andares.imovel_id e m4_unidade_elevadores.imovel_id;
  - os 4 andares ativos (Aricanduva, Rio das Pedras, Taipas) foram para o imóvel principal (mesmo_endereco_da_unidade);
  - o índice «um andar por nível» passa a ser por imóvel;
  - m4_area_tipos.usos: academia e outro aceitam todos os tipos;
  - estacionamento aceita: estacionamento, estacionamento externo, área externa, banheiros misto e PNE, depósito, DML;
  - depósito aceita: a mesma lista do estacionamento, mais armários, copa para funcionários e administração;
  - essas duas listas são PROPOSTA MINHA para ele corrigir — são dado, mudam com update;
  - a tela lista os imóveis quando a unidade tem mais de um e entra direto quando tem só um; a sugestão de áreas só aparece em academia.
- **Medição:** 183 arquivos / 2.572 testes (eram 2.565 antes da 0228); tsc e build limpos.
- **Reversibilidade:** só colunas e tabelas novas; nada apagado. O índice antigo de andar pode ser recriado.
- ⚠️ **Pendências:**
  - ele não respondeu se m4_unidade_imoveis.vagas vira a soma das áreas de estacionamento; o campo segue sem mudança (todos nulos hoje);
  - o sentido de «externo» no elevador está em aberto;
  - os vínculos do elevador com Acordo/Zelo/inventário NÃO foram feitos (eram só ilustração no mockup);
  - o mockup tela-teste-espacos (vestiários, descarga) não foi construído;
  - main só com «pode publicar».
- ⚠️ **Erro meu:** o print dele era da tela antiga, ainda com «Dar nome». O preview ainda não tinha terminado de construir a 0228; avisei.
