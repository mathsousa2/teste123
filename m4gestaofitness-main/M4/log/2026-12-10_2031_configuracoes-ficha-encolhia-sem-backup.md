---
data: 2026-12-10 20:31 UTC
titulo: Configurações — o cartão marinho de baixo encolhia de 141 para 120 px e cortava rótulo e botão; Backup saiu da lista
estado: NO PREVIEW (58b90be4), NÃO no main
resumo: .m4c-ficha estava numa coluna flex (.m4h-miolo) com flex-shrink 1 sob «cabe sem rolar»; flex-shrink 0 resolve (medido); Backup tirado da lista a pedido
area: cofre
tipo: registro
---

- **Gustavo, 10/12** (3 capturas): «parece que esmpremeu aqui.. ajuste isso» e «por enquanto pode tirar backup, só está ocupando espaço».
- **Causa medida no DOM do preview**: `.m4c-ficha` com height 120 e scrollHeight 141; pai `.m4h-miolo` é flex column (overflow auto) dentro de `.m4h--cabe` (altura da janela, 728 px), e o filho tinha `flex-shrink: 1` — o min-height de 120 virou a altura. Correção: `flex-shrink: 0` em `configuracoes.css`; se faltar altura, o miolo rola.
- **Conferido no preview** passando o mouse em Unidades (texto em 2 linhas + «Abrir Unidades») e Integrações (2 linhas + «em decisão»): nada cortado.
- **Backup**: saiu de `EMPRESA` em `itens.tsx`; a chave `backup` e a seção (com o porquê: 6 de 81 tabelas) ficam em `configuracoes.tsx` para voltar com uma linha. A tela Backup do M4 Contas NÃO foi mexida.
- ⚠️ Mesma forma pode existir em outras telas com `.m4h--cabe` (o «cabe sem rolar» já prendeu /projetos em 09/12): filho de altura variável numa coluna flex precisa de `flex-shrink: 0`.
- Checagens: tsc 0; vitest 182/2552 (sem mudança); build ok; routeTree 0; porteira 0. **Reversível**: uma linha de CSS e uma de lista.
