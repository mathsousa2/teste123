---
data: 2026-12-10T19:27:01Z
titulo: Divergência registrada — aba «Despesas de Ocupação» × DRE «(–) Ocupação e estrutura» (DRE vai mudar); imóveis de Taipas criados (0209); mockup explicando «lido, a conferir»
estado: 0209 APLICADA E CONFERIDA, no preview; divergência só registrada; «lido preenche?» aguarda decisão dele
resumo: nome da aba × DRE fica como divergência documentada porque ele vai reestruturar o DRE; Taipas ganha ACADEMIA e ESTACIONAMENTO (endereço vazio); mockup /tela-teste-lido com exemplo real para a decisão A×B
area: finance
tipo: registro
---

#### ⚠️ Divergência documentada (não resolver agora)
- **O quê**: o redesenho do Contas chama a aba de «Despesas de Ocupação»; o DRE (`src/lib/finance/schema.ts`, grupo `ocup`) chama o grupo de «(–) Ocupação e estrutura». As linhas `porImovel` (aluguel, iptu, condominio, energia, agua, seguros) são as do cartão por imóvel; as sem `porImovel` (internet, telefone, limpeza_prod, seguranca, alvaras) são a seção «Da unidade».
- **Gustavo, 10/12**: «vamos mudar a estrutura do dre não se preocupe com isso agora apenas registre e documente a divergência».
- **Como aplicar**: quando a reestruturação do DRE vier, o nome do grupo e o da aba devem sair da mesma fonte (o grupo do DRE), nunca escritos à mão nos dois lugares. Até lá, nada muda no código.
- **Reversibilidade**: nada implementado.

#### Imóveis de Taipas — 0209_m4_imoveis_taipas
- Gustavo: «pode criar taipas». Medido antes: Taipas (`legal_unit_id` 'tai') tinha 0 imóveis, 0 contratos no Acordo, 0 locação/IPTU no Contas — nada para ligar.
- Insert: ACADEMIA (academia, mesmo endereço da unidade) e ESTACIONAMENTO (estacionamento, outro imóvel, **endereço vazio** — não sabemos; entra digitado ou pelo contrato).
- 3 arquivos (sql, snapshot 0209, journal idx 206); `schema_migrations` último = 0209 conferido; 5 imóveis no total (ARI 1, RDP 2, TAI 2).
- Checagens: tsc 0; vitest 179 / 2538; build ok; routeTree 0; porteira 0.
- Reversível: delete das duas linhas enquanto nada as referenciar.

#### «O valor lido e não conferido preenche o vazio?» — explicado
- Ele: «não entendi como assim, dê um exemplo e se necessário faça um mockup explicando com desenho».
- Mockup `/tela-teste-lido` (andaime fora do git): caminho documento → Acordo lê → pessoa confere; exemplo real do Estacionamento de RDP (endereço, CEP, proprietário lidos do contrato, não conferidos); opção A (preenche já, selo amarelo) × B (vazio até conferir); regras comuns: conferir só muda o selo; digitado nunca é sobrescrito (divergência = apontamento, ex. bairro de RDP); conferido também erra (cartório «98»).
- Minha recomendação: A. ⏳ Aguarda decisão dele.
