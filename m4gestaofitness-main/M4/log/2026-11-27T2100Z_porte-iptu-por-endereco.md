---
data: 2026-11-27
titulo: Porte pelo IPTU refeito — casamento pelo endereço, não pela posição
estado: preview (não no main)
resumo: o casamento geométrico errava nas redes (Rio das Pedras); agora CEP + número / rua + número no IPTU_2026.csv; 0128 APLICADA
area: estudo-de-ponto
tipo: correcao
---
- Gustavo (preview, Av. Rio das Pedras 341): «tem muita academia grande na região» e só 1 aparecia. Erro do assistente: testei só a Ibitirama (academias de bairro com posição boa do TotalPass) e mandei.
- Causa medida: a posição das redes (site) é aproximada; o lote mais próximo era o vizinho, terreno vazio ou o Carrefour inteiro (32.546 m²); a regra de 20 m escondia a Bluefit (30 m).
- Correção: `scripts/regiao/casar_iptu.py` lê ~/Downloads/iptu-2026/IPTU_2026.csv e casa por CEP + número (3.243) e, sem isso, rua normalizada + número com os 4 primeiros dígitos do CEP (271): 3.514 de 5.034 da capital. Soma a área de todos os contribuintes do endereço; >1 contribuinte = prédio (não sei); >6.000 m² = shopping/hipermercado (não sei).
- Rio das Pedras agora: Batalha Fit 2.828 (grande), Smart Fit RDP 1.263 e Bluefit 1.171 (próximo), Carrefour não sei. Ibitirama igual a antes.
- **0128 APLICADA** (colunas iptu_* + função). Dados enviados (18.225). Ordem da carga: carregar_concorrencia.py → carregar_totalpass_outras.py → casar_iptu.py → atualizar/concorrencia.sh.
- Reversível: reaplicar a função da 0127 (colunas ficam).
- Preview: estudo-de-ponto 8895d5bb sobre o preview. 153 / 2.159 testes, build ok.
