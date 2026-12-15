---
data: 2026-12-10 01:53 UTC
titulo: Cadastro em dois caminhos (Equipe convida por WhatsApp+e-mail; Configurações manda ao RH), Unidades com dados do site/Contas e logos, e o hub que quebrou com 4 módulos em uso
estado: NÃO no main — ramo configuracoes-nova, preview avançado (último af589f2c+3); 0191–0193 APLICADAS
resumo: 0192 aguardando_rh + whatsapp_*; 0193 endereço/horário do site e filial EVO (54/14/13); hub com 4 em uso = 4 colunas, medido em 5 janelas, 0 cortados; ERRO MEU: 3 pushes de CSS do hub sem medir
area: infra
tipo: registro
---

#### O que entrou (preview, nada no main)
- **Logos oficiais dos bancos** em `public/bancos/<cod>` — ícone do site do banco (Inter, Stone, Safra, Sicoob, Mercado Pago, Cora) ou SVG da Wikimedia Commons quando o site deu 403 (Itaú, Bradesco, Santander, BB, Caixa, Nubank, C6, BTG, Sicredi, PagBank). 403 não foi contornado. Selo = azulejo branco com o logo; sem logo, cor + iniciais.
- **Agregadores**: plano virou caixa de seleção. Gustavo: «levante os planos dos agregadores para incluir e tornar uma caixa de seleçao». Lista = planos já medidos em `regiao_concorrente` + site de cada um (Wellhub Starter…Diamond+, Starter+ de 05/01/2027; TotalPass TP Free…TP7).
- **0192 (APLICADA)**: `m4_cadastros.status` ganha `aguardando_rh`; `origem`, `enviado_rh_*`, `whatsapp_status/erro/em`; índice «um aberto por CPF» passa a contar a ficha com o RH (troca de índice, nada apagado).
- **Cadastro em dois caminhos** — Gustavo: «cadastro direto no equipe manda convite para o funcionario pelo wpp e email se tiver preenchido -> cadastro pelo m4 configuracóes > abre a ficha/ manda pra o rh finalalizar o cadastro e convidar».
  - Equipe: `criarCadastro` manda pelos canais preenchidos. WhatsApp vai pelo modelo de recado interno já aprovado (`m4_recado_v2` → `m4_recado`) — nada novo à Meta. ⚠️ Nenhum envio real testado (regra: sem mensagem de teste).
  - Configurações › Pessoas: «Abrir ficha e mandar ao RH» (`abrirFichaParaRh`, sem token). Equipe › aba «Aguardando RH» → `concluirCadastroRh` (ficha preenchida, RH corrige e convida).
- **Manual da marca** recolhido no título («deixe manual da marca apenas o titulo e quando clica aparece o restante»). **Respiro** embaixo do último cartão de Unidades.
- **0193 (APLICADA)**: endereço e horário = «Como chegar» do site (`src/lib/m4/academias.ts`), só onde vazio; filial EVO = `evo_credentials.evo_branch_id` (RDP 54, ARI 14, TAI 13).
  - ⚠️ **Erro meu**: o 2º update do arquivo filtrava `sistema = 'evo'`; o banco guarda `'EVO'` e o apply não pegou nada. Refeito por `execute_sql` com `upper()` e o arquivo corrigido para o mesmo texto.
- **Banco**: agência/conta de `banco_contas` (Contas) sob cada conexão. **Módulos**: cartões com `ModuleIcon`. **Sistemas**: logo do site oficial (EVO, Pacto, Tecnofit, Next Fit) no atual e numa grade de escolha.

#### ⚠️ Erro meu — o hub
- **Causa raiz**: o M4 Equipe entrou em uso no ramo → 4 módulos na grade de 3 colunas → 2 linhas. O «cabe sem rolar» (`.m4h--cabe`, medido em 1173×622…1920×1080 para UMA linha) espremia as duas linhas na altura de uma: ícone com 0 px e rodapé fora do cartão.
- **O que fiz errado**: mexi nas regras medidas e mandei três pushes seguidos (flex/max-height/auto-rows) conferindo só uma janela, e o segundo deixou os cartões com 240 px e o «Em breve» fora da tela — o Gustavo viu. Estava respondendo a ~10 pedidos chegando no meio e soltei CSS sem medir.
- **Correção**: 4 em uso = 4 colunas (`:has(> :nth-child(4))`), regras medidas de volta, ícone não encolhe, linha nunca menor que o cartão, cartão um pouco mais compacto só com 4. **Medido por iframe em 5 janelas: 0 cartões cortados em todas**; sobra de rolagem 28 px (1173×622), 33 (1236×700), 2 (1470×728, a dele), 0 (1440×900, 1920×1080).
- **Lição**: CSS de layout medido não se ajusta no escuro — medir nas mesmas janelas da medição original ANTES de entregar, e pedido que chega no meio entra na fila, não no mesmo commit apressado.

#### Pendências (ele: «pode fazer tudo»; «se preferir ir mais devagar tudo bem»)
- Seletor de unidade no hub (proposta 3, símbolo solto) + painéis por unidade — NÃO feitos.
- Meu perfil completo do mockup (foto, telefone, ficha, Meus módulos, Acesso) — só «Como aparece» existe.
- Notificações (e-mail/WhatsApp/resumo 9h), Integrações separadas, ficha da pessoa no Equipe (abas, Desligar, organograma, quem cadastra quem).
- Reversibilidade: tudo em ramo/preview; 0192/0193 aditivas (0193 só preencheu vazios).
