---
data: 2026-12-10 02:44 UTC
titulo: Seletor de unidade no hub, módulos abrindo na unidade, Meu perfil completo (0194) e catálogo de módulos no banco (0195) com arame de ícone oficial
estado: NÃO no main — ramo configuracoes-nova, preview avançado; 0194 e 0195 APLICADAS
resumo: painéis /m4 e /<rede>/<unidade>(/<módulo>); Meu perfil com foto/telefone/ficha; m4_modulos 7 + m4_frentes 8 com FK e gatilho; suíte 174 arquivos / 2518 testes
area: infra
tipo: registro
---

#### Seletor de unidade no hub (decisão de 09/12: proposta A estilo 2, lista marcas × unidades, símbolo solto)
- **Frase**: «Escolha um módulo para começar em Aricanduva ⌄». Lista: marcas à esquerda, unidades à direita com modelo, logo do sistema e ✓. No celular, folha que sobe de baixo.
- **Rotas**: `/m4`, `/$rede/$unidade` e `/hub` (abre o último painel, `localStorage m4.painel`). Página do hub extraída para `src/components/marca/HubPagina.tsx`. Lista em `listarMeusPaineis` (`src/lib/m4/paineis.functions.ts`): administrador vê tudo; os demais, por `m4_atuacoes`/`m4_atuacao_unidades`.
- **Medido**: iframes 1173×622, 1236×700, 1440×900, 1470×728, 1920×1080 e 390×844 — 0 cartões cortados, lista dentro da tela.
- **EVO**: o logo errou duas vezes. Primeiro saiu o favicon antigo da W12 (triângulo), depois o símbolo recortado do SVG da tela de login. Gustavo: «é só um favicon pelo amor de deus, pesquisa no google e pega então». Ficou o favicon do softwareevo.com pelo serviço de favicons do Google (`public/sistemas/evo.png`). O site da EVO está atrás do Cloudflare, e isso não foi contornado.

#### Módulos por unidade
- **`/<rede>/<unidade>/<contas|zelo|equipe|acordo>` e `/m4/<módulo>`** gravam a unidade no seletor de cada módulo e redirecionam:
  - Contas: `?unit=<legal_unit_id>`;
  - Acordo: `?unidade=<legal_unit_id>`;
  - Zelo: `pickCareUnit` pelo `care_units.code`;
  - Equipe: `?unidade=<m4_unidades.id>` (novo `validateSearch`).
- **Cartão do hub** passa pelo painel aberto. Medido em Taipas: Contas abriu em «Lançamentos — Taipas», Acordo em Taipas, Zelo com a unidade de Taipas gravada, Equipe com o filtro «Pelas academias › Taipas». Pelo clique, Rio das Pedras → Acordo em Rio das Pedras.
- ⚠️ **Erro meu, pego no teste antes de mostrar**: `$rede.$unidade.$modulo.tsx` virou filha de `$rede.$unidade.tsx`, que não tem `<Outlet/>`, e o endereço do módulo mostrava o hub. Correção: sufixo `_` (`$rede.$unidade_.$modulo.tsx`, `m4_.$modulo.tsx`).
- ⏳ **Falta**: o endereço dentro do módulo continua `/contas/...`. Aninhar as ~100 rotas é etapa própria, módulo por módulo.

#### Meu perfil completo (mockup de 09/12)
- **0194 (APLICADA)**: `profiles.foto_path` + bucket privado `perfis-fotos` (1 MB, só JPEG). Leitura para `is_approved`; gravar, trocar e tirar só na pasta `<uid>/`. O recorte de 512 px no centro é feito no navegador.
- **Telefone**: `profiles.phone`. Os gatilhos `trg_profiles_reset_phone_verified` e `trg_profiles_guard_phone_verified` já zeram e protegem a verificação.
- **Ficha cadastral só leitura**:
  - lê o `m4_cadastros` ativo; o banco tem 0 cadastros, então a tela diz que o RH ainda não fez o cadastro e mostra o cargo da atuação;
  - nascimento, matrícula e jornada não existem em tabela nenhuma, e a tela diz isso.
- **Trocar senha**: por link (`sendPasswordReset`, `moduleKey "care"`, como no login genérico). ⚠️ O e-mail sai com a marca do Zelo; e-mail com a marca M4 fica pendente.
- **Não testei** o envio de foto nem o «Trocar senha»: um grava no perfil dele, o outro manda e-mail de verdade. Ficam para ele testar.
- **Folga do Antares**: o último cartão ficava 80 px sob o botão (Meu perfil e Pessoas). `.m4c-item` ganhou `padding-bottom: 96px`. Medido depois: folga de 16 px no PC e 152 px no celular; Unidades 95 a 123 px.
- ⚠️ **Preview preso**: o domínio serviu o CSS anterior por cerca de 10 minutos, mesmo com a árvore do ramo `preview` idêntica à do ramo. A Vercel MCP deu 403 ao listar deploys. Destravou sozinho na publicação seguinte. Conferido pelo CSS servido (regra `.m4c-item`), não pela tela.

#### Selo oficial do módulo e catálogo no banco
- **Gustavo, sobre Meus módulos** (ícones genéricos, só Contas e Acordo): «pra evitar que isso aconteça».
- **Três telas tinham mapa próprio** `finance: Banknote / care: Wrench / legal: Scale`: `MeuPerfil.tsx`, `SinoM4.tsx` e `configuracoes.tsx`. As três passaram a usar `ModuleIcon`.
- **Arame `iconeOficial.test.ts`** reprova esse padrão em todo o `src`. Provado: pega as 7 linhas do código anterior.
- **0195 (APLICADA)**:
  - `m4_modulos` (7: os 4 em uso, Insumo, Alcance e Comunicação) e `m4_frentes` (8);
  - chaves estrangeiras em `m4_cargo_niveis.frente` e `m4_atuacao_modulos.modulo`;
  - gatilho `m4_conferir_lista_modulos` (com revoke de public, anon e authenticated) em `m4_cargos`, `m4_empresas` e `m4_unidades`.
  - Antes, conferi que todos os valores gravados batiam.
  - Testado no banco: «contas» numa lista foi recusado, e a empresa M4 ficou intacta.
- **`FRENTES` do Alcance** passaram de `modulo: null` para `"alcance"`.
- **Arame `catalogoModulos.test.ts`**: compara a 0195 com `registry.ts`, `planejados.ts`, `FRENTES` e `MODULO_NO_ENDERECO`. Provado com uma mutação (Mensa → Mensx quebra).
- **Fica no código**: cor, ícone, rotas e tema do e-mail.
- **Suíte**: 172 arquivos / 2513 testes → 174 / 2518.

#### Reversibilidade
- Tudo está em ramo e preview.
- 0194 e 0195 são aditivas. Para desfazer a 0195 basta `drop` das constraints, dos gatilhos e das duas tabelas, sem perda de dado do usuário.
- Nada apagado.
