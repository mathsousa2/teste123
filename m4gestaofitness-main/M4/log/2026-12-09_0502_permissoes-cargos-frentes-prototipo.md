---
data: 2026-12-09T05:02:52Z
titulo: Permissões unificadas — catálogo de cargos, escopo em 3 tipos, frentes por módulo e protótipo com acesso pelo cargo
estado: APLICADO E CONFERIDO no banco (0179–0184), ramo permissoes-unificadas; protótipo DESENHADO; NADA no main — PAUSADO pelo Gustavo
---

#### Banco (aplicado via MCP, cada um conferido depois; migrations no ramo, não no main)
- **0179** — entra Diretor financeiro (‹ Diretor), sai Sócio investidor do catálogo m4_cargos. Gustavo: «Temos Diretor Financeiro também, pode apagar socio-investidor». Cotas de sócio (user_units) NÃO são cargo e não foram tocadas.
- **0180** — «Gerente geral» vira **Diretor de operações** (chave diretor_operacoes).
- **0181** — cargo **Contador** (‹ Diretor financeiro); m4_vinculos ganha id, histórico desde/até e índice único parcial m4_vinculos_um_aberto (um vínculo aberto por pessoa). Motivo: advogado e contador «hoje são contratados pelas academias mas vamos migrar para m4».
- **0182** — Desenvolvedor (‹ Diretor, só M4) e Analista de suporte de TI (‹ Diretor de operações; contratado pela M4 pode atender 1 unidade).
- **0183** — cargos de unidade para **todas as academias** (Gustavo: «não só as gaviões mas as academias como um todo»): Professor e Estagiário de musculação, Consultor de vendas, Estagiário de recepção, Auxiliar de limpeza. Professor/Estagiário renomeados (ninguém os usava).
- **0184** — escopo em 3 tipos: empresa (Diretor, Dir. financeiro, Contador, Advogado, Desenvolvedor), **flexivel** (Gerente de manutenção, Dir. operações, Analista TI, Só leitura) e unidade; m4_atuacoes.todas_unidades. ⭐ Quem está em «todas» ganha unidade nova sozinho; quem tem lista não. Origem: Gustavo — «gerente de manutenção não é necessariamente pra todas unidades».
- Catálogo final: 17 cargos. Hierarquia de manutenção: Gerente de manutenção › Técnico de manutenção de equipamentos › Auxiliar de manutenção. «Líder» apagado.

#### Decisões de modelo
- **Frentes por módulo**: Zelo = Equipamentos + Estrutura (Técnico só Equipamentos; Auxiliar de manutenção só Estrutura); Alcance = Comercial + Marketing. Gustavo confirmou que nenhum outro módulo tem duas frentes.
- **Acesso pelo cargo** com níveis Editar / Ver / Próprio / — por frente; exceção por pessoa fica marcada «fora do padrão». Ideia aceita para depois: tela Configurações › Cargos e permissões só para Admin (aviso de impacto, padrão acompanha, ajuste manual fica, histórico).

#### Desenho (canvas KhTkLLhLbym2mm3w5HsW6X, nada implementado)
- Protótipo funcional com propostas A (lista + ficha), B (por empresa) e C (passo a passo, agora 3 passos), chave «Todas as unidades», «Testar como», ficha com níveis vindos do cargo + «Ajustar só para esta pessoa», aba Cargos e permissões.
- Quadro «Padrão de atuação por cargo» (minha sugestão + tabela editável) e cópia avulsa em ~/Downloads/M4 - Padrão de atuação por cargo (preencher).html, que salva no navegador.

#### ⚠️ Erros e incidentes
- ⚠️ Push da 0183/0184 falhou por rede (ssh porta 22 sem resposta) e a primeira repetição usou `timeout`, que não existe no macOS — o push nem rodou. Resolvido quando a conexão voltou (d6ef76c2).
- ⚠️ Gustavo mandou aqui prints do mockup de Ferramentas que eram de outra sessão; repassei o recado ao terminal «Hub da M4 no mobile» (gustavomedeiros-5e) e não mexi naquele mockup.

#### ⏳ Pendências (pausado: «tenho que fazer com calma»)
- Gustavo vai mandar o HTML do padrão preenchido; depois troco o padrão do protótipo pelo dele e dou opinião.
- Abertas: qual proposta de tela; cada unidade da Gaviões é CNPJ próprio?; tipo de vínculo no banco; cargo de marketing; Estagiário de recepção responde a quem.
- Camada 2 (funções has_role/care_*/legal_* lendo o modelo novo + ~30 arquivos) só com código no main após «pode publicar».
