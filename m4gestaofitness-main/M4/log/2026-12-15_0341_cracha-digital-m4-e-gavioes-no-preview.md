---
data: 2026-12-15 03:41 UTC
titulo: Crachá digital interno no preview — M4 (AB-2) e Gaviões × M4 (8f com seta dividida); 0308 troca o logo escuro da Gaviões
estado: NÃO no main — ramo cracha-novo (3acd0825), preview fdc3e882; 0308 APLICADA no banco
resumo: CrachaDigital reescrito pelos quadros 155:2 e 200:2 do Figma; 0308 logo_escuro gavioes → gaviao-vermelho (só o crachá lê); pasta limpa tsc 0, 209/2804
area: equipe
tipo: registro
---

- O Gustavo perguntou se os crachás novos tinham entrado: não tinham. Até então existiam só no Figma (arquivo de marcas `eJ7WCic8vsEvzz7kWxPnIu`).
- **O que entrou:** `src/components/equipe/CrachaDigital.tsx` e o bloco `.cr*` de `equipe.css`.
  - **Sem marca (Sede da M4) → AB-2:** cartão marinho #0f2e3d e logo M4 horizontal escuro (SVG novo, `public/marca/m4-gestao-fitness-escuro.svg`, exportado do kit). Faixa creme #e5e1da a −11,5° atrás da foto, rodapé verde #90d67c cortado na diagonal com 3 listras marinho e «EQUIPE M4».
  - **Com marca → 8f:** cartão #19191b, listras da cor da marca e off-white #f5f4f2 no canto, logo da ficha no centro e tarja da unidade. A foto leva anel da cor da marca e uma seta de cada lado, dividida ao longo do traço: ponta (para a foto) na cor da marca, traseira branca. No pé, barra da cor da marca com o símbolo M4 em uma cor.
  - **Situação:** «Ativo» no verde do sistema nos dois modelos (a IA tinha posto vermelho).
- **0308:** `m4_marca_fichas.logo_escuro` da Gaviões passou a ser `/academias/gavioes-logo-escuro-gaviao-vermelho.png` (gavião e «24 horas» vermelhos, aprovado 14/12).
  - Medido antes de aplicar: o `main` não lê `logo_escuro`.
  - **Reversível:** basta voltar o valor; o arquivo antigo fica no repo.
- **Conferência:** HTML estático renderizado do componente (4 estados), visto no Chrome. Na pasta limpa (`git archive`): tsc 0 e vitest 209 arquivos / 2.804 testes, mesma contagem de antes (sem teste novo).
- **Erro do assistente:** a primeira seta saiu fina (traço 13 em 35); a da Gaviões é grossa (traço 22). Corrigida antes do commit.
- **Pendente:**
  - crachá de apresentação (cartão físico): só no Figma, sem PDF de impressão;
  - `main` só com «pode publicar».
