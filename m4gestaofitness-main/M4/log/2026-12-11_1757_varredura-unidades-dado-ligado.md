---
data: 2026-12-11 17:57 UTC
titulo: Varredura de Configurações › Unidades — o que é dado ligado, o que é texto solto, lista no código ou cadastro duplicado
estado: MEDIÇÃO, nada implementado
resumo: a mesma empresa está em até 4 tabelas (m4_unidades, entidades_juridicas, banco_contrapartes, m4_marcas); banco, sistema de gestão, índice de reajuste e proprietário são texto/lista no código; unidade existe em m4_unidades + care_units + units
area: infra
tipo: registro
---

- **Pedido dele (11/12):** «tudo de unidades tem que ter banco próprio para depois podermos cruzar os dados» → «faz a varredura completa de unidades».
- **Empresa repetida:** razão/CNPJ/IE/IM/regime DENTRO de `m4_unidades` (4 unidades); `entidades_juridicas` (5: RDP, Aricanduva, X4/Taipas, Rosa de Ouro, LEPADA; usada por `banco_conexoes.entidade_id`, ligada por `m4_unidades.entidade_id` em 3); `banco_contrapartes` (Aricanduva, LEPADA, Rosa de Ouro de novo + Wellhub, TotalPass, Mercado Pago…); `m4_marcas` (franqueadora com razão, CNPJ, sede, matriz, contato embutidos); `m4_empresas` (2).
- **Texto/lista no código que é entidade do mundo:** banco (`BANCOS` 16 em src/lib/m4/unidades.ts; `m4_unidade_contas.banco_codigo` texto sem FK, 0 linhas; `banco_conexoes.banco`='Santander' e `financiamentos.banco`='Santander' texto); sistema de gestão (`SISTEMAS`+`LOGO_SISTEMA` no código, `m4_unidade_sistemas.sistema` texto 'EVO'); índice de reajuste (lista IGP-M/IPCA/INPC na tela, `m4_unidade_contratos.reajuste_indice` texto); proprietário do imóvel (`m4_unidade_imoveis.proprietario` texto livre, 2 preenchidos); cartório (texto).
- **Já ligado:** áreas (m4_area_tipos), andares, mezaninos, escadas, elevadores, plantas, formas, horário por versão (m4_unidade_horario_versoes/horarios), agregadores (m4_agregadores + planos), contratos de franquia, inventário/catálogo.
- **Resto:** `m4_unidades.horario` (texto antigo) ainda preenchido em 3 além das versões; unidade em 3 tabelas (m4_unidades + care_units + units, ligadas por id); site público lê `MARCAS` fixo em src/lib/m4/academias.ts (endereço/foto das unidades fora do banco); `regime_tributario` texto; listas que são REGRA e podem ficar no código: situação, modelo, uso/regime/status do imóvel, cobertura, tipos de PIX, módulos.
- Nada alterado.
