---
data: 2026-10-08 14:55 UTC
titulo: A voz do Théo — o meio-termo escolhido em três mockups vira guia único (IA e textos fixos), com o formato do WhatsApp garantido por conversor; 124 / 1.881 = 1.870 + 11
estado: NÃO no main — ramo theo-voz (fb237638 + CLAUDE.md §1 + este registro), saído de theo-registros-2 (717d8a2d, o registro de 04:36, ainda fora do main); sem migration
resumo: voz.ts (VOZ nas instruções + paraWhatsApp no texto da IA); textos fixos reescritos (confirmação com cabeçalho e «Posso marcar?», depois do «sim», lembretes, resumos, pendências, recados, cobrança, Gemini, erros, apresentação); hora falada (15h, 15h30) em todo intervalo; a trava do «sim» com resumo literal não mudou de forma; 39 expectativas reescritas, 11 testes novos, 3 mutações pegas
area: integracao
tipo: registro
---

- **A pergunta (08/10)**: «já fizemos uma estrutura de texto humanizada de WhatsApp própria para o Théo, ou isso a própria IA da OpenAI já faz?»
  - **Correção dada**: quem conversa é o **Claude Sonnet 5.5**; a OpenAI só transcreve os áudios.
  - **Medido no código**: havia a seção «Seu jeito» nas instruções (tom de WhatsApp, caloroso, curto, `*negrito*`, sem markdown). Mas:
    1. metade do que o Théo manda são **textos fixos** («Marcado: … — …», «Lembrete: …», «*Recado de X:*»), mais secos que a voz pedida à IA. Eram duas vozes;
    2. **não havia conversor**: um `**negrito**` ou `# título` que a IA escorregasse chegaria cru ao WhatsApp.
- **Os mockups** (inline, na conversa): hoje × proposta em 9 situações; depois leve × formal; depois leve × **meio-termo** × formal.
- **Decisão: «Aprovo o meio-termo para a voz do Théo»**: cordial e profissional, próximo sem ser íntimo.
  - **Reversibilidade**: porta. É texto, e o guia mora num lugar só.
- **O que foi feito** (`fb237638`):
  - **`voz.ts`**:
    - `VOZ`: as regras que entram nas instruções no lugar do «Seu jeito» antigo: «para», nunca «pra»; sem gíria nem interjeição; exclamação só no cumprimento; nome de vez em quando; 15h e 15h30; «quinta, 08/10»; curto; `*negrito*`; listas com «•»; **sem emoji**;
    - `paraWhatsApp()`: converte `**x**`, `__x__`, `# título`, `- / * / +` de lista, `[texto](url)` e crase solta. O `*x*` do WhatsApp e uma conta como «5 * 3» no meio da frase ficam como estão. Aplicado a **todo** texto da IA antes de sair.
  - **`horaFalada`** em `descreverIntervalo` (vale para tudo, inclusive o que a IA lê nas ferramentas), no quando do recado e nas pendências.
  - **Os textos fixos reescritos**:
    - confirmação: cabeçalho «Gustavo, confira antes de eu marcar:» (sem o nome quando a IA já escreveu algo antes); o resumo; «Posso marcar? Responda *sim* ou *não*.», com o verbo de cada ação (marcar, remarcar, cancelar, mandar);
    - depois do «sim»: «Pronto, marquei: *X*, quinta, 08/10, das 15h às 16h. Mando um lembrete 30 min antes.». Sem lembrete, não promete. Também «Pronto, remarquei: …, agora …» e «Pronto, cancelei: …, que era …»;
    - lembrete: «Gustavo, em 30 min: *X*, das 15h às 16h.», «amanhã: …» ou «segunda, 12/10: …»;
    - resumos: «Sua agenda de hoje (quarta, 07/10):», «10h–11h …», «Pendências:», sem o `*Pendências*` em negrito;
    - aviso das 9h: «Bom dia, Ana! Suas pendências de hoje: …»;
    - pendência com hora: «Gustavo, lembrete das 15h: *…*.»;
    - recado: «Olá, Eric! Gustavo pediu para avisar: …». O nome de quem recebe vem do destino (`destinoDe` passou a devolvê-lo);
    - resposta a cobrança, para quem pediu: «Gustavo, Eric avisou que já fez o que você pediu: «…». Tirei da sua lista de cobranças.»;
    - anotações do Gemini: «A *Reunião de gestão* terminou. Próximos passos anotados pelo Gemini: • Eric — … • você — …». A pergunta acompanha de quem são os passos;
    - erros, «não», limite, agenda própria, e a apresentação do Théo (agora cita pendências e recados);
    - o eco do áudio perdeu o emoji: «Entendi o áudio: «…»».
  - **O que NÃO mudou de forma, de propósito**: antes do «sim», o resumo é **literal e completo** (título, dia, hora, lembrete, local, Meet, convidados com e-mail, finais de telefone), e a pergunta pede exatamente «sim» ou «não». A trava não depende do tom.
- **Erro meu, pego na leitura do diff antes do commit**: a resposta à cobrança saía com **ponto duplo** («…até sexta.».»), porque o pedido já termina em ponto. A pontuação final passou a sair antes das aspas, e o teste ganhou a forma certa.
- **Régua**:
  - **Pasta limpa do `fb237638`: 124 / 124 arquivos, 1.881 testes = 1.870 + 11; `tsc` 0.** No assessor: 12 → 13 arquivos, 246 → 257 testes.
    - **39 expectativas antigas** reescritas para o texto novo. Li o texto recebido de cada uma antes de trocar. Uma delas expôs um furo de teste: o falso `destinoRecado` não devolvia o nome, então o «Olá, Ana!» não era testado. Agora é.
    - **11 testes novos**:
      - `voz.test.ts` (5): o conversor e a hora falada;
      - núcleo (3): o cabeçalho com e sem nome e o verbo por ação; o texto da IA passando pelo conversor; o «sim» sem lembrete não promete lembrete;
      - rotinas (1): o lembrete do mesmo dia, de amanhã e de outro dia;
      - notas (2): «você» e o primeiro nome; a pergunta conforme de quem são os passos.
  - **Mutações pegas**: tirar o conversor; prometer lembrete sempre.
  - **Worktree**: build ok; nada de servidor no pacote do navegador; `routeTree` 0.
- **Os templates da Meta**, sugestão de corpo na mesma voz (o Gustavo cria; as variáveis já são estas):
  - `m4_lembrete_compromisso`: «Lembrete do Théo: {{1}}, {{2}}.»
  - `m4_resumo_agenda`: «Sua agenda para {{1}}: {{2}}. Para marcar, remarcar ou cancelar, responda aqui.»
  - `m4_recado`: «{{1}} pediu para avisar: {{2}}» (vale também para a resposta a cobrança: «Eric pediu para avisar: feito — «…». Tirei da sua lista de cobranças.»)
  - `m4_notas_reuniao`: «A reunião {{1}} terminou. Próximos passos anotados pelo Gemini: {{2}}. Responda aqui para eu anotar os seus e avisar os outros.»
- **Não medido**: a IA de verdade seguindo a voz. Sem chave, a primeira conversa é o teste. O conversor garante o formato, não o tom.
