---
data: 2026-10-19 16:53 UTC
titulo: M4 Layout — gaveta com Foto | 3D (como no Care) e fotos dos modelos do teste
estado: PREVIEW (ramo projetos-layout-teste 428945e9) — aguarda «pode publicar»
resumo: a gaveta de máquinas ganhou a chave Foto | 3D (cards com a máquina renderizada num renderizador único fora da tela, só quando aparecem) e o visualizador grande do Care pelo selo «3D»; os 12 modelos do teste ganharam código e foto do catálogo (8 com foto); sem foto mostra o 3D ou a pegada, nunca «SEM CÓDIGO»
area: projetos
tipo: registro
---

- **O que o Gustavo viu no preview (19/10, 13:44):** «12 modelos do teste» e placas «SEM CÓDIGO». Causa 1: ele abriu o preview SEM sessão (convidado; o login de m4gestaofitness.com.br não vale em preview.), então o catálogo do banco não foi lido — não é defeito. Causa 2 (erro meu, do registro 16:40): os modelos do teste entravam na gaveta sem foto nem código, e o card caía na placa do Pátio.
- **Correção:** `DO_CARE` em EditorLayout liga 8 modelos do teste ao código e à foto do próprio site (/care/fotos: SS-LP, SS-SLC, SS-LE, SS-PD, IL-HBP, LBR-MA, LBR-D2; SS-HAB sem foto). Sem foto: o 3D se houver, senão a pegada grande com o código.
- **Pedido:** «não é melhor ter uma foto da máquina ou o modelo 3D… os 2 tipos de visualização (imagem e 3D) assim como o M4 Care?» → chave Foto | 3D ao lado da busca (localStorage `m4-layout:vista`). Em 3D, `miniatura3d.ts`: um WebGLRenderer só, em fila, abre o GLB ou monta a caixa, enquadra como o Modelo3DViewer do Care (câmera 0,68× mais perto), tira WebP 400×300 e descarta a malha; cache por modelo. Pedido só quando o card entra na tela.
- **Visualizador:** o selo «3D» do card é botão: abre por cima da lista o Modelo3DViewer do Care (lazy), com comprimento/largura/altura e «Colocar» (ou «Trocar por esta»). Esc volta à lista.
- **Conferido:** suíte 136 / 2.045 (sem mudança de contagem); tela na Mercês local como convidado: vista Foto (8 fotos), vista 3D (12 renders), visualizador do banco LBR-MA girando.
- **Não conferido:** logado com o catálogo real (as caixas em 3D e as fotos do Care assinadas).
- **Reversível:** só código.
