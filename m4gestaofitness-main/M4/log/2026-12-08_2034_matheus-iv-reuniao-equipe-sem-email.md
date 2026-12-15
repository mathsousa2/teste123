---
data: 2026-12-08 20:34 UTC
titulo: Reunião com alguém da equipe SEM e-mail vai pelo convite do WhatsApp (não mais «Recado interno»)
estado: NO AR — main beff9b61 («pode» dele, 08/12)
resumo: teste do Gustavo com o pai (Leandro, final 7059, na lista como «dono», sem e-mail) saiu como «Recado interno»; agora sem e-mail no cadastro = convite pelo WhatsApp com Confirmo/Não posso, aviso, lembrete com rota, sem apresentação; suíte 2.494→2.495
area: assessor
tipo: registro
---

- **Causa**: para a equipe, reunião só tinha convite do Google (e-mail). Sem e-mail o Matheus IV oferecia recado → modelo «Recado interno», sem botões nem lembrete.
- **Mockup** JMFCYihWFCJbWLjsqsEGvq, aprovado.
- **Código**: `acharExterno` aceita quem está no cadastro (`pessoasDoM4`) SABIDAMENTE sem e-mail (`externo.daEquipe`); fora do cadastro = não sei, fica como era; contato de fora com o telefone de alguém do M4 continua pedindo a conciliação. No «sim», o externo nasce com `apresentado_em` (sem «Prazer, eu sou o Matheus IV»). Botão `conv:` de quem está na lista vai para `tratarDeFora`. Prompt: sem e-mail, NÃO pedir e-mail nem oferecer recado.
- **Pendente (dele)**: Leandro está na lista como «dono» — se foi só teste, mudar o papel/tirar no painel.
- **Reversível**: revert de beff9b61.
