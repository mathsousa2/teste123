---
data: 2026-12-11 06:11 UTC
titulo: Escadas entram no imóvel ligando andar ou mezanino (0230); mockup de Plantas 2D/3D com formas ligadas às áreas
estado: NÃO no main — ramo configuracoes-nova (6d598afd), no preview; 0230 APLICADA; mockup tela-teste-plantas só local
resumo: escada = duas pontas (andar ou mezanino), várias por imóvel, nome opcional; Plantas desenha retângulo/polígono na planta do Zelo e liga à área
area: banco
tipo: registro
---

- **Decisões do Gustavo (11/12):**
  - inventário com 4 grupos próprios: equipamentos, predial, móveis e utensílios;
  - professor NÃO vê o inventário;
  - a escada «pode ligar o térreo no mezanino como pode ligar o térreo no subsolo … e pode ter 2», com nome opcional.
- **0230 (6d598afd):**
  - tabela m4_unidade_escadas (de/ate _andar_id + _mezanino_id, numero, nome, imovel_id; RLS só-admin);
  - «+» › Escada;
  - a seção passou a se chamar «Escadas, elevadores e plataformas»;
  - andar e mezanino mostram «chega aqui»; andar mostra «passa aqui»;
  - andar ou mezanino que é ponta de escada não sai.
- **Mockup tela-teste-plantas (fora do git):**
  - usa a planta REAL do 1º subsolo de RDP (care_floorplans) e as áreas reais;
  - ferramentas Selecionar / Retângulo / Ligar pontos (gruda nas pontas das paredes);
  - liga a forma a uma área e mostra m² pela planta;
  - sugere a área pelo nome da zona do Zelo;
  - o 3D é só um botão de envio de .glb.
- **Mockup tela-teste-unidade:** ganhou a vista Inventário «Por área» (áreas reais; as 180 peças em «Sem área»).
- **Medição:** 183 / 2.574 testes; tsc e build limpos.
- ⚠️ **Pendências:**
  - Plantas: onde gravar (recomendei a mesma planta do Zelo) e se é aba própria — aguarda ele;
  - item 2 (Catálogo + Inventário real) não começado;
  - rampa não decidida;
  - vagas do imóvel = soma, sem resposta.
- **Reversibilidade:** só tabela nova; nada apagado.
