---
data: 2026-10-08 02:08 UTC
titulo: O assessor do WhatsApp ganha nome — Théo (pronuncia-se «Téo»), em homenagem ao Theo; identidade única, como a do Orion; 120 / 1.782 na pasta limpa
estado: NÃO no main — ramo assessor-theo (658357f1 + este registro), sem push; leva junto o registro de 21:49 (assessor na Conta)
resumo: src/lib/assessor/identidade.ts guarda nome, pronúncia, rótulo da Conta, caminho citado no WhatsApp, apresentação e grafias; o prompt diz que ele é o Théo e que números do Finance são com o Orion; o nome entra nos keywords da transcrição; a Conta mostra «Théo, o assessor»; suíte 120 / 1.782 = 1.779 + 3
area: integracao
tipo: registro
---

- **Pedido do Gustavo (07/10)**: «se precisarmos dar um nome ao assessor do m4 me sugira alguns nomes de boa pronúncia».
  - Antes de sugerir, conferi: o M4 já tem o **Orion**, a IA do Finance (`src/lib/finance/ia/identidade.ts`, «Eu leio os números que estão no Finance…»).
  - Os critérios: duas sílabas, tônica óbvia, não ser palavra do dia a dia, ser transcrito sempre igual, e não soar como «Orion».
  - Sugeri Vega (recomendado), Íris, Lira, Gavi, Téo e Atlas. Evitei Hermes (marca), Rigel (o «g» vira «j» e a transcrição erra) e Mia.
- **Escolha dele**: «**Théo**», partindo da minha sugestão Téo, **em homenagem ao Theo**. Pronúncia: «**Téo**».
- **O que mudou**:
  - **`src/lib/assessor/identidade.ts`** (o mesmo padrão do `ORION`): nome, pronúncia, `rotuloConta` («Théo, o assessor»), `caminhoNaTela` («M4 → Conta → Théo, o assessor»), apresentação e grafias (Théo, Theo, Téo, Teo).
  - **Instruções do modelo**: ele é o Théo (pronuncia-se Téo), entende as quatro grafias, se apresenta quando cumprimentado ou perguntado, e **não é o Orion**: pergunta sobre números do Finance é com o Orion, dentro do Finance.
  - **Transcrição**: o nome entra nos `keywords[]` do `gpt-transcribe`.
  - **Conta**: o índice mostra «Théo, o assessor», e o cabeçalho da seção, «Théo, o assessor do WhatsApp».
  - **Mensagens do WhatsApp** («agenda não conectada», «perdi o acesso») e CLAUDE.md §5 citam o caminho novo, que sai da identidade.
  - **Teste novo**: o caminho citado no WhatsApp termina no rótulo da Conta; o nome não é o do Orion; a pronúncia é «Téo».
- **Régua**:
  - worktree: `tsc` 0; build ok; `routeTree` com 0 `tela-teste`.
  - **Pasta limpa do `658357f1`: 120 de 120 arquivos, 1.782 testes = 1.779 + 3**, `tsc` 0.
  - CLAUDE.md §1 atualizado.
- **Não medido**: como o modelo se apresenta de fato. Sem a chave, a primeira conversa é o teste.
- **Reversibilidade**: porta. Trocar o nome é mexer só no `identidade.ts`.
