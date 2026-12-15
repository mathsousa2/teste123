---
data: 2026-12-07 05:42 UTC
titulo: Modelos de rota reescritos pelas regras de Utilidade da Meta (4 _v2) depois de m4_hora_de_sair sair Marketing — páginas oficiais lidas e checklist
estado: NO AR — main 5e8ce8c8 (sobre b9906280); 4 _v2 «Em análise» (Utilidade) na Meta
resumo: m4_hora_de_sair aprovado como Marketing; lida a documentação da Meta (regras em M4/referencia/meta-whatsapp-categorias-de-modelo.md); _v2 de hora_de_sair, lembrete_rota, como_chegar e lembrete_convidado com transição automática; suíte 2.478
area: assessor
tipo: registro
---

- **ERRO MEU, repetido**: escrevi `m4_hora_de_sair` («*Hora de sair* / {{1}} é às {{2}}.») sem conferir as regras de categoria; a Meta aprovou como **Marketing** (~9× o custo). O Gustavo: «ja foram muitas correçoes» — pediu ler tudo antes.
- **Leitura**: agente leu as páginas oficiais (Template categorization, template-review, template-management, utility/location templates, library, pricing) e BSPs como fonte secundária; conferi as regras centrais numa segunda leitura independente da página oficial. Regras + checklist em `M4/referencia/meta-whatsapp-categorias-de-modelo.md`; memória `feedback-meta-categoria-modelos`.
  - Utilidade = «non-promotional» E «specific to or requested by the user»; conteúdo «unclear» (só variáveis) é Marketing; desde 09/04/2025 o julgado Marketing é APROVADO como Marketing (o erro só aparece depois); recurso pelo WhatsApp Manager em 60 dias.
- **Decisões (mockup 4Zf3WKrDia9Hg7vRx5Yko7)**: versão A sem «Para chegar no horário, é bom sair agora.»; última linha 1 «Use os botões abaixo para ver o trajeto até o local.»; botões «Ver rota no Google Maps / Waze»; os irmãos com o mesmo defeito reescritos antes da decisão da Meta.
  - `m4_hora_de_sair_v2`: «*Lembrete de compromisso* / {{1}}, seu compromisso *{{2}}* é hoje às {{3}}.»
  - `m4_lembrete_rota_v2`: «*Lembrete de reunião* / {{1}}, sua reunião com {{2}} é hoje às {{3}}, e você vai até o local.»
  - `m4_como_chegar_v2`: «*Compromisso marcado* / {{1}}, seu compromisso *{{2}}* ficou marcado para {{3}}.»
  - `m4_lembrete_convidado_v2`: mesmo texto, só fecho e botões.
- **Transição**: `reserva` (o antigo com os params dele) em RotaEmModelo/LembreteConvidado; no servidor `enviarRotaComTransicao` usa o `_v2` se aprovado (cache de aprovados), senão o antigo. Nada some se a Meta demorar.
- **Auditoria dos 42**: os _v2/_v3 de 06/12, `m4_reuniao_remarcada`, `_convidado_online` e `_visita` já seguiam o checklist; antigos Marketing já têm substituto.
- **Medição**: suíte 2.478 (168), tsc limpo, tela-teste 0; deploy 5e8ce8c Ready (painel Vercel); painel M4: «Todos estão na Meta», 4 _v2 Utilidade/Em análise.
- **Reversibilidade**: código volta por revert; os antigos continuam aprovados. Modelos enviados à Meta não se desfazem (parados não custam).
- **Pendente**: conferir a decisão da Meta nos 4 _v2 (e nos de 07/12 ainda em análise); se algum sair Marketing, pedir revisão no WhatsApp Manager.
