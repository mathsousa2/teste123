---
data: 2026-12-10 19:59 UTC
titulo: Ficha do imóvel construída (0211) e preenchida pelo Acordo (0212) — passos 1 a 4 de 7; RDP Academia ganhou proprietário, matrícula, inscrição e áreas; bairro virou apontamento
estado: APLICADO E CONFERIDO no banco (compartilhado com produção) e no preview (cd4757c7, c7ecc248); NÃO no main
resumo: categoria+complemento, endereço principal no imóvel (aba Endereço só leitura), ficha com 6 seções e selo de origem; leitor puro de legal_campos preenche só o vazio, sobe lido→conferido, divergência → m4_apontamentos (imovel_campo); testes 2538→2547
area: cofre
tipo: registro
---

- **Gustavo, 10/12**: «pode começar a construir» (ordem combinada: 1 categoria+complemento · 2 endereço no imóvel · 3 ficha · 4 preenchimento pelo Acordo · 5 Solicitar ao Acordo · 6 Contas em Despesas de Ocupação · 7 IPTU a confirmar).
- **0211_m4_imovel_ficha_completa**: `complemento_nome`, `regime`, `status`, `matricula`, `cartorio`, `area_terreno_m2`, `area_util_m2`, `vagas`, `origens` jsonb; `area_m2` (todas nulas, medido) → `area_construida_m2`; `uso` sem default; índice `m4_unidade_imoveis_um_principal` (um principal ativo por unidade). `nome` passa a ser derivado («Academia», «Estacionamento · X»); os 5 nomes em maiúsculas viraram «Academia»/«Estacionamento» e `extras.label`/`meta.identificacao` acompanharam (⚠️ banco compartilhado: o Contas de PRODUÇÃO já mostra «Academia» em vez de «ACADEMIA» — só texto; nada usa o rótulo como chave, medido por grep).
- **Endereço principal**: `mesmo_endereco_da_unidade` = principal; o endereço dele continua em `m4_unidades` (site, apontamentos 0203 e Estudo de ponto leem de lá) e é gravado pela ficha do imóvel. `salvarUnidade` não grava mais endereço quando há principal (evita formulário velho sobrescrever). Aba «Endereço» de academia = só leitura (principal + secundários); a Sede da M4 continua editável.
- **Ficha**: `ImoveisUnidade.tsx` reescrito — lista → ficha (Identificação · Posse · Endereço · Registro · Áreas · Documentos) com selo por campo → Editar. Trocar o principal é feito depois de gravar (se falhar, o antigo fica).
- **Passo 4 — `src/lib/m4/imovelDoAcordo.ts`** (puro, 7 testes com os textos reais): lê os 4 formatos de endereço medidos, matrícula/transcrição, cartório SÓ com ordinal escrito (o conferido «98 Cartório» fica vazio), proprietário sem CPF/RG/CNPJ, área e SQL só na forma inequívoca. Conferido vence lido; locação antes do carnê para endereço; carnê mais novo. Comparação ignora acento/pontuação e «Av.»×«Avenida»; logradouro nunca diverge (alarme falso).
- **Servidor**: `sincronizarComAcordo` roda ao abrir os imóveis (admin): preenche vazio (principal → `m4_unidades`), grava `origens`, abre `m4_apontamentos` chave `imovel.<id>.<coluna>`, módulo acordo, correcao `imovel_campo`; não repete aberto nem «não corrigir» vigente.
- **0212_apontamento_corrige_imovel**: `m4_apontamento_decidir` ganhou o ramo `imovel_campo` (lista fechada de colunas, `format(%I)`, principal grava endereço em `m4_unidades`, guarda antes/depois, grava o selo). ACL conferida: só service_role.
- **Medido no preview (RDP)**: Academia — proprietário, logradouro, cidade/UF, matrícula 209.852 «conferido»; CEP, inscrição 116.278.0069-6, terreno 1.607 e construída 1.651 «lido, a conferir»; cartório vazio; bairro «digitado» + 1 apontamento «Bairro · Academia» (contrato conferido «Jardim Aricanduva» × ficha «Parque Maria Luiza»), sem duplicar. Estacionamento — endereço Av. Rio das Pedras, 262 · Jardim Aricanduva preenchido; faltam regime, área, inscrição.
- Checagens: tsc 0; vitest 180 arquivos / 2547 (era 2538: +4 imoveis −2 antigos, +7 imovelDoAcordo); build ok; routeTree 0; porteira 0.
- ⚠️ A sincronia só roda quando alguém abre a aba Imóveis (ARI e Taipas preenchem na primeira abertura).
- ⏳ Faltam os passos 5 (Solicitar ao Acordo por imóvel), 6 (Contas em Despesas de Ocupação) e 7 (IPTU a confirmar).
- **Reversível**: colunas novas nulas; nomes antigos = categoria em maiúsculas; decidir volta ao corpo da 0203; valores preenchidos têm origem gravada.
