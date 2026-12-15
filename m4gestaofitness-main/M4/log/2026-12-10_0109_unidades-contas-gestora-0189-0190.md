---
data: 2026-12-10 01:09 UTC
titulo: Unidades lê CNPJ do M4 Contas, marca com símbolo, M4 como gestora (0189, 0190 aplicadas); Backup «em breve»
estado: NÃO no main — ramo configuracoes-nova, no preview
resumo: entidade_id liga unidade a entidades_juridicas (Taipas = ACADEMIA X 4 LTDA); franqueadora Gaviões 34.265.772/0001-77; M4 fora das academias
area: infra
tipo: registro
---

- **Gustavo:** «cnpj das unidades temos dentro do contas»; «cade o simbolo da franquia?»; «M4 nao é uma unidade de academia, é uma empresa gestora»; nas Integrações, «separe por m4 / academias / cada academia»; «backup depois decidimos, pode deixar "em breve"». Na lista de troca de unidade ele escolheu a **proposta 3 (Marcas × unidades), símbolo solto**.
- **0189 APLICADA:**
  - coluna nova `m4_unidades.entidade_id`, com FK para `entidades_juridicas`;
  - as três academias foram ligadas por evidência: o apelido da entidade e o `banco_conexoes.cert_env` (ARI, TAI). A Taipas é a «ACADEMIA X 4 LTDA»;
  - `m4_marcas` da Gaviões recebeu a franqueadora que o site da rede publica: ACADEMIA GAVIOES FRANQUEADORA LTDA, CNPJ 34.265.772/0001-77, Av. São Miguel, 6813. ⚠️ O site cita também a matriz «Os Gaviões do Karate» (53.102.695/0001-89). Quem assina o contrato está na COF; ficou anotado no contato como «conferir».
- **0190 APLICADA:** coluna `m4_marcas.simbolo`. A Gaviões aponta para `/academias/gaviao-simbolo-oficial.png`.
- **Os 4 CNPJs** passaram na verificação dos dígitos (`cnpjValido`).
- **Tela:**
  - a ficha mostra a razão social e o CNPJ «vem do M4 Contas», e o certificado A1 vem de `banco_conexoes`. Não há cópia: `m4_unidades.cnpj` fica só para unidade sem entidade no Contas;
  - a aba Banco lista as conexões do Contas;
  - a M4 ficou num bloco marinho próprio (empresa gestora · Escritório, a Sede) e as academias foram agrupadas por marca, com o símbolo.
- **Backup:** `emBreve` em `itens.tsx`, e o selo diz «em breve».
- **Mockup de Integrações** (`~/Downloads/M4 - Integrações e Backup (mockup).html`):
  - três níveis: M4 (e-mail, WhatsApp, Google, IA), Academias (quadro da rede por marca) e cada academia (EVO, banco, agregadores);
  - a «3ª conexão Santander» foi corrigida para Taipas (X4).
- ⚠️ **Erro meu:** copiei a FONTE do mockup (`ib.html`, sem passar pelo `build.py`) para o Downloads. Ela abria em branco (`__ICON__ is not defined`). Corrigido montando com `build.py`. Lição: o arquivo entregue é sempre o `_ib.html` montado.
- **Reversível:** as duas migrations são aditivas; desfazer é `drop column`.
- **Medição:** `tsc` 0; vitest 172 / 2513; build ok; porteira 0 (4 CNPJ ficam); tela-teste 0. A tela de Unidades foi conferida no preview.
