---
data: 2026-10-19
titulo: Modelo 3D no catálogo do Care (114 oficiais Life Fitness/Hammer) e as fotos quebradas do lifefitness.com.au
estado: NO AR (push no main com «faça e publique tudo», 18/10) — migrations 0073, 0074 e 0075 APLICADAS
resumo: catálogo do Care ganhou model_3d_url/model_3d_source/height_cm e balde care-modelos-3d; 114 produtos casados pelo código com o GLB oficial (comprimido 2 GB → 100 MB, public/care/modelos-3d); ficha do produto com abas Foto | 3D; editor de layout dos Projetos lê o catálogo. 149 fotos apontavam para lifefitness.com.au, que responde 403: 123 recuperadas (71 Internet Archive + 52 geradas do 3D), 26 sem fonte
area: care
tipo: registro
---

- **Pedido:** «vincular ao catálogo oficial das máquinas o GLB de cada máquina … calcular os benefícios»; depois mockup da ficha («onde entraria o upload/trocar GLB»), «gostei, pode aplicar», diagnóstico das fotos e «faça e publique tudo».
- **Casamento:** 191 produtos Life Fitness/Hammer no Care; 114 com GLB (110 pelo código, 4 pelo nome: LBR-BB, OP-FS, OP-DAP e o «Fly / Ombro» sem código); 158 com algum 3D oficial (o pacote FBX/OBJ cobre a linha Hammer Select, a mais instalada). Medidas: 85 de 113 batem até 10 cm com o cadastro; abdutoras/adutoras e Fly diferem porque o cadastro mede a máquina aberta. Planilha: ~/Downloads/m4-layout/docs/vinculo-catalogo-glb.csv.
- **Banco:** 0073 (colunas + balde privado care-modelos-3d, 50 MB, lê quem vê o catálogo, grava quem edita); 0074 (114 vínculos, só onde vazio); 0075 (123 fotos, endereço antigo em photo_url_origem, só onde a foto ainda era a australiana). Conferido: 114 com 3D, 114 com altura, 4 policies. Reversíveis (cabeçalho de cada arquivo).
- ⚠️ **Erro meu, corrigido antes de aplicar:** as alturas medidas nos GLB comprimidos saíram até ~1 m a mais — o arquivo guarda os vértices quantizados (KHR_mesh_quantization) e o `gltf-transform inspect` lê a caixa sem a escala do nó. Medi nos originais (30 cm a 2,39 m).
- ⚠️ O modo automático barrou o primeiro `apply_migration` em produção; só apliquei depois do «faça e publique tudo».
- **Tela:** ficha do produto com abas Foto | 3D (visualizador three.js carregado sob demanda), enviar/trocar .glb, origem, altura, aviso quando o 3D difere do cadastro (> 10 cm) com «Usar medidas do 3D», contorno do 3D na prévia; selo 3D e filtro no catálogo. Editor de layout: busca no catálogo, footprint medido do arquivo ao carregar, esteira do catálogo com 2 m atrás.
- **Fotos:** lifefitness.com.au responde 403 a tudo (Vercel Security Checkpoint); os outros 6 sites de fotos respondem 200. Nenhuma máquina instalada usa esses 149 produtos. CarePhoto agora mostra ícone neutro quando a foto não abre; fotos com caminho «/» são do próprio site (CarePhoto e Pátio). Sem fonte (26): ELT-HR, HDU-CCORDAP-42/42S/72S, 11 LBR, 11 SPL e SS-HAB.
- **Medido:** tsc limpo; suíte 135 arquivos / 2036 testes (era 134 / 2028: +1 arquivo, +8 testes).
- **Pendente:** as 26 fotos sem fonte; converter o pacote FBX/OBJ oficial (44 produtos, inclui a Hammer Select instalada); o cardio Life Fitness (17 GLB) não existe no catálogo do Care.
