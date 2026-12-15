# Assessor · botões na proposta (passo 2 do formato Muse) — PREVIEW

04/12/2026 · ramo `assessor-permissoes` (11bea18d) · preview 44a98b57 · **não está no main**

- Não há tela de conversa com o Matheus IV no app: o «cartão de aprovação» do Muse virou a mensagem da proposta no WhatsApp com botões **Sim / Sim, sempre / Não**.
- O id do botão leva a pendência (`prop:<uuid>:sim|sempre|nao`). Tocar no «Sim» de um cartão antigo responde «esse botão é de uma proposta que já não está valendo», e **não** confirma a proposta de agora.
- «Sim, sempre» só aparece em compromisso sem convidado (onde «permitir» existe). Grava `agenda_criar = permitir` e executa.
- Se a Meta recusar os botões, ou o corpo passar de 1024 caracteres, vai só o texto, que já pede «sim» ou «não».
- A capa do painel deixou de prometer «nada sem sim» sem ressalva.
- Medição: tsc ok · vitest 2161/2161 (assessor 341: +8) · build ok · porteira 0. **Botões não testados no WhatsApp real.**
- Pendente: «pode publicar»; passo 3 (Pedidos com histórico).
