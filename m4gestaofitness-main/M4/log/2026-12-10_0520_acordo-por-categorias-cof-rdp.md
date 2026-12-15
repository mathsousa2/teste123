---
data: 2026-12-10 05:20 UTC
titulo: M4 Acordo por categorias (0198–0201, proposta B, busca), consolidado retirado, COF de Rio das Pedras guardada e gabarito da franquia pausado para o jurídico da franquia
estado: NÃO no main — ramo configuracoes-nova, preview avançado (84c2fa5f); 0198–0201 APLICADAS
resumo: 17 categorias/85 subcategorias do PDF do Gustavo; contrato sem leitor fica guardado e classificado; fila só lê com ficha+gabarito; COF RDP 95 pág. OCR ok; quadro-resumo diverge do cadastro da marca
area: legal
tipo: registro
---

#### A estrutura (PDF «M4 Acordo — categorias (M4 e unidades)», Gustavo 10/12)
- **Respostas dele às três perguntas**: «1 sim» (Fornecedores da unidade = Manutenção de equipamentos + Manutenção de estrutura) · «2 sim» (contrato de gestão é UM contrato e aparece na M4 e na unidade) · «3 ok» (ordem dos leitores: Franquia → Gestão → Trabalho → Licenças → Agregadores).
- **0198** `m4_acordo_categorias` (17) + `m4_acordo_subcategorias` (85, escopo m4|academia|ambos, perfil quando já há leitor) + `legal_contrato_partes`; `legal_contratos.unidade_id` e `.subcategoria`; gatilho `legal_contrato_preencher_novo` (revogada de public/anon/authenticated). Backfill dos 4 contratos existentes (RDP 2 locação + 1 IPTU, ARI 1 IPTU).
- **0199** perfil opcional, CHECK `legal_contratos_classificado_ck` (perfil OU subcategoria), perfil vem da subcategoria; **sem o default 'locacao'**.
- **0200** `legal_worker_extrair_pegar` só pega contrato com perfil + `legal_perfis` ativo + `legal_gabaritos` ativo (ACL conferida: service_role e worker_banco).
- **0201** `ordem_academia` na ordem do PDF (gestão 1, imóvel 2 … rede e marca 11).
- **Tela**: proposta **B** escolhida por ele (categoria abre no lugar → subcategoria → contratos, «Adicionar contrato» na subcategoria). Busca pedida por ele («precisamos de um buscar pra ajudar»): sem acento e sem caixa; categoria que bate traz todas as subs, senão só as que batem (`filtrarArvore`, 7 testes em `categorias.test.ts`).
- **Consolidado tirado** da abertura: «tire o consolidado do acordo, depois nós fazemos ele novamente, mas primeiro vamos juntar informações». ⏳ volta depois.
- **Suíte**: 177 arquivos / 2533 testes (worktree, não pasta limpa).

#### COF de Rio das Pedras
- Achada em `~/Downloads/COF_Rio_das_Pedras.pdf` (95 páginas escaneadas). Ele guardou pelo preview em Rio das Pedras › Rede e marca › Franquia, papel COF. Banco: perfil `franquia`, subcategoria `rede_franquia`, OCR ok 95/95.
- ⭐ A minuta do contrato de franquia está DENTRO da COF (pág. 58–91) com o **quadro-resumo preenchido para RDP (pág. 91)**: royalties **8%** do bruto dia 10; fundo de propaganda **1%**; propaganda local 2%; taxa inicial R$ 100.000; software R$ 800/mês IGP-M; marketing inaugural R$ 20.000; renovação 100% da taxa inicial; opção de compra = bruto dos últimos 12 meses. Endereço: Aricanduva, CEP 03453-100.
- ⚠️ **Diverge** de `m4_marcas` (Gaviões, «a conferir»: 5% e R$ 2.000 fixo) e da ficha da unidade (Parque Maria Luiza, CEP 03453-000). **Nada alterado.**
- Gustavo: «O contrato está errado» → «na verdade vamos levantar isso mais tarde com o jurídico da franquia». ⏳ **Gabarito da franquia PAUSADO** até o jurídico.

#### ⚠️ Erros meus
- **Default 'locacao'** no perfil classificaria AVCB como locação; achado no teste em bloco DO revertido, retirado na 0199.
- **No plano não falei da adaptação do leitor**; ele perguntou («voce nao vai precisar adaptar o leitor…?») e eu reconheci.
- **Primeiro mockup da B não mostrava como guardar** («nao entendi como faz pra guardar o contrato»).
- **Ordem das categorias** saiu na ordem da M4, não na do PDF da academia → corrigido na 0201.
- Rótulo «guardado, sem leitura» aparece enquanto o OCR roda: impreciso (é só o rótulo).

#### ⚠️ Risco até publicar
- O main quebra com contrato de perfil null (`PERFIL_FICHA[perfil]`). Até publicar, guardar pelo preview só em subcategorias com leitor (Locação, IPTU, Franquia). Reversibilidade: as migrations só acrescentam; nada apagado.
