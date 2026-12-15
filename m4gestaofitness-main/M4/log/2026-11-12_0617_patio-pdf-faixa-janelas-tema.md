---
data: 2026-11-12 06:17 UTC
titulo: Pátio PDF com a faixa marinho do PNG e sem o título da aba no topo; 18 janelas (sheets/diálogos/menus) das ferramentas na identidade M4; Skew Protection confirmado LIGADO na Vercel
estado: NO AR (push no main a pedido, «pode publicar», 12/11)
resumo: janelas por portal caíam no tema antigo — 18 no Pátio/BTS recebem «m4-marca m4-tema»; PDF do Pátio: @page margin 0 (Chrome não imprime o título da aba) + margem de 14 mm via tabela thead/tfoot que repete por página (padding+box-decoration-break não repete — medido); capa com faixa marinho igual ao PNG; Vercel: Skew Protection Enabled, 12 h — causa do site preso; ele vai desligar
area: infra
tipo: registro
---

- **Janelas:** SheetContent/DialogContent/AlertDialogContent/DropdownMenuContent saem por portal no body, fora do .m4-tema → tema global antigo (preto + vermelho). «Quantas têm a mesma forma?»: 18 (ExportarSheet, OpcoesSheet, FiltrosSheet, EquipProprioDialog ×2, TextoCopiavelSheet ×2, BtsPngPreviewDialog, diálogos/menus de patio.index, patio.$id, patio.unidade, bts).
- **PDF do Pátio:** o «Projeto — Pátio de Equipamentos · M4 Ferramentas» no topo era o título da aba que o Chrome imprime na margem (eu disse primeiro que o documento «já era a versão nova» — estava certo sobre o cabeçalho, mas não vi o texto da margem; ele estava certo). Corrigido: @page margin 0 + FolhaImpressa (tabela, thead/tfoot de 14 mm repetidos). A 1ª tentativa (padding + box-decoration-break: clone) deixava as páginas 2+ encostadas no topo — medido num PDF de 3 páginas antes de publicar. Capa = faixa marinho com marca (como o PNG); tipo + título no branco.
- **Vercel:** Settings → Advanced → Skew Protection = Enabled, Maximum Age 12 hours (lido no Chrome dele; não alterei — havia por cima um aviso de 2FA da conta, não toquei). Recomendado desligar; é ato dele.
- **Exemplos:** ~/Downloads/m4-exemplos-documentos-ferramentas regerados (Pátio PDF 4, PNG 4, resumos).
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** só front; revert simples.
