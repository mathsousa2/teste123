---
data: 2026-10-07 21:14 UTC
titulo: Projetos — contrapartida pelo que passa do CA básico calculada na tela: Jabaquara 89 CEPACs (≈ R$ 286 mil, OUC Água Espraiada) e Mercês outorga do PDE R$ 35.142 (só academia) / R$ 167.053 (com farmácia)
estado: NÃO no main nem no GitHub — ramo local projetos-jabaquara, aguardando a aprovação do Gustavo no localhost
resumo: módulo src/lib/projetos/outorga.ts (PDE art. 117 e CEPAC da Água Espraiada); V 2026 da planilha oficial SMUL por face de quadra; Fp e operação urbana pelo GeoSampa no ponto do lote; Vila Prudente sem SQL no repositório — falta o dado
area: projetos
tipo: registro
---

- **Pedido do Gustavo (07/10)**: «quando ultrapassar e precisemos pagar outorga onerosa, fazermos o cálculo de outorga» nos projetos; depois «sim, pesquisa os valores e faz».
- **Fontes medidas (07/10/2026)**:
  - Fórmula do PDE (Lei 16.050/2014, art. 117, texto em legislacao.prefeitura.sp.gov.br): C = (At/Ac) × V × Fs × Fp por m² adicional; §3º maior V entre lotes; §4º nas operações urbanas valem as regras delas.
  - **V**: aba «v» da planilha oficial da SMUL `oodc-prot-v1-1-0.xlsm` (prefeitura.sp.gov.br/documents/d/licenciamento/oodc-prot-v1-1-0-xlsm), chave setor+quadra+codlog, data-base 01/01/2026 (+7,18%, Decreto 64.884/2025). Mercês 049.115 / 147109 = **R$ 1.573,15**; Jabaquara 091.334 / Marapés 128775 = R$ 1.275,90, R. Guian 084565 = R$ 512,63.
  - **Fs/Fp**: abas «fs» e «fp» da mesma planilha (academia = «outras atividades», Fs 1; Fp nR MQU 0,5) e Quadro 6 do PDE (.odt oficial).
  - **GeoSampa WFS** (wms.geosampa.prefeitura.sp.gov.br/geoserver/geoportal/wfs), ponto do lote tirado de `lote_cidadao`: Jabaquara (091.334.0168, 1.864 m² fiscal) cai em `operacao_urbana` = **OUC Água Espraiada**, `subsetor_operacao_urbana` = **setor Jabaquara**, Fp nR «Não se aplica», fora do Mapa 11 (perímetro de incentivo Cupecê). Mercês (lotes 0133/0134/0028) cai na MQU, Fp nR 0,5, fora de operação urbana.
  - **CEPAC Água Espraiada**: Decreto 53.364/2012, Anexo I (cálculo ilustrado da SP Urbanismo): Qad = (Aca − I1 − I2) ÷ F1; **F1 do setor Jabaquara = 3 m²/CEPAC**. Último leilão público: **24/11/2022, R$ 3.214,09** (18.100 vendidos); próximo previsto para o 2º semestre de 2026. Os editais de 2025 achados na busca são da OUC Faria Lima (R$ 17.601), não desta.
  - **Arts. 362/363 do PDE** (isenção no Cupecê): **revogados** pela Lei 17.975/2023; o art. 179-A/181-D mantém Fp nR = 0 nas áreas do Mapa 11 — o lote do Jabaquara não está nelas.
- **Resultado na tela** («Números» e «Recuos e índices»):
  - Jabaquara: Ac 1.680 m² (estimativa) − At 1.414 m² × CA 1 = 266 m² ÷ 3 = 88,66 → **89 CEPACs × R$ 3.214,09 = R$ 286.054**.
  - Mercês só academia: 46 m² × R$ 763,96 = **R$ 35.142**; Mercês Pharma: 246 m² × R$ 679,08 = **R$ 167.053**.
- **Erros do assistente**:
  - Na conversa eu «corrigi» a nota do código dizendo que o lote provavelmente NÃO estava na Operação Urbana Água Espraiada — sem medir. A medição no GeoSampa mostrou que está: a nota original estava certa e a retratação é que estava errada.
  - Escrevi no teste R$ 35.143 / 167.054 a partir de conta de cabeça; o teste falhou e o código dá 35.142,20 / 167.052,80. Fixado o número medido.
- **Pendente**: Vila Prudente não tem endereço nem SQL no repositório — sem eles não há V nem Fp. O módulo aceita o projeto assim que o SQL vier. Área computável é estimativa (garagem fora); o valor final é o da guia da Prefeitura; CEPAC tem preço livre no mercado secundário.
- **Medido**: tsc limpo; vitest 113 arquivos, **1.642 testes** (eram 1.635; +7 de `outorga.test.ts`, inclusive o exemplo oficial do decreto); tela-teste = 0; capturas das medidas do Jabaquara e do Mercês conferidas.
- **Reversibilidade**: ramo local; `git revert`.
