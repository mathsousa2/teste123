---
data: 2026-11-12 04:19 UTC
titulo: Correção da correção — a prévia do link no iPhone saía cortada («Gestão qu…»); og:image passa a ser o ícone do app, quadrado
estado: NO AR (push no main a pedido, «corrija e publique direto», 12/11)
resumo: erro meu — escolhi banner 1200×630 (padrão WhatsApp/redes) sem considerar que a miniatura do iPhone é quadrada e corta o meio, e publiquei sem testar no iPhone; og:image = og-m4-icone.png 512×512 (o mesmo do icons/m4-512.png), twitter summary
area: infra
tipo: registro
---

- **Sintoma:** print do Gustavo — menu de compartilhar do iPhone com a miniatura «M4 Gestão Fitness / Gestão qu… aprende.» cortada. «Certo» = o ícone do app (como no Chrome do Mac).
- 🔴 **Erro meu:** a causa (faltava og:image) estava certa; a solução não. Usei o formato de banner sem pensar no consumidor que motivou o pedido (a miniatura QUADRADA do iOS) e publiquei sem testar no aparelho. Lição: imagem de prévia se testa no lugar onde o problema apareceu, e o formato segue esse lugar.
- **Correção:** og:image = `og-m4-icone.png` (512×512, opaco, marinho, mesmo desenho do ícone do app); twitter:card summary; sai `og-m4.jpg`. No WhatsApp o link passa a sair com miniatura quadrada do M4 (não banner).
- **No iPhone:** a prévia fica em cache — abrir o site numa aba nova antes de compartilhar; atalho já salvo, apagar e salvar de novo.
- **Medido:** pasta limpa → 138 / 2065.
