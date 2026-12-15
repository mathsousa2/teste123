---
data: 2026-12-07 05:03 UTC
titulo: Remarcar/cancelar reunião de fora com botões, «Quem vai até lá?» nas reuniões do M4 e «Hora de sair» opcional nos eventos do Google/iPhone — suíte 2.470 → 2.476
estado: NO AR — main b47af247 (sobre 95f51512); 0173 e 0174 aplicadas; m4_reuniao_remarcada «Em análise» (Utilidade)
resumo: fluxos correlatos 1–4 do mockup S6i2AnKJcffLmLWHSvQPCy no ar; rota_telefones (0173), hora_de_sair_agenda_toda (0174); m4_hora_de_sair foi classificado Marketing pela Meta
area: assessor
tipo: registro
---

- **Pedido**: «1/2/3 ok sao necessarios» e depois «pode fazer o 4 tambem e publicar tudo» (mockup dos fluxos correlatos, artefato S6i2AnKJcffLmLWHSvQPCy).
- **1 · Remarcar reunião com alguém de fora**:
  - presencial → «*Continua assim?*» [Mesmo lugar] [Outro lugar] [Virou online]; Outro lugar → «Qual lugar?» → «Quem vai até quem?»; `novo_local` na ferramenta quando o dono já diz o lugar;
  - o lugar novo vai ao evento (`trocarLocalEvento`) e ao compromisso; «Virou online» põe Meet (`virarOnline`, PATCH conferenceDataVersion=1);
  - quem já falou com o Matheus IV recebe `m4_reuniao_remarcada` (Confirmo / Não posso, payload `conv:<id>:sim|nao`) e o evento volta a «[a confirmar]»; o convite zera `link_enviado_em`/`cobrado_em` e grava o deslocamento novo;
  - sem o modelo aprovado: o aviso simples de antes (sem botões); quem nunca abriu o convite não recebe nada.
- **2 · Cancelar**: botões [Sim, e avisar X] [Sim, sem avisar] [Não]; o aviso termina com «Se quiser marcar outro dia, responda esta mensagem.».
- **3 · Reunião com gente do M4 num lugar**: «*Quem vai até lá?*» [Todos vamos] [Só eu vou] [Já estamos lá] → `assessor_compromissos.rota_telefones` (**0173**; null = só quem marcou, {} = ninguém). O «Hora de sair» vai a cada telefone da lista.
- **4 · «Hora de sair» nos eventos com endereço criados direto no Google/iPhone**: preferência por pessoa, DESLIGADA por padrão — `assessor_preferencias.hora_de_sair_agenda_toda` (**0174**). Liga pelo chat (`configurar_lembretes` `hora_de_sair: ligar`) ou pela API do app (`horaDeSairAgendaToda`); só quem vê a agenda inteira. Não liga os lembretes comuns da agenda inteira. ⚠️ O app Expo ainda não tem o interruptor na tela.
- **Limite da API da Anthropic**: ≤ 16 parâmetros com tipo união — `novo_local` e `hora_de_sair` são string ("" = não mudou), não `["string","null"]`.
- **Meta**: `m4_reuniao_remarcada` enviado pelo painel, Utilidade/Em análise. ⚠️ Visto no painel: `m4_hora_de_sair` foi classificado **Marketing** (~9× o custo) — reescrever o corpo para soar transacional é pendência.
- **Medição**: suíte 2.470 → 2.476 (168 arquivos; +5 dos fluxos 1–3, +1 do 4), tsc limpo, tela-teste 0, porteira 0. Deploy b47af24 Ready em produção (painel Vercel), autor Claude.
- **Reversibilidade**: 0173 e 0174 são colunas novas, nulas/false por padrão — o código anterior as ignora; reverter o código basta. Os modelos na Meta não se desfazem, mas não custam nada parados.
