---
data: 2026-12-08 20:26 UTC
titulo: Convite do 1º contato com a apresentação do Matheus IV — m4_convite_apresentacao enviado à Meta (Utilidade, «Em análise»)
estado: NO AR — main d4944dc5, deploy Ready; modelo «Em análise» na Meta (enviado pelo painel a pedido dele); até aprovar, vai o m4_convite_v2
resumo: 1ª mensagem para um número = convite com «Prazer, eu sou o Matheus IV e cuido da agenda de…»; confirmação SEM botões (presencial e online, decisão dele); lista 42→43 modelos; suíte 2.492→2.494
area: assessor
tipo: registro
---

- **Pedido** (Gustavo): o 1º contato não dizia que quem escreve é um assessor. Mockups: JHUqXTzVboiPmgoAwSoAKL → T6sgco1pb581f7nAFECeKU (tons; ele escolheu V2) → 1YNHKHfw23MS7nouiNUaRn → RBbqkHWVty3DMYRnusyx1z → C5LZ781nqiEXxsW8AdAZcC (presencial com/sem botões) → LPWYsqLzJ1fVoDqEByUVND (online com/sem).
- **Decisões dele**: V2; **sem botões na confirmação** no presencial (a rota já vai 1h30 antes, com Maps/Waze) e no online (o link já vai 30 min antes). Caiu o «Presença confirmada». «pode publicar e enviar para aprovação».
- **Texto** (Utilidade, conferido linha a linha): «*Confirmação de reunião* / Olá, {{1}}! Prazer, eu sou o Matheus IV e cuido da agenda de {{2}}, da M4 Gestão Fitness. / A reunião de vocês ficou marcada para {{3}}. / Você confirma? É só tocar num dos botões abaixo. Lembretes e qualquer mudança chegam por aqui.» + [Confirmo] [Não posso]. Ajustes meus antes de enviar: data e local NA frase (linha só com variável foi o que levou os _vazio_2/_3 a Marketing) e sem «Ele» (quem marca pode ser mulher).
- **Código**: `conviteEmModelo` — 1º contato (`apresentado_em` nulo) e aprovado → `m4_convite_apresentacao`; senão/falha → `m4_convite_v2` → antigo. O convite em texto livre (janela aberta) usa a mesma apresentação.
- **Reversível**: se a Meta puser como Marketing, nada muda no envio (só vai se aprovado); o modelo pode ser apagado no painel da Meta.
