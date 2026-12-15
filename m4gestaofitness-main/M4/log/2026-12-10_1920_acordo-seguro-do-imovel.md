---
data: 2026-12-10T19:20:24Z
titulo: Acordo ganha a subcategoria «Imóvel › Seguro do imóvel» (0208), sem leitor por enquanto; mockups do seguro na ficha e no Contas
estado: APLICADO E CONFERIDO no banco, no preview (78a843c1); NÃO no main
---

- **Pergunta dele**: «e seguro do imóvel? como faremos? igual o iptu?» → proposta: como o IPTU (documento no Acordo → ficha do imóvel → Contas «a confirmar»), com vigência própria, aviso 30 dias antes do fim, apólice cobrindo um ou mais imóveis e apontamento quando a locação exige seguro e não há apólice vigente.
- **«não temos a subcategoria seguro do imóvel no acordo?»** — medido: não. Imóvel tinha Locação, IPTU, Condomínio, BTS, Comodato; seguro só em «Bancos e financeiro › Seguros» (`banco_seguro`, sem perfil, 0 documentos). Ele: «pode criar».
- **0208_acordo_seguro_do_imovel** — insert em `m4_acordo_subcategorias` ('imovel_seguro', 'imovel', 'Seguro do imóvel', 'ambos', perfil null, ordem 6). 3 arquivos (sql, snapshot 0208, journal idx 205); `schema_migrations` 20261210191906 conferido. `ImoveisUnidade` ganhou o rótulo «seguro».
- ⭐ **Decisão minha, a confirmar com ele**: perfil null = guarda, classifica e faz OCR, mas não lê campos (regra da 0200). Leitor (`legal_perfis` + `legal_gabaritos` + check `*_perfil_ck` em 3 tabelas + ficha em `categorias.ts`) só com uma apólice real: todos os leitores existentes foram escritos medindo documentos, e escrever sem documento seria inventar.
- **Checagens**: tsc 0; vitest 179 arquivos / 2538 testes; build ok; routeTree 0 tela-teste; porteira 0 bloqueio.
- **Mockups** (andaimes fora do git): linha «Seguro do imóvel» em cada cartão do Contas + seção «como fica quando a apólice chega» com campos vazios; linha com «Solicitar ao M4 Acordo» em Documentos da ficha.
- ⚠️ O Acordo ainda não leu a cláusula de seguro dos contratos de locação de RDP (nenhum campo em `legal_campos`).
