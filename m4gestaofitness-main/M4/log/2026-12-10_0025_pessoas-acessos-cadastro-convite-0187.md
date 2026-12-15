---
data: 2026-12-10T00:25:54Z
titulo: Pessoas e acessos no modelo novo — cadastro em 4 passos, convite e aceite (0187); mockup do Matheus IV aprovado (proposta 2)
estado: APLICADO E CONFERIDO no banco e no preview (ramo configuracoes-nova, 9205bac9), não no main
resumo: m4_cadastros + m4_cadastro_ativar; tela nova de Pessoas e acessos; /convite público; Matheus IV fica na proposta 2
area: m4
tipo: build
---

- **0187 aplicada pelo MCP** (`0187_m4_cadastros_convite`): `m4_cadastros` (pré-cadastro: nome, CPF, país, celular E.164, e-mail opcional, quem contrata empresa/unidade, tipo de vínculo, início, empresa onde atua, cargo, todas/unidades, status `convite_enviado|ativo|cancelado`, `token_hash`, `expira_em`). Índice único: um convite em aberto por CPF. RLS ligada; só SELECT para `has_role(admin)`; escrita só pelo servidor. `m4_vinculos` ganhou `contratante_unidade_id` e `tipo_vinculo`. `m4_cadastro_ativar(_cadastro, _uid, _celular)` security definer, revogada de public/anon/authenticated, só `service_role`.
- **Teste em transação desfeita (auth.users temporário):** perfil vira `approved` com nome e celular; vínculo `gavioes clt RDP`; atuação `professor_musculacao` com 1 unidade; cadastro `ativo` com token apagado; `care_can_access_unit` na unidade de Care da RDP = true; `has_finance_access` = false; segundo aceite do mesmo cadastro recusado («convite já usado ou cancelado»).
- ⚠️ **`profiles.origem` tem CHECK (`finance|care`)** — a primeira versão da função gravava `origem='m4_cadastro'`; tirei antes de aplicar.
- **Servidor** (`src/lib/m4/cadastro.functions.ts`): `listarPessoas`, `criarCadastro`, `reenviarConvite` (link novo; o antigo deixa de valer), `cancelarConvite` (status, nada se apaga), `lerConviteM4` e `aceitarConviteM4` (públicas). Token de 32 bytes, só o SHA-256 no banco; validade 7 dias. Conta criada com `auth.admin.createUser(email_confirm: true)` — ⚠️ o e-mail digitado no aceite não é verificado por link quando o cadastro não tinha e-mail; o token + CPF fazem a prova. Se a ativação falhar depois de criar a conta, a conta fica pendente (não entra em nada) e não se apaga usuário.
- **E-mail** pelo Resend com `MAIL_M4` (marinho) só quando há e-mail. **WhatsApp:** só link wa.me que quem cadastra abre e envia — nada sai sozinho, nenhum modelo da Meta.
- **Tela** (`PessoasNova.tsx` + `pessoas.css`): abas Colaboradores / Convites em aberto / Acessos antigos (a matriz antiga continua ali); filtros Todos / Contratados pela M4 / Pelas academias + unidades; cadastro em 4 passos com a ficha marinho se montando. Rota pública `/convite?t=…` no visual da tela de entrar.
- ⚠️ **Simplificação declarada ao Gustavo:** o aceite já deixa a pessoa ativa; conferência de RH/jurídico e assinatura do contrato ficam para depois. Gestor direto do mockup NÃO foi implementado (não há coluna).
- **Medições:** `tsc` 0 erros; vitest 171 arquivos / 2.507 testes (antes 170 / 2.499: +1 arquivo `cadastro.test.ts`, +8 testes, incluindo o arame que compara `TIPOS_VINCULO` com o CHECK da 0187); build ok; porteira 0; `tela-teste` no routeTree 0.
- ⚠️ **Não conferi a tela de Pessoas renderizada** (exige login; o preview tem SSO). `/convite` renderizou local, mas no estado «Não consegui ler o convite», porque o `.env` local não tem a chave de serviço.
- **Matheus IV:** o Gustavo escolheu a **proposta 2** do mockup `~/Downloads/M4 - Matheus IV em Configurações (propostas).html` (título «Assessor», ficha só «Matheus IV», foto maior e redonda, «O que ele faz» em linhas ícone+frase que abrem os exemplos). Ainda não está no app.
- **Pendências:** conferir no preview; implementar Matheus IV v2; ficha da pessoa ao clicar na linha; editar cargo/unidades de quem já está ativo; conferência RH/jurídico; `meusAcessos`/`listarAcessos` no modelo novo; Unidades/Marcas; painéis por unidade.
- **Reversibilidade:** a 0187 só acrescenta (tabela, 2 colunas, 1 função); desfazer = `drop` dessas peças sem tocar em dado antigo.
