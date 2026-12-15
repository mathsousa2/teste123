---
data: 2026-11-12 04:05 UTC
titulo: iPhone mostrava a foto de uma academia ao salvar/compartilhar o site — faltava og:image; criada a imagem de prévia da marca e os apple-touch-icon da raiz; Taipas com domingo 9–15
estado: NO AR (push no main a pedido, «corrija e publique direto», 12/11)
resumo: sem og:image o iOS/WhatsApp pegavam a maior foto da página (fachada RDP); og-m4.jpg 1200×630 (símbolo + «Gestão que aprende.»), twitter summary_large_image; /apple-touch-icon.png e -precomposed.png davam 404 na raiz; Taipas «sáb. e dom. 9h às 15h» igual ao Google (Gustavo vai confirmar o horário real, 24 h em alguns dias)
area: infra
tipo: registro
---

- **Sintoma (print do Gustavo, iPhone):** no menu de compartilhar / adicionar à tela inicial, a miniatura era a foto da fachada de Rio das Pedras; no Chrome do Mac o ícone estava certo.
- **Causa medida:** a home não tinha `og:image`; o iOS (LinkPresentation) e o WhatsApp escolhem então a maior imagem da página. O `apple-touch-icon` (icons/m4-180.png, opaco, marinho) já estava no head; `/apple-touch-icon.png` na raiz dava 404.
- **Correção:** `public/og-m4.jpg` (1200×630, 64 KB) gerado de uma rota-andaime (tela-teste-og) com o SimboloM4 e o slogan aprovado; tags og:image/width/height/alt e twitter:image com summary_large_image; apple-touch-icon(-precomposed).png na raiz.
- ⚠️ O iPhone guarda a prévia em cache: atalho já salvo na tela inicial não muda sozinho — apagar e adicionar de novo.
- **Taipas:** Gustavo: Taipas é 24 h «em alguns dias» e vai confirmar; até lá «igual ao Google» → seg–sex 6–22, sáb e dom 9–15 (domingo pelo Fresha, que espelha o Google).
- **Medido:** pasta limpa → 138 / 2065.
- **Reversibilidade:** só arquivos estáticos e head; revert simples.
