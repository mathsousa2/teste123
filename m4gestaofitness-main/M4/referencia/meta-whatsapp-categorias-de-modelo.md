---
data: 2026-12-07 05:40 UTC
titulo: Como a Meta classifica modelos do WhatsApp (Utilidade × Marketing) — regras lidas nas páginas oficiais, com checklist para os modelos do Matheus IV
area: assessor
tipo: referencia
---

Lido em 07/12/2026 depois que `m4_hora_de_sair` foi aprovado como **Marketing**. Fonte principal (conferida duas vezes, texto idêntico nas duas URLs):
developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization.md
(= /docs/whatsapp/updates-to-pricing/new-template-guidelines). Também: template-review, template-management, utility-templates, location-templates, template-library, pricing.

## Regras oficiais (citadas)
- **Utilidade** = «non-promotional, not containing any promotional or persuasive intent» **E** «specific to or requested by the user» (pedido, conta, serviço, transação dele) **ou** «essential or critical» (segurança etc.).
- **Marketing é o resto**, e explicitamente: conteúdo misto (utilidade + promoção) e conteúdo **pouco claro** — «where contents are only "{{1}}" or "Congratulations!"».
- Exemplos oficiais Marketing: convite a evento («Join us at {{location}}…»), local novo, renovação com desconto, aniversário/agradecimento. Utilidade: «Reminder: Your monthly payment…», «Remember to top up…», pesquisa sobre UMA visita específica, botão URL «Change reservation». Não há exemplo oficial de lembrete de compromisso nem de rota/«hora de sair».
- **Desde 09/04/2025**: enviado como UTILITY e julgado Marketing → **aprovado como MARKETING** (não rejeita; `allow_category_change` não existe mais). Utilidades aprovadas são revistas periodicamente (aviso de 1 dia; webhook `template_category_update`).
- **Recurso**: só pelo WhatsApp Manager › Business Support › Template Category Updates › Request Review, até **60 dias** da criação (ou da mudança de categoria). Também dá para editar conteúdo/categoria e reenviar, ou criar outro modelo. Aprovado: 10 edições/30 dias, 1/24 h; o nome não muda; nome apagado só volta em 30 dias.
- **Abuso de categoria**: aviso → limite de envio (131064) → «utility restriction» (utilidades viram marketing, criação e revisão de utilidade bloqueadas) → restrição do portfólio; 7–30 dias.
- Rejeição técnica: corpo não começa nem termina com variável; nada de muitas variáveis para pouco texto; variáveis em sequência; amostras obrigatórias.
- Botões URL são permitidos em Utilidade; nenhuma regra diz que link de mapa é Marketing.

## Por que `m4_hora_de_sair` virou Marketing (inferência — a Meta não publica a decisão)
- «{{1}} é às {{2}}.»: quase só variável, sem dizer de QUEM é nem O QUE é → «unclear content».
- Sem «seu/sua», «compromisso», «lembrete» → nada mostra que é específico da pessoa.
- Título imperativo «Hora de sair» + hora + lugar lembra convite a evento.
- Os botões provavelmente não: os irmãos com os mesmos botões foram para análise como Utilidade.

## Checklist — todo modelo novo do Matheus IV
1. Título que DESCREVE (Lembrete de compromisso, Reunião remarcada), nunca chamada/imperativo (Hora de sair, Não perca).
2. Nome da pessoa + possessivo + o objeto: «{{1}}, seu compromisso *{{2}}*…» — tem de ficar claro que é DELA.
3. Mais texto fixo que variável; nunca frase só de variáveis («{{1}}, {{2}}.»).
4. Fatos: dia, hora, lugar. Sem «é bom», «aproveite», «confira», exclamação, emoji.
5. Última linha neutra: descreve o botão («Use os botões abaixo para ver o trajeto até o local.») ou oferece serviço que existe («Se algo mudou, responda esta mensagem.»).
6. Botão diz o que faz («Ver rota no Google Maps», ≤ 25 caracteres).
7. Amostras realistas (compromisso comum + endereço), nada que pareça evento ou promoção.
8. Ler o modelo com as amostras preenchidas e perguntar: «um desconhecido entenderia que é o aviso de algo que ESTA pessoa marcou?»
