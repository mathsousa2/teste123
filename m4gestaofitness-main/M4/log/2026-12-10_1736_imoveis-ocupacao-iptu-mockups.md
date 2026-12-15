---
data: 2026-12-10 17:36 UTC
titulo: Imóvel com categoria+complemento, endereço próprio, ficha com origem por campo; Contas vira «Despesas de Ocupação» por imóvel; IPTU do ano «a confirmar» vindo do carnê — mockups, nada construído; PENDÊNCIA: puxar o IPTU das academias todo ano
estado: DESENHADO, NADA IMPLEMENTADO — mockups em rotas tela-teste-imoveis (fora do git); 0207 no preview segue como estava
resumo: 6 decisões de desenho sobre imóveis (categoria, endereço, ficha, Ocupação no Contas, IPTU em duas partes); 4 divergências reais achadas lendo legal_campos; pendência aberta de buscar o IPTU anual automaticamente
area: finance
tipo: registro
---

#### Decisões do Gustavo (10/12)
- **Categoria + complemento**: «Academia e estacionamento não deveriam ser categorias?» → a categoria (`uso`) vira o principal; o nome vira «complemento do nome», opcional, só para distinguir dois da mesma categoria. Proibido dois da mesma categoria sem complemento na mesma unidade; categoria sem valor padrão.
- **Endereço vem do imóvel**: «endereço não poderia vir automaticamente de Imóvel? Endereço Principal -> categoria Academia / Endereço secundário -> Categoria Estacionamento». Motivo dele: site/Instagram mostrarem estacionamento em outro imóvel (Rio das Pedras E Taipas). A aba «Endereço» vira leitura; só se digita no imóvel. Hoje o endereço da unidade é lido só pela ficha e pelo apontamento de endereço (0203) — medido.
- **Campos do imóvel** (lista dele): endereço, CEP, bairro, cidade, matrícula, inscrição do IPTU, áreas terreno/construída/útil, vagas; regime (aluguel · BTS · próprio · comodato · sublocação); status (em estudo · negociação · obra · operando · encerrado). Acrescentei: cartório junto da matrícula, número/complemento/UF, proprietário.
- **O contrato completa o imóvel**: «depois de solicitar ao Acordo o contrato … vincular automaticamente … vem o complemento do cadastro do imóvel» (confirmado: «foi isso mesmo»). Regra: preenche só o vazio; divergência com o digitado vira apontamento; cada campo mostra a origem («do contrato de locação · conferido» / «lido, a conferir»).
- **Contas por imóvel, dentro de «Despesas de Ocupação»** («mas o certo seria colocar dentro de Despesas de Ocupação»). Bate com o DRE: grupo `ocup` «(–) Ocupação e estrutura» já marca aluguel, IPTU, condomínio, energia, água e seguro como `porImovel` (src/lib/finance/schema.ts). «Outras fixas» vira aba própria; seção «Da unidade» para internet/telefone/limpeza/segurança/alvarás; grupo «Sem imóvel».
- **IPTU em duas partes** (aprovado «sim»): do imóvel (inscrição, áreas, contribuinte) → ficha do imóvel; do ano (exercício, total, à vista/parcelado, vencimentos) → Contas. O carnê entra no Acordo e o IPTU do ano aparece no Contas «a confirmar»; só entra no DRE depois de confirmado.

#### ⚠️ PENDÊNCIA aberta (pedido dele: «anota/registre uma pendência … de puxarmos automaticamente o iptu das academias todo ano»)
- Buscar o IPTU de cada imóvel de academia todo ano, sem depender de alguém subir o carnê. Chave: inscrição (SQL) do imóvel. A pesquisar: o meio OFICIAL da Prefeitura (2ª via / dados cadastrais pelo SQL) e se há API; ⚠️ não contornar captcha/antibot (mesma regra da captação de terrenos). Resultado esperado: carnê do ano no Acordo → «IPTU a confirmar» no Contas → apontamento se divergir. Fora de SP: ver por cidade.

#### Achados medidos em `legal_campos` (contratos ligados aos imóveis)
- RDP Academia: bairro da ficha «Parque Maria Luiza» × IPTU 2026 e contrato «Jardim Aricanduva».
- RDP Academia: cartório lido «98 Cartório de Registro de Imóveis» (campo conferido!) — SP tem 18 RI; quase certamente «9º».
- RDP IPTU 2026: total do carnê R$ 118.575,70 = Contas; 1º vencimento do carnê 22/02/2026 × Contas `dueDay` 20.
- ARI: carnê IPTU 2025 no Acordo (R$ 69.746,00, 1º venc. 09/05/2025) e NENHUM IPTU no Contas de Aricanduva.
- RDP Estacionamento: Av. Rio das Pedras, 262, CEP 03452-000; registro é TRANSCRIÇÃO 73.237 (1961) do 9º RI; locador espólio (CPF não copiado para lugar nenhum).
- Seguro: existe só `banco_seguro` («Bancos e financeiro › Seguros», sem perfil/gabarito, 0 documentos).

#### ⚠️ Erros meus
- Mockup do Contas saiu com vigências um mês atrás (Nov/2024→Out/2029) — `start_month` é 0-indexado; corrigido antes de mostrar a versão final.
- No primeiro mockup o «Adicionar imóvel» ficou aberto, ao contrário da tela real (recolhido); ele perguntou; corrigido.

#### Aberto com ele
- Nome da aba: «Despesas de Ocupação» × DRE «(–) Ocupação e estrutura» — o mesmo nos dois?
- Valor lido e não conferido preenche o vazio marcado «a conferir»? (minha recomendação: sim)
- Criar os imóveis de Taipas (academia + estacionamento) com «Solicitar ao M4 Acordo»?
- Seguro do imóvel: proposta em discussão.
- **Reversibilidade**: nada no banco mudou nesta rodada (só leituras); mockups são andaimes fora do git.
