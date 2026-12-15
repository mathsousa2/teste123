# Assessor · permissões por pessoa (passo 1 do formato Muse) — PREVIEW

04/12/2026 · ramo `assessor-permissoes` (ceaac11b) · preview 7425c8f3 · **não está no main**

## O que mudou
- Nova tabela `assessor_permissoes` (0157, **aplicada no banco**: aditiva, RLS, admin): telefone × ação → permitir / perguntar / nunca.
- `src/lib/assessor/permissoes.ts`: ações e padrões. Sem linha gravada, **tudo pede «sim»**, como antes.
- «Permitir» só existe em *marcar compromisso*, e só dispensa o «sim» se o compromisso **não tem convidado**. Remarcar, cancelar, recado e reunião com quem é de fora: só perguntar/nunca. Conciliar: sempre pergunta.
- «Nunca»: a proposta não é gravada e o modelo avisa que a ação está desligada.
- Se a leitura da tabela falhar, vale o padrão (pergunta). Nenhum padrão é «permitir».
- Painel: M4 → Conta → Matheus IV → Configurações → «Permissões» em cada pessoa. Voltar ao padrão apaga a linha.

## Medição
- tsc ok · vitest 2153/2153 (assessor 320 → 333: +12 de permissões, +1 guarda de CHECK) · porteira 0 bloqueio · build ok.
- Tela **não medida** no navegador.

## Pendente
- «pode publicar» para o main.
- Passos 2–4: cartão de aprovação na Conversa do app, Pedidos com histórico, demais conectores.
