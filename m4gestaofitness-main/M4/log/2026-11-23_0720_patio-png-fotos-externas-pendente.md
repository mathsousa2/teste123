---
data: 2026-11-23
titulo: PNG do Pátio sem parte das fotos — causa medida, solução adiada
estado: pendente (Gustavo: «depois fazemos isso»)
resumo: fotos hospedadas em sites de fabricante sem CORS não entram no canvas; 40/81 na Mercês; 1.025 produtos do Care com foto externa
area: ferramentas/patio, care
tipo: bug
---

- **Medido em produção (23/11)**, Pátio da Mercês, PNG com carregamento instrumentado: 41 fotos ok (Supabase 23, corehandf 17, /care/fotos 1); 40 falham — totalhealth.com.br 26, movement.com.br 10, d2j6dbq0eux0bg.cloudfront.net 4. O PDF não sofre (só exibe `<img>`).
- **Causa:** `carregarImagem` usa `crossOrigin="anonymous"` (obrigatório para o canvas não contaminar); esses hosts não mandam `Access-Control-Allow-Origin`. Não é regressão de cb0a0921/5d471f7f.
- **Tamanho:** `care_products` com `photo_url` externa = 1.025 (cloudfront 279, website-files 222, totalhealth 149, movement 139, corehandf 135, casadofitness 70, lifefitness.com.au 26, outros 5).
- **Caminhos:** (1) recomendado: `ingerirFotosFabricantes` do Care (`src/lib/care/photoIngest.functions.ts`, `IngerirFotosDialog`) — copia para `care-photos`, grava `photo_url_origem` (reversível); (2) só código: proxy no servidor com lista de hosts, só para o PNG.
- **Decisão:** adiada pelo Gustavo. Nada alterado. Registro só no ramo `patio-logos-marcas` (push no main sem pedido foi barrado).
